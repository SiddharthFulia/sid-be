// What the checks in this folder share: asking the API as the page does, pictures of the whole
// disk before and after a step, and a look at the processes. Runs as root on the machine that
// machine.sh has made, so that it also sees what the user of the site may not read.

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

export const H = '/home/ubuntu', APP = `${H}/sid-be`, API = 'http://127.0.0.1:4001/api';
export const OURS = ['face-service', 'sid-be', 'sid-be-consumer', 'sid-be-editor'];
const { PASSWORD, MARK } = Object.fromEntries(fs.readFileSync('/root/care-test', 'utf8').trim().split('\n').map((l) => l.split('=')));
export const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

// ── Results ─────────────────────────────────────────────────────

const began = Date.now(), red = [], open = [];
let count = 0;
const at = () => `${((Date.now() - began) / 1000).toFixed(0).padStart(4)}s`;
const short = (x, n = 600) => { const s = typeof x === 'string' ? x : JSON.stringify(x); return s && s.length > n ? `${s.slice(0, n)} …` : s; };
export const say = (...words) => console.log(at(), '     ', ...words.map((w) => short(w, 1500)));
export const part = (title) => console.log(`\n${at()} ── ${title}`);
export function check(ok, what, detail) {
  count += 1;
  if (ok) console.log(at(), 'ok   ', what);
  else { red.push(what); console.log(at(), 'RED  ', what, detail === undefined ? '' : `\n             ${short(detail, 2500)}`); }
  return !!ok;
}
/** Something that can't be looked at on this machine. Said at the end, so nobody takes it for proved. */
export const unproved = (what) => { open.push(what); console.log(at(), 'OPEN ', what); };
/** Runs the parts one after the other. One that breaks is red and doesn't keep the others from running. */
export async function run(parts) {
  await settle();
  for (const [title, work] of [...parts, ['Nothing is left over', orphans]]) {
    part(title);
    try { await work(); } catch (err) { check(false, `${title}: the check itself broke`, err.stack); }
  }
  console.log(`\n${count} looked at, ${red.length} red, ${open.length} not proved, ${at().trim()}`);
  for (const r of red) console.log(`::error::${r.replace(/\n/g, ' ')}`);
  for (const o of open) console.log(`::notice::not proved here: ${o}`);
  process.exit(red.length ? 1 : 0);
}

// ── Commands ────────────────────────────────────────────────────

export function root(line, { ms = 120_000, input } = {}) {
  const { status, stdout, stderr, signal } = spawnSync('bash', ['-c', line], { encoding: 'utf8', timeout: ms, maxBuffer: 1 << 28, input, env: { PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', HOME: '/root', LC_ALL: 'C', GITHUB_ACTIONS: 'true' } });
  return { code: status, signal, out: stdout ?? '', err: stderr ?? '', all: `${stdout ?? ''}${stderr ?? ''}` };
}
const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;
/** As the user of the site over SSH: an empty environment, and Node by nvm. */
export const user = (line, more) => root(`exec sudo -H -u ubuntu env -i HOME=${H} USER=ubuntu LOGNAME=ubuntu SHELL=/bin/bash LANG=C.UTF-8 PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin bash -c ${quote(`cd ~; . ~/.nvm/nvm.sh >/dev/null; ${line}`)}`, more);
export const there = (p) => fs.lstatSync(p, { throwIfNoEntry: false }) !== undefined;
export const freeBytes = (p = H) => { const s = fs.statfsSync(p); return s.bavail * s.bsize; };

// ── The API, as the page asks it ────────────────────────────────

let login = null, key = null;
export const keyNow = () => key;
export async function ask(method, path, { body, token = login, careKey = key, headers = {}, ms = 20_000, raw } = {}) {
  const h = { Connection: 'close', ...headers };   // a kept line may just be closed by the other side
  if (token) h.Authorization = `Bearer ${token}`;
  if (careKey) h['X-Care-Key'] = careKey;
  if (body !== undefined || raw !== undefined) h['Content-Type'] ??= 'application/json';
  const from = Date.now();
  try {
    const res = await fetch(`${API}${path}`, { method, headers: h, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)), signal: AbortSignal.timeout(ms) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not ours */ }
    return { status: res.status, json, data: json?.data ?? json, text, headers: res.headers, ms: Date.now() - from };
  } catch (err) { return { status: 0, json: null, data: null, text: String(err.cause?.code || err.name), headers: new Headers(), ms: Date.now() - from }; }
}
export async function logIn() {
  const r = await ask('POST', '/auth/vault-login', { body: { password: PASSWORD }, token: null, careKey: null });
  login = r.data?.token ?? r.json?.token;
  if (!login) throw new Error(`no login: ${r.status} ${short(r.text)}`);
  return login;
}
export const openCare = (password = PASSWORD, more = {}) => ask('POST', '/admin/care/open', { body: { password }, careKey: null, ...more });
export const look = () => ask('GET', '/admin/care', { ms: 60_000 });
/** Logged in and unlocked. The key doesn't outlive a restart of the API, so this is asked before each step. */
export async function ready() {
  if (!login) await logIn();
  const now = await look();
  if (now.status !== 200) throw new Error(`GET /admin/care: ${now.status} ${short(now.text)}`);
  if (key && now.data.open) return now.data;
  const r = await openCare();
  if (!r.data?.key) throw new Error(`the key was not given: ${r.status} ${short(r.text)}`);
  key = r.data.key;
  return now.data;
}

/** Starts a job. What comes back is the answer, whatever it says. */
export const press = (kind, ids = [], more = {}) => ask('POST', '/admin/care/jobs', { body: { kind, ids, ...more }, ms: 60_000 });

/**
 * Reads the lines of a job until its end. When the line breaks it asks again after the last number,
 * as the page does. `cut`: also breaks it itself after so many lines.
 */
export async function follow(id, { ms = 600_000, cut = 0 } = {}) {
  const until = Date.now() + ms, lines = [], faults = [];
  let last = 0, breaks = 0, end = null, types = new Set();
  if (!id) return { lines, faults: ['no job was begun'], last: null, end, words: '', breaks, code: null };
  while (!end && Date.now() < until) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), Math.min(until - Date.now(), 120_000));
    try {
      const res = await fetch(`${API}/admin/care/jobs/${id}/events?after=${last}`, { headers: { Authorization: `Bearer ${login}`, Connection: 'close' }, signal: stop.signal });
      types.add(res.headers.get('content-type'));
      if (res.status !== 200) { if (res.status === 404) faults.push('404 for a job that was started'); throw new Error(`events: ${res.status}`); }
      let rest = '', got = 0; const words = new TextDecoder();
      reading: for await (const piece of res.body) {
        const all = (rest + words.decode(piece, { stream: true })).replaceAll('\r\n', '\n').split('\n\n'); rest = all.pop();
        for (const frame of all) {
          const data = frame.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
          if (!data) continue;                                  // a comment: a sign of life
          let one; try { one = JSON.parse(data); } catch { faults.push(`no JSON: ${short(data, 200)}`); continue; }
          const n = one.n ?? Number(/^id: ?(\d+)/m.exec(frame)?.[1]);
          if (n !== last + 1) faults.push(`line ${n} came after line ${last}`);
          if (Number.isInteger(n)) last = Math.max(last, n);
          if (one.end !== undefined) { end = one; break reading; }
          lines.push(one); got += 1;
          if (cut && got >= cut && breaks < 3) { stop.abort(); break reading; }
        }
      }
    } catch { /* the API restarts, or we have cut it */ }
    clearTimeout(timer);
    if (!end) { breaks += 1; await sleep(400); }
  }
  return { end: end?.end ?? null, last: end, lines, faults, breaks, types: [...types], words: lines.map((l) => l.say).join(' | ') };
}

/** One press and what came of it, with the lines printed. `wants`: 'done', 'failed', or null when both are fine. */
export async function job(kind, ids = [], { wants = 'done', again, ms, cut } = {}) {
  await ready();
  const name = `${kind} ${ids.join(' ')}`.trim().slice(0, 80);
  const from = Date.now(), r = await press(kind, ids, again ? { again: true } : {});
  if (r.status !== 202) { if (wants) check(false, `${name}: starts`, `${r.status} ${short(r.text)}`); return { status: r.status, answer: r, end: null, lines: [], words: '', took: 0 }; }
  const id = r.data.job?.id, all = await follow(id, { ms, cut });
  for (const l of all.lines) console.log(`             · ${short(l.say ?? JSON.stringify(l), 220)}${l.bytes ? ` [${l.bytes}]` : ''}${l.ok === false ? ' [not ok]' : ''}`);
  const took = Date.now() - from;
  console.log(`             = ${all.end} ${short(all.last)} in ${(took / 1000).toFixed(1)} s, the line broke ${all.breaks} times`);
  if (wants) check(all.end === wants, `${name}: ends as ${wants}`, all.last);
  check(!all.faults.length, `${name}: every line once and in order`, all.faults.slice(0, 5));
  return { status: 202, id, ...all, took, freed: all.last?.freedBytes ?? null, code: all.last?.code ?? null };
}

// ── Pictures of the disk ────────────────────────────────────────

const SKIP = ['/proc', '/sys', '/dev', '/run', '/tmp', '/var/tmp', '/home/runner', '/root', '/srv', '/opt', '/mnt', '/snap', '/var/lib/waagent', '/var/lib/docker', '/var/lib/containerd', `${H}/.pm2/logs`];
// What changes on a machine that runs, without anybody having done anything.
const BY_ITSELF = [
  /^\/var\/log\/(journal(\/|$)|syslog$|auth\.log$|kern\.log$|daemon\.log$|messages$|wtmp$|btmp$|lastlog$|sysstat(\/|$)|azure|waagent|chrony|cron\.log$|snapd)/,
  /^\/var\/lib\/(systemd|dhcp|NetworkManager|logrotate|update-notifier|private|fwupd|chrony|ubuntu-advantage|PackageKit|upower|command-not-found|apt\/periodic|azure|hyperv)(\/|$)/, /^\/var\/lib\/snapd\/(state\.json|cache|apparmor|seccomp|features|system-key|dbus-1)/,
  /^\/var\/(spool\/cron\/crontabs$|cache\/(snapd|private|ldconfig|apparmor))/, /^\/etc\/(mtab|resolv\.conf)$/,
  new RegExp(`^${APP}/data/(sid\\.db(-wal|-shm)?$|care(/|$)|copies(/|$)|rooms\\.pid$|rooms-running\\.json)`), new RegExp(`^${H}/\\.pm2/`),
];
let pictures = 0;
/** Every file, folder and link of the disk with size, time, owner and rights, and a sum for everything in the home folder and /etc. */
export function picture() {
  const file = `/root/picture-${++pictures}`;
  const skip = SKIP.map((p) => `-path ${quote(p)}`).join(' -o ');
  const r = root(`set -e
    find / ${H} -xdev \\( ${skip} \\) -prune -o -type d -printf '%p\\t%y %m %U:%G\\0' -o -printf '%p\\t%y %s %T@ %m %U:%G %l\\0' 2>/dev/null | sort -zu > ${file} || true
    find ${H} /etc -xdev \\( ${skip} -o -path ${APP}/data/sid.db\\* -o -path ${APP}/data/care -o -path ${APP}/data/copies -o -path ${H}/.pm2 \\) -prune -o -type f -print0 2>/dev/null | xargs -0 -r -P 4 -n 500 sh -c 'sha256sum -z -- "$@" > ${file}.part.$$' x || true
    cat ${file}.part.* > ${file}.sums; rm -f ${file}.part.*        # each its own file: four that write into one cut each other's lines
    wc -c ${file} ${file}.sums | head -2`, { ms: 300_000 });
  if (!fs.statSync(file).size) throw new Error(`no picture: ${r.all}`);
  const map = new Map();
  for (const one of fs.readFileSync(file, 'latin1').split('\0')) { const t = one.lastIndexOf('\t'); if (t > 0) map.set(one.slice(0, t), one.slice(t + 1)); }
  for (const one of fs.readFileSync(`${file}.sums`, 'latin1').split('\0')) if (one.length > 66) { const p = one.slice(66); map.set(p, `${map.get(p)} ${one.slice(0, 64)}`); }
  fs.rmSync(file); fs.rmSync(`${file}.sums`);
  return map;
}
/** Names in a picture are bytes, one letter each. */
export const inPicture = (name) => Buffer.from(name, 'utf8').toString('latin1');
export function changes(before, after, mayToo = []) {
  const fine = [...BY_ITSELF, ...mayToo], out = { gone: [], changed: [], added: [] };
  const counts = (p) => !fine.some((rx) => rx.test(p));
  for (const [p, was] of before) { const is = after.get(p); if (is === was) continue; if (counts(p)) (is === undefined ? out.gone : out.changed).push(is === undefined ? p : `${p}: ${was} -> ${is}`); }
  for (const p of after.keys()) if (!before.has(p) && counts(p)) out.added.push(p);
  return out;
}
const some = (list) => list.slice(0, 12).concat(list.length > 12 ? [`and ${list.length - 12} more`] : []);
/** `goes`: what has to be gone, by pattern. Everything else has to be exactly as it was. Gives back what went. */
export function onlyThis(what, before, after, { goes = [], may = [] } = {}) {
  const { gone, changed, added } = changes(before, after, may), wanted = (p) => goes.some((rx) => rx.test(p));
  const wrong = gone.filter((p) => !wanted(p)), left = [...before.keys()].filter((p) => wanted(p) && after.has(p));
  check(!wrong.length, `${what}: nothing else is gone (${before.size} files and folders compared)`, some(wrong));
  check(!changed.length, `${what}: nothing else has changed`, some(changed));
  check(!added.length, `${what}: nothing is lying about that was not there`, some(added));
  if (wrong.length || changed.length || added.length) say('what the machine did by itself meanwhile:', root("journalctl --since '-40 s' -o short-precise --no-pager | grep -vE 'sudo|pam_unix' | cut -c1-200 | tail -n 40").out);
  return { gone: gone.filter(wanted), left };
}
export const counts = (map, rx) => [...map.keys()].filter((p) => rx.test(p)).length;

/**
 * Who has a file open is asked of /proc, as root. Each of these keeps that question from being answered: then
 * nobody knows, and nothing may go. `work` gets a name for each, and everything is as before afterwards.
 */
export async function blind(work) {
  const rule = '/etc/sudoers.d/zz-care-look', fake = '/usr/local/sbin/find', forbid = (what) => `printf '%s\\n' 'ubuntu ALL=(ALL) NOPASSWD: ALL, !${what}' > ${rule} && chmod 440 ${rule} && visudo -cq`;
  for (const [name, on] of [
    ['the look is refused', forbid('/usr/bin/timeout * find /proc/*')],
    ['the second look is refused', forbid('/usr/bin/stat *')],
    ['the look is ended in the middle', `printf '%s\\n' '#!/bin/bash' 'for a; do case $a in /proc/[0-9]*) kill -TERM $$; sleep 1 ;; esac; done' 'exec /usr/bin/find "$@"' > ${fake} && chmod 755 ${fake}`],
  ]) {
    const r = root(on); check(r.code === 0, `${name}: it is set up so`, r.all);
    try { await work(name); } finally { root(`rm -f ${rule} ${fake}`); }
  }
  check(user('sudo -n stat -c %i /root').code === 0 && root('command -v find').out.trim() === '/usr/bin/find', 'and all is as before');
}

// ── Processes ───────────────────────────────────────────────────

export function processes() {
  const { out } = user('pm2 jlist 2>/dev/null');
  const from = out.indexOf('[{');
  if (from < 0) return [];
  return JSON.parse(out.slice(from, out.lastIndexOf(']') + 1)).map((p) => ({ name: p.name, pid: p.pid, status: p.pm2_env.status, restarts: p.pm2_env.restart_time, up: p.pm2_env.pm_uptime, out: p.pm2_env.pm_out_log_path, err: p.pm2_env.pm_err_log_path }));
}
export const pids = () => Object.fromEntries(processes().map((p) => [p.name, p.pid]));
/** The names of the variables each process was started with, and whether a secret of .env is among the values. */
export function environments() {
  return Object.fromEntries(processes().filter((p) => p.pid).map(({ name, pid }) => {
    const all = fs.readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').filter(Boolean);
    return [name, { names: all.map((l) => l.split('=')[0]).filter((n) => !/^(SHLVL|_|OLDPWD)$/.test(n)).sort(), secret: all.some((l) => l.includes(MARK) || l.includes(PASSWORD)) }];
  }));
}
/** Every process of the site has PM2 above it: none of before goes on beside it, and no job is left. */
async function orphans() {
  await sleep(1500);
  const all = new Map(root('ps -eo pid=,ppid=,user=,args=').out.split('\n').filter(Boolean).map((l) => { const [, pid, parent, who, args] = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(l); return [pid, { pid, parent, who, args }]; }));
  const below = (p) => { for (let at = p; at; at = all.get(at.parent)) if (/PM2 v\S+: God Daemon/.test(at.args)) return true; return false; };
  const alone = [...all.values()].filter((p) => p.who === 'ubuntu' && /sid-be|care|npm|git /.test(p.args) && !/PM2 v/.test(p.args) && !below(p));
  check(!alone.length, 'every process of the site stands below PM2, none is left over', alone);
  check([...all.values()].filter((p) => /PM2 v\S+: God Daemon/.test(p.args)).length === 1, 'PM2 runs once');
}
export const saved = () => { try { return JSON.parse(fs.readFileSync(`${H}/.pm2/dump.pm2`, 'utf8')).map((p) => p.name).sort(); } catch (err) { return [`no dump: ${err.message}`]; } };
export async function healthy(ms = 60_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) { const r = await ask('GET', '/health', { token: null, careKey: null, ms: 2000 }); if (r.status === 200 && r.data?.uptime > 0) return r; await sleep(250); }
  return null;
}
/** Asks for a sign of life ten times a second, until stop(): how long the API was away, and what it said of itself. */
export function watchHealth() {
  const away = []; const said = []; let on = true, from = null;
  const loop = (async () => {
    while (on) {
      const r = await ask('GET', '/health', { token: null, careKey: null, ms: 1500 });
      const ok = r.status === 200;
      if (!ok && from === null) from = Date.now();
      if (ok && from !== null) { away.push(Date.now() - from); from = null; }
      const now = ok ? r.json.message : r.status;
      if (said.at(-1) !== now) said.push(now);
      await sleep(100);
    }
    if (from !== null) away.push(Date.now() - from);
  })();
  return { stop: async () => { on = false; await loop; return { away, longest: Math.max(0, ...away), said }; } };
}
/** One plain start first: what the site removes by itself then (files no row leads to) goes before the first picture. */
async function settle() {
  const before = picture(); user('pm2 restart sid-be sid-be-consumer sid-be-editor >/dev/null'); await sleep(8000);
  if (!await healthy()) throw new Error('the site does not start at all');
  say('removed by the site itself on a start:', changes(before, picture()).gone);
}
/** What visitors saved is still there, and the database is whole. */
export function savedIsWhole(what) {
  const r = user(`cd ~/sid-be && node --input-type=commonjs -e 'const D=require("better-sqlite3"),d=new D("data/sid.db",{readonly:true});console.log(d.pragma("integrity_check",{simple:true}),d.prepare("SELECT count(*) n, min(words) a, max(n) b FROM care_check").get().n)'`);
  check(r.out.trim() === 'ok 5000', `${what}: the database is whole, with every line`, r.all.slice(-400));
}
/** No secret and no content of .env in anything that is written down. */
export function noSecrets(what) {
  const r = root(`grep -rlF -e ${quote(MARK)} -e ${quote(PASSWORD)} ${APP}/data/care ${H}/.pm2 /var/log 2>/dev/null | head; test -e /tmp/care-sourced && echo '.env was run as a script'; ls ${H}/care-oops ${APP}/care-oops /tmp/care-oops 2>/dev/null`);
  check(!r.out.trim(), `${what}: no secret in a log, and nothing of .env or of a name was run as a command`, r.out);
}
export const sha = (rev = 'HEAD', dir = APP) => user(`git -C ${dir} rev-parse ${rev}`).out.trim();
