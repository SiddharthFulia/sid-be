// Every cleaning once, really, through the API as the page does it. Before and after each one the whole
// disk is compared: what was named is gone, everything else is exactly as it was. And the cases in
// which nothing may go: the program is at work, a folder leads somewhere else, something is mounted in it.

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { APP, H, check, blind, changes, counts, freeBytes, job, look, noSecrets, onlyThis, picture, pids, press, processes, ready, root, run, savedIsWhole, say, sleep, there, unproved, user } from './stand.mjs';

const item = async (id) => (await look()).data.items?.find((i) => i.id === id);
const MB = 1e6;
let shot;                                  // the last picture: the one after a step is the one before the next

/** A server that takes calls and never answers, so that the real pip, npm and apt stay at work. */
const silent = net.createServer((s) => s.on('error', () => {})).listen(18080, '127.0.0.1');
/** Runs a real program as somebody, and looks whether the cleaning keeps its hands off while it runs. */
async function whileRunning(id, what, line, files) {
  const mine = spawn('bash', ['-c', line], { stdio: 'ignore', detached: true });
  try {
    await sleep(2500);
    if (mine.exitCode !== null) { check(false, `${what} runs for this check`); return; }
    const was = files.map(there);
    const now = await item(id);
    say(`${id} while ${what} runs: can ${now?.can}, ${now?.why}`);
    const r = await job('clean', [id], { wants: null });
    check(r.end !== 'done' || !r.freed, `${id}: not cleaned while ${what} runs`, { status: r.status, end: r.end, words: r.words });
    check(files.every((f, i) => there(f) === was[i]), `${id}: its files are still there`);
  } finally { try { process.kill(-mine.pid, 'SIGKILL'); } catch { /* ended */ } await sleep(300); }
}

/** One cleaning with a picture before and after. */
async function clean(id, { goes, may = [], least = 0, most = Infinity, ids = [id] }) {
  shot ??= picture();
  const before = shot, free = freeBytes();
  const planned = goes.map((rx) => counts(before, rx));
  const r = await job('clean', ids);
  const really = freeBytes() - free;
  shot = picture();
  const { gone, left } = onlyThis(ids.join(' and '), before, shot, { goes, may });
  check(!left.length, `${id}: everything that was named is gone (${gone.length})`, left.slice(0, 8));
  check(planned.every(Boolean), `${id}: there was something of every kind to clean`, planned);
  check(Number.isFinite(r.freed) && r.freed >= least && r.freed <= most, `${id}: says that ${(r.freed / MB).toFixed(1)} MB got free`, { said: r.freed, measured: really, least, most });
  check(Math.abs((r.freed ?? 0) - really) < 25 * MB + 0.1 * Math.abs(really), `${id}: and that is about what the disk says (${(really / MB).toFixed(1)} MB)`);
  return r;
}

await run([
  ['Nothing changes by itself', async () => {
    await ready();
    const first = picture(); await sleep(8000); const second = picture();
    const { gone, changed, added } = changes(first, second);
    check(!gone.length && !changed.length && !added.length, `two pictures of ${first.size} files and folders are the same`, { gone: gone.slice(0, 9), changed: changed.slice(0, 9), added: added.slice(0, 9) });
    shot = second;
  }],
  ['What the page shows', async () => {
    const now = await ready();
    say(now);
    check(now.supported === true && now.root === true, 'supported, and it may become root');
    check(now.items?.length === 9 && now.items.every((i) => i.can === true), 'nine things, all of them possible now', now.items?.map((i) => [i.id, i.can, i.why]));
    check(now.version?.id && now.busy === null, 'the version that runs, and no job');
    check(JSON.stringify(now.processes?.map((p) => p.name).sort()) === JSON.stringify(['face-service', 'sid-be', 'sid-be-consumer', 'sid-be-editor']), 'the four processes, and not the fifth', now.processes);
  }],
  ['Not while it is at work', async () => {
    const as = `exec sudo -H -u ubuntu env -i HOME=${H} USER=ubuntu PATH=${H}/.nvm/versions/node/v22.22.2/bin:/usr/bin:/bin`;
    await whileRunning('pip-cache', 'pip', `${as} python3 -m pip download --disable-pip-version-check --index-url http://127.0.0.1:18080/simple -d /tmp/none made-up`, [`${H}/.cache/pip/http/a/b/one`]);
    await whileRunning('npm-cache', 'npm', `cd ${H}/stand-in; ${as} npm install made-up --no-save --registry http://127.0.0.1:18080`, [`${H}/.npm/_cacache/content-v2/made-up`, `${H}/.nvm/.cache/made-up`]);
    await whileRunning('apt-cache', 'apt', 'exec apt-get -o Acquire::http::Proxy=http://127.0.0.1:18080 -o Acquire::https::Proxy=http://127.0.0.1:18080 -o Acquire::http::Timeout=100 update', ['/var/cache/apt/archives/made-up_1.0_arm64.deb']);
    shot = null;                                         // apt has touched its lists
  }],
  ['A folder mounted into the cache', async () => {
    root(`mkdir -p ${H}/.cache/pip/mounted && mount --bind ${H}/precious ${H}/.cache/pip/mounted`);
    const r = await job('clean', ['pip-cache'], { wants: null });
    check(there(`${H}/precious/inside/keep.bin`), 'what is mounted there is untouched', r.words);
    say(`it ended as ${r.end ?? r.status}; of the cache itself ${there(`${H}/.cache/pip/http/a/b/one`) ? 'nothing went' : 'the rest went'}`);
    root(`umount ${H}/.cache/pip/mounted && rmdir ${H}/.cache/pip/mounted`);
  }],
  ['The cache leads somewhere else', async () => {
    root(`mv ${H}/.cache/pip ${H}/.cache/pip-aside && ln -s ${H}/precious ${H}/.cache/pip`);
    const before = picture();
    await job('clean', ['pip-cache'], { wants: null });
    onlyThis('pip-cache as a link', before, picture());
    root(`rm ${H}/.cache/pip && mv ${H}/.cache/pip-aside ${H}/.cache/pip`);
    root(`mv ${APP}/data/combine-uploads ${APP}/data/aside && ln -s ../../precious/inside ${APP}/data/combine-uploads && touch -d '3 days ago' ${H}/precious/inside/keep.bin`);
    const second = picture();
    await job('clean', ['join-uploads'], { wants: null });
    onlyThis('join-uploads as a link', second, picture());
    root(`rm ${APP}/data/combine-uploads && mv ${APP}/data/aside ${APP}/data/combine-uploads`);
    shot = null;
  }],
  ['Nobody can say who has a file open', async () => {
    const files = ['/var/log/made-up/open.log.1', `${APP}/data/combine-uploads/old-open.mp4`], fds = files.map((f) => fs.openSync(f, 'r'));
    await blind(async (how) => {
      const before = picture();
      for (const id of ['old-logs', 'join-uploads']) { const r = await job('clean', [id], { wants: null }); check(r.status !== 202 || r.end === 'failed', `${id}, ${how}: it doesn't claim to be done`, r.last); }
      onlyThis(how, before, picture());
    });
    fds.forEach((fd) => fs.closeSync(fd)); await ready(); shot = null;
  }],
  ['The cache of pip', () => clean('pip-cache', { goes: [new RegExp(`^${H}/\\.cache/pip/[^]`)], may: [new RegExp(`^${H}/\\.cache/pip$`)], least: 30 * MB })],
  ['The cache of npm', () => clean('npm-cache', { goes: [new RegExp(`^${H}/\\.npm/_cacache/[^]`), new RegExp(`^${H}/\\.nvm/\\.cache/[^]`)], may: [new RegExp(`^${H}/(\\.npm/_cacache|\\.nvm/\\.cache|\\.npm/_logs/.*)$`)], least: 9 * MB })],
  ['The cache of apt', () => clean('apt-cache', { goes: [/^\/var\/cache\/apt\/archives\/.*\.deb$/], may: [/^\/var\/cache\/apt\//], least: 15 * MB })],
  ['The journal', async () => {
    const size = () => Number(root('du -sb /var/log/journal | cut -f1').out);
    const was = size(); if (was < 220 * MB) unproved(`journal: only ${was} bytes on this machine`);
    await clean('journal', { goes: [], least: was > 300 * MB ? 50 * MB : 0 });
    const is = size();
    check(is < 240 * MB, `the journal is down from ${(was / MB).toFixed(0)} to ${(is / MB).toFixed(0)} MB`);
    check(root('logger care-check-alive; sleep 1; journalctl --sync; journalctl -n 200 --no-pager | grep -c care-check-alive').out.trim() > 0, 'the journal still takes lines');
  }],
  ['Old logs', async () => {
    const fd = fs.openSync('/var/log/made-up/open.log.1', 'a');      // a program that still writes into the old one
    await sleep(300);
    const r = await clean('old-logs', {
      goes: [/^\/var\/log\/made-up\/(a\.log\.2\.gz|a\.log\.1|with space\.3\.gz|line\nbreak\.1|-rf\.1)$/],
      may: [/^\/var\/log\/(?!made-up\/|journal)([^]*)(\.gz|\.[0-9])$/], least: 15 * MB,       // what the machine itself had of them
    });
    fs.closeSync(fd);
    for (const keep of ['a.log', 'open.log.1', 'link.1', 'folder.1/keep.log', 'notes.10', 'v1.gz.keep']) check(there(`/var/log/made-up/${keep}`), `old-logs: ${keep} stays`, r.words);
  }],
  ['Logs of the site', async () => {
    const big = processes().find((p) => p.name === 'sid-be').out, gone = `${H}/.pm2/logs/long-gone-out.log`, was = fs.statSync(big).size, before = pids();
    await clean('site-logs', { goes: [] });
    check(was > 3 * MB && fs.statSync(big).size < MB / 2, `its log is down from ${was} to ${fs.statSync(big).size} bytes`);
    check(JSON.stringify(before) === JSON.stringify(pids()), 'nothing was restarted for it');
    const now = (await look()).data.items.find((i) => i.id === 'site-logs'); check(!there(gone) || fs.statSync(gone).size < MB, 'the log of a program PM2 no longer knows went too', now);
    check(!now.sizeBytes || now.sizeBytes < MB, 'and the page does not go on offering what does not go', now);
    await sleep(300); const size = fs.statSync(big).size; user('pm2 restart sid-be-editor >/dev/null'); await ready();
    say(`written since: ${fs.statSync(big).size - size} bytes`);
  }],
  ['Videos uploaded for joining', async () => {
    const fd = fs.openSync(`${APP}/data/combine-uploads/old-open.mp4`, 'r');
    await clean('join-uploads', { goes: [new RegExp(`^${APP}/data/combine-uploads/(old-1|old 2)\\.mp4$`)], least: 5 * MB });
    fs.closeSync(fd);
    for (const keep of ['new-1.mp4', 'old-open.mp4', 'old-folder/inside.mp4']) check(there(`${APP}/data/combine-uploads/${keep}`), `join-uploads: ${keep} stays`);
  }],
  ['Old versions of snaps', async () => {
    if (!/care-two/.test(root('snap list --all').out)) { unproved('old-snaps: no made-up snaps on this machine'); return; }
    await clean('old-snaps', { goes: [/^\/var\/lib\/snapd\/snaps\/care-two_x1\.snap$/], may: [/^\/var\/lib\/snapd\//, /^\/etc\/systemd\/system\//, /^\/var\/snap\//], least: 2 * MB });
    const { out } = root('snap list --all');
    check(/care-two\s+2\s+x2/.test(out) && !/x1.*disabled[^]*care-two/.test(out) && !/care-two\s+1\s/.test(out), 'the older version is gone, the newer one is there', out);
    check(/care-off\s+1\s+x1.*disabled/.test(out), 'what somebody switched off on purpose is still there', out);
  }],
  ['Again, with nothing left, and several at once', async () => {
    const r = await job('clean', ['pip-cache', 'npm-cache', 'join-uploads', 'apt-cache']);
    check(r.freed !== null && r.freed >= 0 && r.freed < 5 * MB, 'nothing got free, and it says so', r.last);
  }],
  ['Words that are not on the list', async () => {
    await ready();
    const before = picture();
    for (const ids of [['/etc'], ['../pip-cache'], ['pip-cache', 'home'], ['pip-cache; true'], ['$(id)'], ['--all'], [''], [], [null], [{}], [['pip-cache']], 'pip-cache', ['pip-cache', 'pip-cache'], Array(200).fill('journal'), ['__proto__'], ['constructor'], undefined]) {
      const r = await press('clean', ids);
      check(r.status === 400, `clean ${JSON.stringify(ids)?.slice(0, 60)} is refused`, [r.status, r.text]);
      if (r.status === 202) await sleep(3000);
    }
    for (const kind of ['rm', 'state', 'home', 'help', '', null, 'toString', ['clean']]) { const r = await press(kind, ['journal']); check(r.status === 400, `the kind ${JSON.stringify(kind)} is refused`, [r.status, r.text]); }
    onlyThis('after all those', before, picture());
  }],
  ['At the end', async () => { savedIsWhole('after all cleanings'); noSecrets('after all cleanings'); silent.close(); }],
]);
