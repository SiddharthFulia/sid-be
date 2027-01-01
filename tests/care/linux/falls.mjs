// Does PM2 itself fall when the disk is full, and is emptying its logs to blame? Twice the site was gone a few
// seconds after a cleaning that had emptied them, and then the disk was filled again. So both by turns here, at
// least 15 times each: with and without `pm2 flush`, then the disk is filled, then a program writes lines for 20
// seconds. What falls is brought up again. About 15 minutes on purpose: it doesn't fall each time. It prints a line for each round.
//
// The reason, found here: PM2's own output is a file on the same disk (pm2.log). When a log finds no room, PM2 wants
// to say so there, and Node ends a program whose own output fails for the second time. So `ours` has to stand each time.
//
//   node falls.mjs hand        PM2 started by hand, its own log on the disk that is full, as it always is
//   node falls.mjs systemd     the same by systemd, which may start it again
//   node falls.mjs elsewhere   by hand, and only PM2's own log lies on another disk
//   node falls.mjs exact       by hand, no flush: PM2's log is 300 bytes long, or exactly one block of the disk
//   node falls.mjs kept        by hand, each time a flush, and then a megabyte of the disk is set aside (fallocate
//                              --keep-size) for PM2's own log alone, or for the logs of the programs as well
//   node falls.mjs ours        by hand, and the cleaning is the one of the settings: with room on the disk, and with little
// A number after it: how many rounds, 32 otherwise.
//
// The last words go to another disk too: what PM2 throws, and where from (a file that Node loads first, and its own reports).

import fs from 'node:fs';
import { H, ask, check, freeBytes, healthy, job, root, run, say, sleep, user, who } from './stand.mjs';

const mode = process.argv[2]; if (!['hand', 'systemd', 'elsewhere', 'exact', 'kept', 'ours'].includes(mode)) throw new Error('hand, systemd, elsewhere, exact, kept or ours');
const W = '/srv/words', WORDS = `${W}/words.log`, LOG = mode === 'elsewhere' ? `${W}/pm2.log` : `${H}/.pm2/pm2.log`, ROUNDS = Number(process.argv[3]) || 32, LAST = 17 * 60_000;
const NODE = `--require ${W}/first.cjs --report-uncaught-exception --report-directory=${W}/reports`;
const began = Date.now(), rounds = [], clock = () => new Date().toISOString().slice(11, 19);

const size = (f) => { try { return fs.statSync(f).size; } catch { return 'gone'; } };
const list = () => `list ${size(`${H}/.pm2/dump.pm2`)} and ${size(`${H}/.pm2/dump.pm2.bak`)} bytes`;
const names = (w = who()) => `PM2 ${w.pm2.join('+') || 'is gone'}, ${Object.entries(w.site).map(([n, p]) => `${n} ${p.join('+')}`).join(', ') || 'nobody else'}`;
const whole = (w = who()) => w.pm2.length === 1 && ['server.js', 'index.js', 'videoEditor.js', 'face', 'tool'].every((n) => w.site[n]?.length === 1);
const fill = () => user('cat /dev/zero >> ~/filler-2 2>/dev/null; true');
const FLUSH = 'pm2 flush >/dev/null 2>&1', setAside = (files) => `for f in ${files}; do fallocate -n -o "$(stat -c %s "$f")" -l 1048576 "$f"; done`;
const clean = async (most) => { user(`head -c $(($(df -B1 --output=avail ~ | tail -1) - ${most})) /dev/zero > ~/filler-2`); const r = await job('clean', ['site-logs'], { wants: null }); if (r.end !== 'done') say('it ended as', r.end, r.last); kept(); };
/** Each log PM2 has open takes a megabyte more on the disk than is written in it. */
const bare = []; let counted = 0;
const openLogs = () => { const pid = who().pm2[0]; return [...new Set(fs.readdirSync(`/proc/${pid}/fd`).map((n) => { try { return fs.readlinkSync(`/proc/${pid}/fd/${n}`); } catch { return ''; } }).filter((f) => f.endsWith('.log')))]; };
function kept() {
  const all = openLogs().map((f) => { const { size: written, blocks } = fs.statSync(f); return { f: f.replace(`${H}/.pm2/`, ''), written, more: blocks * 512 - written }; });
  if (!counted) for (const a of all) console.log(`             ${a.f}: ${a.written} bytes written, ${a.more} more are kept`);
  counted = Math.max(counted, all.length); bare.push(...all.filter((a) => a.more < 1_000_000));
}
/** What is done before the disk is filled, by turns, each as the user of the site. */
const WAYS = { ours: { 'much room': () => clean(150_000_000), 'little room': () => clean(20_000_000) }, exact: { '300 bytes': 'head -c 300 /dev/zero > ~/.pm2/pm2.log', 'one block': 'head -c 4096 /dev/zero > ~/.pm2/pm2.log' }, kept: { 'kept for PM2': `${FLUSH}; ${setAside('~/.pm2/pm2.log')}`, 'kept for all': `${FLUSH}; ${setAside('~/.pm2/pm2.log ~/.pm2/logs/*.log')}` } }[mode] ?? { flushed: FLUSH, 'not flushed': ':' };
const since = (from) => { try { return fs.readFileSync(WORDS, 'utf8').slice(from); } catch { return ''; } };
const unit = () => root('systemctl show pm2-ubuntu -p ActiveState,SubState,Result,ExecMainStatus,NRestarts').out.trim().replaceAll('\n', ' ');

/** All of it away, then a good start with the list from the beginning. */
async function bringUp() {
  root(`rm -f ${H}/filler-2`);
  if (mode === 'systemd') root('timeout 20 systemctl stop pm2-ubuntu; systemctl kill -s KILL pm2-ubuntu; sleep 1; systemctl reset-failed pm2-ubuntu');
  const w = who(), left = [...w.pm2, ...Object.values(w.site).flat()]; if (left.length) root(`kill -9 ${left.join(' ')}`);
  root(`pkill -9 -f '[/]talk.py'; rm -f ${H}/.pm2/*.sock; cp ${W}/dump.pm2 ${H}/.pm2/dump.pm2; cp ${W}/dump.pm2 ${H}/.pm2/dump.pm2.bak; chown ubuntu:ubuntu ${H}/.pm2/dump.pm2*`);
  if (mode === 'systemd') root('systemctl start pm2-ubuntu'); else user(`NODE_OPTIONS='${NODE}'${mode === 'elsewhere' ? ` PM2_LOG_FILE_PATH=${LOG}` : ''} pm2 resurrect >/dev/null`);
  for (let i = 0; i < 40 && !(whole() && await healthy(1000)); i += 1) await sleep(500);
  await sleep(1500);
  return whole();
}

/** After PM2 has gone, with the disk still full: who is left, whether the API answers, and who comes back by himself. */
async function after(seconds) {
  const from = Date.now(); let last = '', back = null;
  while (Date.now() - from < seconds * 1000) {
    const w = who(), r = await ask('GET', '/health', { token: null, careKey: null, ms: 900 }), now = `API ${r.status || r.text}, ${names(w)}, ${list()}${mode === 'systemd' ? `, ${unit()}` : ''}`, t = ((Date.now() - from) / 1000).toFixed(0);
    if (now !== last) { console.log(`       after ${t} s: ${now}`); last = now; }
    if (whole(w) && r.status === 200) { back = Number(t); break; }
    await sleep(1000);
  }
  return back;
}

await run([
  ['The stand', async () => {
    root(`mkdir -p ${W}/reports && cp ${H}/.pm2/dump.pm2 ${W}/dump.pm2`);
    // Only PM2's own process does this. It changes nothing, it writes down. (PM2_NODE_OPTIONS would go to the Python programs as well.)
    fs.writeFileSync(`${W}/first.cjs`, `
if (!(process.argv[1] ?? '').endsWith('/pm2/lib/Daemon.js')) return;
const fs = require('node:fs'), { Domain } = require('node:domain'), exit = process.exit, emit = Domain.prototype.emit;
const note = (what, err) => { try { fs.appendFileSync('${WORDS}', new Date().toISOString().slice(11, 23) + ' ' + process.pid + ' ' + what + (err ? ': ' + (err.code ?? '') + ' ' + (err.stack ?? err) : '') + '\\n'); } catch { /* nothing to be done */ } };
Domain.prototype.emit = function (name, err) { if (name === 'error') note('PM2 global error', err); return emit.apply(this, arguments); };
process.on('uncaughtExceptionMonitor', (err, from) => note(from, err));
process.on('exit', (code) => note('ends with ' + code));
process.exit = (code) => { note('process.exit(' + code + ')', new Error('from')); return exit.call(process, code); };
note('begins');
`);
    root(`chown -R ubuntu:ubuntu ${W}`);
    fs.writeFileSync(`${H}/other-tool/talk.py`, "import sys, time\nn = 0\nwhile True:\n    n += 1\n    print(n, 'a line as a program writes it, with about a hundred letters, so that it is like those of the site', flush=True)\n    if n % 10 == 0: print(n, 'and one about a fault', file=sys.stderr, flush=True)\n    time.sleep(0.1)\n");
    root(`chown ubuntu:ubuntu ${H}/other-tool/talk.py`);
    if (mode === 'systemd') root(`mkdir -p /etc/systemd/system/pm2-ubuntu.service.d && printf '[Service]\\nEnvironment="NODE_OPTIONS=${NODE}"\\n' > /etc/systemd/system/pm2-ubuntu.service.d/words.conf && systemctl daemon-reload`);
    else { root('systemctl stop pm2-ubuntu; systemctl disable pm2-ubuntu'); user('pm2 kill >/dev/null'); }
    if (!check(await bringUp(), 'everybody runs', names())) { console.log(root(`tail -n 30 ${LOG}`).out); process.exit(1); }
    user('cd ~/other-tool && pm2 start talk.py --interpreter python3 --name talker >/dev/null && pm2 save >/dev/null'); root(`cp ${H}/.pm2/dump.pm2 ${W}/dump.pm2`);
    if (!check(await bringUp(), 'and once more, with one that talks', names())) { console.log(root(`tail -n 30 ${LOG}`).out); process.exit(1); }
    check(/ begins\n/.test(since(0)), 'PM2 writes down its last words elsewhere', since(0)); check(size(LOG) > 0, `its log is ${LOG}`);
    user(`cat /dev/zero > ~/filler 2>/dev/null; truncate -s -${mode === 'ours' ? 200 : 30}M ~/filler`); say(freeBytes(), 'bytes free between two rounds');
  }],
  ['Node alone: a process whose log lies on a full disk', async () => {
    fill();
    for (const [what, line] of [['one line at a time', 'let n=0;setInterval(()=>{console.error("a line that finds no room");if(++n>200)process.exit(0)},5)'], ['two lines at once', 'let n=0;setInterval(()=>{console.error("a line that finds no room");console.error("and one more");if(++n>200)process.exit(0)},5)'], ['a line and an Error', 'let n=0;setInterval(()=>{console.log("a line that finds no room");console.error(new Error("no room"));if(++n>200)process.exit(0)},5)']]) {
      const r = user(`: > ~/node.log; head -c 4096 /dev/zero >> ~/node.log 2>/dev/null; node --report-uncaught-exception --report-directory=${W}/reports -e '${line}' >> ~/node.log 2>&1; echo $?`); say(`${what}: ends with`, r.out.trim());
    }
    root(`rm -f ${H}/node.log`);
  }],
  ['By turns', async () => {
    let long = 0;
    for (let i = 0; i < ROUNDS && Date.now() - began < LAST; i += 1) {
      const way = Object.keys(WAYS)[i % 2]; root(`rm -f ${H}/filler-2`); if (!whole() && !await bringUp()) { say('it does not come up', names()); continue; }
      user(`pm2 reloadLogs >/dev/null 2>&1; sleep 0.3; ${typeof WAYS[way] === 'string' ? WAYS[way] : ':'}`); if (typeof WAYS[way] === 'function') await WAYS[way]();      // a log that found no room once stays closed otherwise, and can't fail again
      const was = who().pm2[0], words = size(WORDS), from = Date.now(); fill(); const full = Date.now(), free = freeBytes(); let fell = null;
      while (Date.now() - full < 20_000) { const w = who(); if (w.pm2[0] !== was || w.pm2.length !== 1) { fell = (Date.now() - from) / 1000; break; } await sleep(200); }
      rounds.push({ way, fell });
      console.log(`  ${clock()} ${String(i + 1).padStart(2)} ${way.padEnd(12)} ${free} bytes free, ${fell === null ? 'PM2 stands' : `PM2 FELL after ${fell.toFixed(1)} s`}, ${list()}, pm2.log ${size(LOG)}, the talker's ${size(`${H}/.pm2/logs/talker-out.log`)}`);
      if (fell === null) continue;
      const first = rounds.filter((r) => r.fell !== null).length < 3; await sleep(500);
      console.log(since(words).split('\n').slice(0, first ? 60 : 3).map((l) => `         ${l.slice(0, 200)}`).join('\n'));
      if (long < 2) { long += 1; const back = await after(130); say(back === null ? 'not back by itself within 130 s' : `back by itself after ${back} s`); } else await after(4);
      await bringUp();
    }
  }],
  ...(mode === 'ours' ? [['A log that found no room is opened again after the job that made some', async () => {
    if (!whole() && !await bringUp()) throw new Error(names());
    const TALK = `${H}/.pm2/logs/talker-out.log`, heard = () => openLogs().includes(TALK);
    root(`rm -f ${H}/filler ${H}/filler-2; mkdir -p ${H}/.cache/pip/http && head -c 300000000 /dev/zero > ${H}/.cache/pip/http/more && chown -R ubuntu:ubuntu ${H}/.cache`);
    await job('clean', ['site-logs']); check(heard(), 'its log is open', openLogs());
    user(`: > ${TALK}`); fill();      // emptied by somebody else, so without its megabyte
    for (let i = 0; i < 40 && heard(); i += 1) await sleep(500);
    check(!heard() && whole(), 'on the full disk its log closes, and PM2 stands', [freeBytes(), size(TALK), names()]);
    const r = await job('clean', ['pip-cache']); check(r.freed > 250e6, 'the cleaning makes room', r.last); await sleep(4000);
    const then = size(TALK); await sleep(2000); check(heard() && size(TALK) > then, 'its log is open again and goes on', [then, size(TALK), openLogs()]); kept();
  }]] : []),
  ['What it comes to', async () => {
    for (const way of Object.keys(WAYS)) { const all = rounds.filter((r) => r.way === way), fell = all.filter((r) => r.fell !== null); say(`${way}: ${fell.length} of ${all.length} times PM2 fell`, fell.map((r) => `${r.fell.toFixed(1)} s`).join(', ')); check(all.length >= Math.floor(ROUNDS / 2) - 1, 'enough rounds of it', all.length); }
    const reports = root(`ls ${W}/reports | wc -l; f=$(ls -t ${W}/reports/*.json 2>/dev/null | tail -1); [ -n "$f" ] && python3 -c "import json,sys; r=json.load(open(sys.argv[1])); print(r['header']['trigger'], r['header']['commandLine'][:3]); print(json.dumps(r['javascriptStack'], indent=1)[:3000])" "$f"`).out; say('reports of Node:'); console.log(reports);
    if (['elsewhere', 'kept', 'ours'].includes(mode)) check(rounds.every((r) => r.fell === null), `${{ elsewhere: 'with its own log on another disk', kept: 'with room set aside for the logs', ours: 'after the cleaning of the settings' }[mode]} PM2 stands each time`);
    if (mode === 'ours') check(counted >= 11 && !bare.length, `after each cleaning every one of the ${counted} logs PM2 has open has its megabyte`, bare.slice(0, 8));
    root(`rm -f ${H}/filler ${H}/filler-2`); check(await bringUp() && !!await healthy(), 'with room again the site runs', names());
  }],
], { quietStart: true });
