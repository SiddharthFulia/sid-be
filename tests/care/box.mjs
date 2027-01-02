// A made-up server for scripts/care.sh: <folder>/home/ubuntu/sid-be with the script in it, a /proc, a
// /var/log and stand-ins for the programs of the system. The file .care-test makes the script take
// <folder> for the root of everything (see `where` in the script), so nothing outside is touched.
// It works in Git Bash and on Linux.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WINDOWS = process.platform === 'win32';
/** How long a test waits for a job. Git Bash needs many times as long as Linux for each program it starts. */
export const JOB_MS = WINDOWS ? 240_000 : 60_000;
export const BASH = WINDOWS ? ['C:/Program Files/Git/usr/bin/bash.exe', 'C:/Program Files/Git/bin/bash.exe'].find((f) => fs.existsSync(f)) : 'bash';
const SCRIPT = fileURLToPath(new URL('../../scripts/care.sh', import.meta.url));
const FAKE = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url));
/** C:\a\b as bash writes it. */
export const posix = (p) => path.resolve(p).replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`);
const DAY = 86_400_000;
export const KB = 1024, MB = 1024 * KB;
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

let count = 0;
export function box({ sudo = true, flock = true } = {}) {
  const root = path.resolve(`server-${++count}`);
  fs.mkdirSync(root);
  const R = posix(fs.realpathSync.native(root)), home = `${R}/home/ubuntu`, app = `${home}/sid-be`;
  const at = (p) => path.join(root, p.startsWith(R) ? p.slice(R.length) : p);
  const real = { 'home folder': home };

  /** A file of so many bytes, as old as it should be. */
  const put = (p, content = '', { days = 0, mode } = {}) => {
    const file = at(p);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'number' ? Buffer.alloc(content, 1) : content, mode ? { mode } : undefined);
    if (days) { const then = new Date(Date.now() - days * DAY); fs.utimesSync(file, then, then); }
    return file;
  };
  const folder = (p) => fs.mkdirSync(at(p), { recursive: true });
  const env = {
    PATH: WINDOWS ? '/usr/bin:/bin' : process.env.PATH,
    HOME: home, MSYS: 'winsymlinks:lnk', MSYS2_ARG_CONV_EXCL: '*', ...(WINDOWS && { SYSTEMROOT: process.env.SYSTEMROOT, TEMP: process.env.TEMP, TMP: process.env.TMP }),
  };
  /** Words for bash itself, for links and names that Windows can't make. $R is the folder. */
  const sh = (words, more = {}) => {
    const r = spawnSync(BASH, ['-c', words], { cwd: root, env: { ...env, R, ...more }, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`bash: ${r.stderr || r.error}`);
    return r.stdout;
  };
  const link = (p, target) => { fs.mkdirSync(path.dirname(at(p)), { recursive: true }); sh('ln -s -- "$TO" "$R$AT"', { TO: target, AT: p.startsWith(R) ? p.slice(R.length) : p }); };
  /** The same without waiting for it. */
  const bash = (words, more = {}) => spawn(BASH, ['-c', words], { cwd: root, env: { ...env, R, ...more }, stdio: 'ignore' });
  const there = (p) => spawnSync(BASH, ['-c', '[[ -e $1 || -L $1 ]]', 'x', p.startsWith(R) ? p : R + p], { env }).status === 0;
  /** A program of the system that isn't the real one. It notes that it was called. */
  const tool = (name, words) => { put(`/bin/${name}`, `#!/usr/bin/env bash\nprintf '%s\\n' "${name} $*" >>"${R}/calls"\n${words}\n`, { mode: 0o755 }); };

  put('/.care-test');
  put('/bin/node', `#!/usr/bin/env bash\nexec "${posix(process.execPath)}" "$@"\n`, { mode: 0o755 });
  put('/etc/passwd', 'root:x:0:0:root:/root:/bin/bash\nubuntu:x:1000:1000::/home/ubuntu:/bin/bash\n');
  put('/etc/group', 'ubuntu:x:1000:\n');
  put(`${app}/package.json`, '{ "name": "sid-be", "type": "module" }');
  put(`${app}/ecosystem.config.cjs`, 'module.exports = { apps: [{ name: "sid-be" }, { name: "sid-be-consumer" }, { name: "sid-be-editor" }] };\n');
  put(`${app}/scripts/care.sh`, fs.readFileSync(SCRIPT, 'utf8').replaceAll('\r', ''), { mode: 0o755 });
  put(`${app}/scripts/care-unused.sh`, fs.readFileSync(SCRIPT.replace(/care\.sh$/, 'care-unused.sh'), 'utf8').replaceAll('\r', ''), { mode: 0o755 });
  put(`${app}/data/sid.db`, 'the database');
  folder('/var/log'); folder('/var/cache'); folder('/var/lib'); folder('/usr/local/bin'); folder('/proc'); folder('/etc/systemd/system');
  if (sudo) tool('sudo', `[[ -e "${R}/no-sudo" ]] && { echo "sudo: a password is required" >&2; exit 1; }\n[[ $1 == -n ]] && shift\nexec "$@"`);
  else tool('sudo', 'echo "sudo: a password is required" >&2; exit 1');
  // Git Bash has no flock, but its perl knows the real one, with the same rules.
  if (WINDOWS && flock) put('/bin/flock', `#!/usr/bin/env bash
how=LOCK_EX wait=-1
while [[ $1 == -* ]]; do case $1 in -s) how=LOCK_SH ;; -n) wait=0 ;; -w) wait=$2; shift ;; esac; shift; done
exec perl -MFcntl=:flock -e 'my ($fd, $wait) = @ARGV; open(my $f, "<&=", $fd) or open($f, ">>&=", $fd) or exit 66; my $end = time + $wait; until (flock($f, '$how' | LOCK_NB)) { exit 1 if $wait >= 0 && time >= $end; select(undef, undef, undef, 0.1) }' "$1" "$wait"
`, { mode: 0o755 });

  /** A process in the made-up /proc: what it was started with, and what it has open. */
  const process_ = (pid, args, { open = [], exe, cwd, environ } = {}) => {
    put(`/proc/${pid}/cmdline`, `${args.join('\0')}\0`);
    folder(`/proc/${pid}/fd`);
    open.forEach((target, i) => link(`/proc/${pid}/fd/${i + 3}`, target.startsWith('socket:') ? target : R + target));
    if (exe) link(`/proc/${pid}/exe`, exe.startsWith(R) ? exe : R + exe);
    if (cwd) link(`/proc/${pid}/cwd`, R + cwd);
    if (environ) put(`/proc/${pid}/environ`, Object.entries(environ).map(([k, v]) => `${k}=${v}\0`).join(''));
  };
  const gone = (pid) => fs.rmSync(at(`/proc/${pid}`), { recursive: true, force: true });

  /** PM2 with a list of programs, run by fake-pm2.mjs. */
  const pm2 = (list = [{ name: 'sid-be', pid: 101 }, { name: 'sid-be-consumer', pid: 102 }, { name: 'sid-be-editor', pid: 103 }, { name: 'face-service', pid: 104 }]) => {
    put(`${home}/.pm2/pm2.pid`, '7');
    process_(7, ['PM2 v5.4.3: God Daemon (/home/ubuntu/.pm2)']);
    sh(`n=3; for l in pm2 ${list.map((p) => `logs/${p.name}-out logs/${p.name}-error`).join(' ')}; do ln -s -- "${home}/.pm2/$l.log" "$R/proc/7/fd/$n"; n=$((n+1)); done`);
    put('/pm2.json', JSON.stringify(list.map((p) => ({ status: 'online', restarts: 3, since: Date.now() - 3600_000, memory: 123 * MB, cpu: 1.5, ...p }))));
    tool('pm2', `env | cut -d= -f1 | sort >"${R}/pm2-env"\nexec "${posix(process.execPath)}" "${FAKE('fake-pm2.mjs').replace(/\\/g, '/')}" "${root.replace(/\\/g, '/')}" "$@"`);
    // The numbers in here are made up, so the script sends no signal and tells this instead (`signal` in care.sh).
    tool('kill', `exec "${posix(process.execPath)}" "${FAKE('fake-pm2.mjs').replace(/\\/g, '/')}" "${root.replace(/\\/g, '/')}" kill "$@"`);
  };

  /** A repository for the app with its remote beside it, and npm. Needs pm2() before. Gives push(files), which brings a version to the remote, and head(). */
  const git = () => {
    const real = process.env.BOX_GIT || (process.env.BOX_GIT = posix((process.env.PATH ?? process.env.Path).split(path.delimiter).map((d) => path.join(d, WINDOWS ? 'git.exe' : 'git')).find((p) => fs.existsSync(p))));
    put('/git-path', WINDOWS ? path.dirname(real.replace(/^\/(\w)\//, '$1:/')) : path.dirname(real));
    tool('git', `[[ "$*" == *fetch* || "$*" == *ls-remote* ]] && [[ -e "${R}/no-net" ]] && { echo "fatal: no net" >&2; exit 128; }\nexec "${real}" "$@"`);
    const g = (where, words) => sh(`cd "$R/${where}" && export GIT_CONFIG_NOSYSTEM=1 && G="${real}" && git() { "$G" -c user.name=x -c user.email=x@x -c commit.gpgsign=false -c init.defaultBranch=main -c core.autocrlf=false "$@"; } && ${words}`).trim();
    put(`${app}/.gitignore`, 'data/*\nnode_modules/\n.env\n');
    put(`${app}/node_modules/one/index.js`, 'one');
    g('home/ubuntu/sid-be', 'git init -q && git config core.autocrlf false && git add -A && git commit -qm "The first one" && git clone -q --bare . ../../../remote.git && git remote add origin ../../../remote.git && git clone -q ../../../remote.git ../../../author');
    const head = (where = 'home/ubuntu/sid-be') => g(where, 'git rev-parse HEAD');
    let n = 0;
    const push = (files, title = `Version ${++n}`) => {
      for (const [name, text] of Object.entries(files)) put(`/author/${name}`, text);
      g('author', `git add -A && git commit -qm '${title}' && git push -q origin HEAD:main`);
      return head('author');
    };
    const list = JSON.parse(fs.readFileSync(at('/pm2.json'), 'utf8'));
    fs.writeFileSync(at('/pm2.json'), JSON.stringify(list.map((p) => ({ ...p, revision: p.name === 'face-service' ? undefined : head() }))));
    put(`${home}/.pm2/dump.pm2`, JSON.stringify(list));
    // npm does what the file npm.txt of the version says: fail, hang, or a good installation
    tool('npm', `env | cut -d= -f1 | sort >"${R}/npm-env"\nhow=$(cat npm.txt 2>/dev/null)\n[[ $how == fail ]] && { rm -rf node_modules/one; echo "npm error code ENOTFOUND"; echo "npm error secret /home/x" ; exit 1; }\n[[ $how == *hang* ]] && { rm -rf node_modules/one; touch "${R}/hangs"; for ((i = 0; i < 150; i++)); do [[ -e "${R}/go-on" ]] && break; sleep 0.2; done; [[ -e "${R}/fails" ]] && exit 1; }\necho two >node_modules/two\necho "[database copy] good: 3 MB, written in 1 s, checked in 1 s, 4 copies"`);
    return { push, head, git: g };
  };
  /** An API that answers as fake-pm2.mjs says. Close it at the end. */
  const api = () => new Promise((done) => {
    const server = http.createServer((req, res) => {
      const me = JSON.parse(fs.readFileSync(at('/pm2.json'), 'utf8')).find((p) => p.name === 'sid-be');
      if (me.status !== 'online' || me.how === 'dead' || (me.how === 'dies' && Date.now() - me.since > 1500)) { req.socket.destroy(); return; }
      if (fs.existsSync(at('/busy'))) { fs.rmSync(at('/busy')); req.socket.destroy(); return; }      // once too busy for an answer
      const good = me.how !== 'no-db' || req.url === '/api/health';
      res.writeHead(good ? 200 : 500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: good, data: { uptime: (Date.now() - (me.how === 'old' ? me.before : me.since)) / 1000 } }));
    });
    server.listen(0, '127.0.0.1', () => { put(`${app}/.env`, `SECRET="a & b"\nPORT=${server.address().port}\n`); done(server); });
  });
  const programs = () => JSON.parse(fs.readFileSync(at('/pm2.json'), 'utf8'));

  const care = (args, more = {}) => {
    const r = spawnSync(BASH, [`${app}/scripts/care.sh`, ...args], { cwd: root, env: { ...env, ...more }, encoding: 'utf8', timeout: 120_000 });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const state = (...args) => { const { out, err, code } = care(['state', ...args]); try { return JSON.parse(out); } catch { throw new Error(`no JSON (${code}): ${out}\n${err}`); } };
  const item = (id) => state().items.find((i) => i.id === id);
  const file = (id) => at(`${app}/data/care/${id}.jsonl`);
  const lines = (id) => fs.readFileSync(file(id), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const start = (...args) => { const r = care(['start', ...args]); try { return { code: r.code, ...JSON.parse(r.out) }; } catch { throw new Error(`no JSON (${r.code}): ${r.out}\n${r.err}`); } };
  /** Starts a job and waits for its end. */
  const job = async (...args) => {
    const { job: id, ...other } = start(...args);
    if (!id) throw new Error(`not started: ${JSON.stringify(other)}`);
    for (const until = Date.now() + JOB_MS; Date.now() < until;) {
      const all = fs.readFileSync(file(id), 'utf8').split('\n').filter(Boolean);
      const last = all.length && JSON.parse(all.at(-1));
      if (last?.end) {
        for (let n = 0; n < 1200 && fs.existsSync(at(`${app}/data/care/at-work.${id}`)); n++) await sleep(50);      // eslint-disable-line no-await-in-loop
        return { id, lines: all.map((l) => JSON.parse(l)), ...last };
      }
      await sleep(150);      // eslint-disable-line no-await-in-loop
    }
    throw new Error(`no end: ${fs.readFileSync(file(id), 'utf8')}`);
  };
  /** Everything that is there, as `<type> <size> <path>`, without what the script writes for itself. */
  const all = () => sh('cd "$R" && find . \\( -path ./proc -o -path ./home/ubuntu/sid-be/data/care -o -path ./bin -o -path ./calls -o -path ./pm2-env -o -path ./npm-env -o -name sid.db-shm -o -name sid.db-wal \\) -prune -o \\( -type d -printf "d 0 %P\\0" -o -printf "%y %s %P\\0" \\)').split('\0').filter(Boolean).sort();
  const calls = () => (fs.existsSync(at('/calls')) ? fs.readFileSync(at('/calls'), 'utf8').split('\n').filter(Boolean) : []);
  return { R, root, home, app, at, real, env, put, folder, link, sh, bash, there, tool, process: process_, gone, pm2, git, api, programs, care, state, item, start, job, lines, file, calls, all, spawn: (args, options) => spawn(BASH, [`${app}/scripts/care.sh`, ...args], { cwd: root, env, ...options }) };
}
