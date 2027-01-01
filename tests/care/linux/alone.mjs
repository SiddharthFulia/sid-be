// A full disk, and nobody presses anything. Cleaning on a full disk once found the site gone, and no button had
// ended it. So this only looks on for five minutes: who runs, whether the API answers, and what the first one that
// falls said last. What PM2 and the programs say goes to memory here, because on the disk there is no room for it.
// Five minutes on purpose: the site held for a while the first time. It prints a line every second.
//
// What PM2 itself says went to memory in the first runs, and it stood all five minutes. So the second form leaves
// its log on the full disk, as on the server, and lets the disk be emptied and filled again and again. What can't
// be written then is read from the kernel.
//
//   node alone.mjs <hand|systemd>     PM2 started by hand over SSH and its log in memory, or by systemd and its log on the disk

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { APP, H, OURS, ask, check, freeBytes, healthy, logIn, look, openCare, ready, root, run, saved, savedIsWhole, say, sleep, user, who } from './stand.mjs';

const mode = process.argv[2]; if (!['hand', 'systemd'].includes(mode)) throw new Error('hand or systemd');
const SHM = '/dev/shm/care-logs', LOG = mode === 'hand' ? `${SHM}/pm2.log` : `${H}/.pm2/pm2.log`, now = () => new Date().toISOString().slice(11, 19);
const words = () => { const w = who(); return `PM2 ${w.pm2.length} [${w.pm2.join()}], ${Object.entries(w.site).map(([n, p]) => `${n} ${p.join('+')}`).join(', ') || 'nobody else'}`; };
/** What PM2 would start after the machine was off, and whether PM2 is about to replace itself. */
const list = () => { const size = (f) => { try { return fs.statSync(`${H}/.pm2/${f}`).size; } catch { return 'gone'; } }; return `list ${size('dump.pm2')} and ${size('dump.pm2.bak')} bytes${root("pgrep -af 'pm2 update$'").out.trim() ? ', pm2 update is at work' : ''}`; };
const whole = () => { const w = who(); return w.pm2.length === 1 && ['server.js', 'face', 'tool'].every((n) => w.site[n]); };
const fill = () => user('cat /dev/zero >> ~/filler 2>/dev/null; true');
let fell = null, traces = null, ended = false;

async function watch(seconds, { visits = false } = {}) {
  for (let i = 0; i < seconds; i += 1) {
    const from = Date.now(); if (mode === 'systemd' && i % 20 === 10) { root(`rm -f ${H}/filler; : > ${LOG}`); fill(); } else if (i % 10 === 0) fill();
    if (visits && i % 10 === 5) { await logIn().catch(() => {}); await look(); await ask('GET', '/chess/matches/lobby/live', { token: null, careKey: null }); }
    const r = await ask('GET', '/health', { token: null, careKey: null, ms: 900 }), line = `${words()}, ${list()}`;
    console.log(`  ${now()} ${String(freeBytes()).padStart(9)} bytes free, health ${r.status || r.text}, ${line}`);
    if (!fell && (r.status !== 200 || !whole())) { fell = `${now()} health ${r.status || r.text}, ${line}`; say('the first one is gone'); lastWords(); }
    await sleep(Math.max(0, 1000 - (Date.now() - from)));
  }
}
function lastWords() {
  const show = (title, line) => console.log(`--- ${title}\n${root(line).out.trimEnd()}`);
  show('PM2 said of a fault', `grep -n -A 14 -E 'global error|Resurrecting' ${LOG} | head -n 60 | cut -c1-260`); show('PM2 said last', `tail -n 45 ${LOG} | cut -c1-260`); show('the programs said', `tail -n 45 ${SHM}/programs.log | cut -c1-260`);
  show('no room, signals and ends, as the kernel saw them', `grep -hE 'ENOSPC|exit_group|exited with|killed by|SIG(TERM|INT|KILL|PIPE|BUS|ABRT|SEGV|HUP)' ${SHM}/trace.* 2>/dev/null | grep -v 'exited with 0' | tail -n 40 | cut -c1-420`);
  show('systemd', 'systemctl show pm2-ubuntu -p ActiveState,SubState,Result,ExecMainStatus,NRestarts; journalctl -u pm2-ubuntu --no-pager -o short-precise | tail -n 12 | cut -c1-200'); show('the kernel', "dmesg | grep -iE 'oom|killed process' | tail -n 5");
}

await run([
  [`PM2, ${mode === 'hand' ? 'started by hand' : 'as a service of systemd'}`, async () => {
    root(`mkdir -p ${SHM} && chown ubuntu:ubuntu ${SHM}; command -v strace >/dev/null || apt-get install -y -q strace >/dev/null 2>&1`);
    if (mode === 'hand') { root('systemctl stop pm2-ubuntu; systemctl disable pm2-ubuntu'); user('pm2 kill >/dev/null'); user(`PM2_LOG_FILE_PATH=${LOG} pm2 resurrect >/dev/null`); }
    else root('systemctl restart pm2-ubuntu');
    check(await healthy(), 'the API is there'); await sleep(4000); say(words());
    check(whole(), 'everybody runs', words()); check(fs.existsSync(LOG) && fs.readFileSync(LOG, 'utf8').includes('New PM2 Daemon started'), `PM2 writes its log to ${LOG}`, root(`ls -la ${SHM}`).out);
    user(`nohup pm2 logs --raw --lines 0 > ${SHM}/programs.log 2>&1 < /dev/null &`);
    const { pm2, site } = who(); traces = root('command -v strace').code === 0;
    if (traces) spawn('strace', ['-f', '-tt', '-s', '300', '-e', 'trace=write,openat,ftruncate,kill,exit_group', '-o', `${SHM}/trace.all`, ...[...pm2, ...(site['server.js'] ?? [])].flatMap((p) => ['-p', p])], { stdio: 'ignore', detached: true }).unref();
    say('the kernel is asked too:', traces); await sleep(2000); check(whole(), 'and nobody minds being watched', words());
  }],
  ['Full, and nobody does anything', async () => { root(`rm -f ${H}/filler`); fill(); say(freeBytes(), 'bytes free'); await watch(170); }],
  ['Full, and the settings are open in a browser', async () => { await watch(120, { visits: true }); }],
  ['The API started on a full disk', async () => {
    // SQLite keeps two more files beside a database that is open. Where nobody has it open, they have to be made first.
    const start = (what) => {
      fill(); const files = root(`ls ${APP}/data | grep -F sid.db | tr '\\n' ' '`).out.trim();
      const r = user(`cd ~/sid-be && ROOMS=off PORT=4055 timeout -k 5 -s TERM 15 node server.js > ${SHM}/start.log 2>&1; echo "ended with $?"; grep -nE 'SQLITE|ENOSPC|code:' ${SHM}/start.log | head -n 8 | cut -c1-260; echo ...; head -n 25 ${SHM}/start.log | cut -c1-260`, { ms: 40_000 });
      say(`${what}, ${freeBytes()} bytes free, there are ${files}:`, r.out);
    };
    start('beside the one that runs'); say(words());
    if (who().pm2.length) user('pm2 stop sid-be sid-be-consumer sid-be-editor >/dev/null'); await sleep(3000); start('with nobody at the database');
    ended = true;
  }],
  ['What became of it', async () => {
    lastWords(); if (fell) say('the first change was at', fell);
    check(!fell, 'the site lives through five minutes on a full disk', fell);
    const names = saved(); check(JSON.stringify(names) === JSON.stringify([...OURS, 'other-tool'].sort()), 'what PM2 has written down still has all of them', [names, root(`ls -la ${H}/.pm2/dump*`).out]);
    root(`rm -f ${H}/filler; sync`); say('there is room again:', freeBytes());
    if (ended && who().pm2.length) user('pm2 start sid-be sid-be-consumer sid-be-editor >/dev/null');      // these I have stopped myself
    for (let i = 0; i < 30 && !(whole() && await healthy(1000)); i += 1) await sleep(1000);
    const by = whole() && !!await healthy(3000); say(by ? 'everybody is there by himself' : 'it does not come back by itself', words());
    if (!by) { if (mode === 'hand') user('pm2 kill >/dev/null; pm2 resurrect >/dev/null'); else root('systemctl restart pm2-ubuntu'); await healthy(); await sleep(4000); check(whole(), 'after one start by hand all are there', words()); }
    savedIsWhole('after the full disk'); await ready(); check((await openCare()).status === 200, 'and the page works');
  }],
], { quietStart: true });
