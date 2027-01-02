// The home folder and its trash with scripts/care.sh: what is offered, what has to stay and why, and
// that nothing is deleted before the trash is emptied.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { KB, MB, box } from './box.mjs';

const WILD = [process.platform === 'win32' ? 'a "b" c' : 'a "b" \\ c', '-rf', '$(touch x) `y`', '<b>ü 🎈', 'two\nlines'];
function server() {
  const b = box();
  b.pm2();
  const { home, app } = b;
  b.put(`${home}/old/one`, MB);
  b.put(`${home}/old-site/server.js`, 'x');
  b.put(`${home}/film.mp4`, 300 * KB, { days: 9 });
  b.put(`${home}/.ssh/key`, 'x');
  b.put(`${home}/snap/x`, 'x');
  for (const [i, n] of WILD.entries()) b.sh('mkdir -- "$R/home/ubuntu/$N"; printf "%s" "$I" >"$R/home/ubuntu/$N/inside"', { N: n, I: String(i) });
  return b;
}
const home = (b) => { const { out, err } = b.care(['home']); try { return JSON.parse(out); } catch { throw new Error(`${out}\n${err}`); } };
const at = (list, name) => list.find((i) => i.name === name);

test('what is there, with any name, and what the server needs out of it', () => {
  const b = server();
  const { home: H, app } = b;
  for (const n of ['engine', 'tool', 'swapfile', 'web', 'my job', 'run', 'stands', 'linked', 'hung', 'site2']) b.put(`${H}/${n}/x`, 'x');
  b.put(`${app}/.env`, `PORT=1\nSTOCKFISH_PATH="${H}/engine/stockfish"\n`);
  b.put('/etc/systemd/system/tool.service', '[Service]\nExecStart=%h/tool/x\n');
  b.put('/proc/swaps', `Filename Type Size Used Priority\n${H}/swapfile file 1 0 -2\n`);
  b.put('/etc/nginx/sites-available/site', `server { root ${H}/web; }\nserver { root ${H}/old-site/dist; }\n`);
  b.tool('crontab', `echo '5 * * * * ${H}/my\\ job/x'`);
  b.process(70, ['python3', `${H}/run/x.py`]);
  b.process(71, ['node', 'server.js'], { cwd: '/home/ubuntu/stands' });
  b.link('/usr/local/bin/linked', `${H}/linked/x`);
  b.put('/proc/self/mountinfo', `22 1 8:1 / / rw - ext4 x rw\n30 22 8:1 /m ${H}/hung/x rw - ext4 x rw\n`);
  b.put(`${H}/.pm2/dump.pm2`, JSON.stringify([{ name: 'other', pm_cwd: `${H}/site2`, env: { X: 'y'.repeat(2000) } }]));
  b.link('/home/ubuntu/a-link', `${H}/old`);
  const { items, trash } = home(b);
  assert.deepEqual(trash, []);
  const names = items.map((i) => i.name);
  for (const n of WILD) assert.ok(names.includes(n), n);
  for (const n of ['sid-be', 'snap', '.ssh', 'a-link']) assert.ok(!names.includes(n), n);
  const why = Object.fromEntries(items.filter((i) => !i.can).map((i) => [i.name, i.why]));
  const SET = 'The settings of the server name it, so something may need it.';
  assert.deepEqual(why, {
    engine: SET, tool: '/etc/systemd/system/tool.service names it.', swapfile: SET, web: '/etc/nginx/sites-available/site names it.', 'my job': SET, run: 'A program that runs names it.',
    site2: 'A program of PM2 names it.', 'old-site': '/etc/nginx/sites-available/site names it.',
    stands: 'node uses it right now.', linked: '/usr/local/bin/linked is a link that leads to it.', old: 'A link from elsewhere leads to it.', hung: 'Another disk or folder is hung in there.',
  });
  const film = at(items, 'film.mp4');
  assert.deepEqual([film.can, film.why, film.folder, film.sizeBytes, Math.round((Date.now() - Date.parse(film.changedAt)) / 86_400_000)], [true, null, false, 300 * KB, 9]);
  assert.ok(at(items, 'old').folder && at(items, 'old').sizeBytes >= MB);
  assert.equal(new Set(items.map((i) => i.key)).size, items.length);
  assert.ok(items.every((i) => /^[0-9a-f]{24}$/.test(i.key)));

  // who uses it can't be looked at: then nothing may go
  b.tool('sudo', '[[ $1 == -n ]] && shift\nif [[ "$*" == *find*-lname* ]]; then exit 124; fi\nexec "$@"');
  assert.ok(home(b).items.every((i) => !i.can && /could not be looked at/.test(i.why)));
});

test('into the trash, back again, and gone for good only when it is emptied', async () => {
  const b = server(), began = Date.now();
  const before = b.all();
  const { items } = home(b);
  const went = [];
  for (const n of ['old', ...WILD]) {
    const job = await b.job('trash', at(items, n).key);      // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, job.freedBytes], ['done', null], `${n}: ${job.say}`);
    went.push(job);
    assert.ok(!b.there(`${b.home}/${n}`));
  }
  const now = home(b);
  assert.deepEqual(now.trash.map((t) => t.name).sort(), ['old', ...WILD].sort());
  assert.ok(now.items.every((i) => i.name !== 'old') && now.trash.every((t) => Date.parse(t.at) > began - 2000 && Date.parse(t.at) < Date.now() + 2000));
  assert.ok(at(now.trash, 'old').sizeBytes >= MB);
  for (const job of went) assert.ok(!/old|touch|lines|home/.test(fs.readFileSync(b.file(job.id), 'utf8').replaceAll('the home folder', '')), 'no name in the log');

  // the same order again: it isn't there any more
  const twice = await b.job('trash', at(items, 'old').key);
  assert.deepEqual([twice.end, twice.code], ['failed', 'GONE']);
  // something of that name is there again: nothing is written over
  b.put(`${b.home}/old/new`, 'new');
  const no = await b.job('untrash', at(now.trash, 'old').key);
  assert.deepEqual([no.end, no.code], ['failed', 'REFUSED']);
  assert.equal(b.sh('cat "$R/home/ubuntu/old/new"'), 'new');
  b.sh('rm -r "$R/home/ubuntu/old"');
  for (const t of now.trash) assert.equal((await b.job('untrash', t.key)).end, 'done', t.name);      // eslint-disable-line no-await-in-loop
  assert.deepEqual(b.all().filter((l) => !l.endsWith('.care-trash')), before);

  const film = at(home(b).items, 'film.mp4');
  await b.job('trash', film.key);
  const empty = await b.job('empty-trash');
  assert.deepEqual([empty.end, empty.freedBytes >= 300 * KB, /^30\d KB got free\.$/.test(empty.say)], ['done', true, true], empty.say);
  assert.deepEqual(b.all(), before.filter((l) => !l.endsWith('film.mp4')));
  assert.equal((await b.job('empty-trash')).say, 'The trash is empty already.');
});

test('what somebody used after the page has shown it stays: in the home folder, and what is in the trash already', async () => {
  const b = server();
  if (process.platform === 'win32') b.put('/bin/find', '#!/usr/bin/env bash\nexec /usr/bin/find "${@//%A@/%T@}"\n', { mode: 0o755 });      // there a look changes the time of reading
  const day = (n) => new Date(Date.now() - n * 86_400_000), since = () => Math.floor(Date.now() / 1000);
  for (const f of ['old/one', 'old-site/server.js']) fs.utimesSync(b.at(`${b.home}/${f}`), day(50), day(50));
  const { items } = home(b), { key } = at(items, 'old'), on = since();
  fs.utimesSync(b.at(`${b.home}/old/one`), new Date(), new Date());
  const no = await b.job('trash', `${key}:look:${on}`);
  assert.deepEqual([no.end, no.code, no.used, no.lines[0].ids], ['failed', 'REFUSED', true, [key]]);
  assert.match(no.say, /^It was used after this page has shown it/);
  await new Promise((r) => { setTimeout(r, 1100); });
  assert.equal((await b.job('trash', `${key}:look:${since()}`)).end, 'done');
  assert.equal((await b.job('trash', `${at(home(b).items, 'old-site').key}:look:${since()}:unknown`)).end, 'done');
  const then = since(), lying = at(home(b).trash, 'old');
  const [path] = b.sh('cd "$R/home/ubuntu/.care-trash" && ls -d *-old').trim().split('\n');
  fs.utimesSync(b.at(`${b.home}/.care-trash/${path}/one`), new Date(), new Date());
  const some = await b.job('empty-trash', `all:any:${then}`);
  assert.deepEqual([some.end, some.code, home(b).trash.map((t) => t.key), some.lines[0].ids], ['failed', 'NOT_ALL', [lying.key], []], JSON.stringify(some.lines));
  assert.ok(some.lines.some((l) => l.say === 'One thing stays: It was used after this page has shown it, so it stays. Look at it again, then you can press again.'));
  await new Promise((r) => { setTimeout(r, 1100); });
  assert.equal((await b.job('empty-trash', `all:any:${since()}`)).end, 'done');
  for (const word of ['all:any', 'all:any:1', 'all:no:1767340800', 'x:any:1767340800', 'all:any:1767340800:known']) assert.equal(b.start('empty-trash', word).code, 64, word);
});

test('a key that fits nothing any more, and a trash that is not ours', async () => {
  const b = server();
  const { items } = home(b);
  b.sh('cd "$R/home/ubuntu"; cp film.mp4 other; rm film.mp4; mv other film.mp4');      // the same name, another file
  const before = b.all();
  for (const key of [at(items, 'film.mp4').key, '0'.repeat(24)]) {
    const job = await b.job('trash', key);      // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, job.code], ['failed', 'GONE']);
  }
  assert.equal((await b.job('untrash', '0'.repeat(24))).code, 'GONE');
  for (const args of [['trash'], ['trash', '../old'], ['trash', 'old'], ['untrash', '-rf'], ['empty-trash', 'all'], ['trash', at(items, 'old').key, at(items, '-rf').key]]) assert.equal(b.start(...args).code, 64, args.join(' '));
  assert.deepEqual(b.all(), before);

  b.sh('mkdir "$R/else"; echo keep >"$R/else/keep"');
  b.link('/home/ubuntu/.care-trash', `${b.R}/else`);
  const linked = b.all();
  assert.deepEqual(home(b).trash, []);
  for (const args of [['trash', at(items, 'old').key], ['empty-trash']]) assert.equal((await b.job(...args)).code, 'REFUSED', args[0]);      // eslint-disable-line no-await-in-loop
  assert.deepEqual(b.all(), linked);
});

test('what the site cannot see: closed folders, and deleted files that are still open', () => {
  const b = server();
  const hidden = () => JSON.parse(b.care(['hidden']).out).hidden;
  b.put('/var/lib/docker/overlay2/x', 5 * MB);
  b.put('/root/notes', KB);
  b.put('/var/log/gone (deleted)', 3 * MB); b.put('/var/log/more (deleted)', 2 * MB);
  b.process(50, ['/usr/sbin/rsyslogd', '-n'], { open: ['/var/log/gone (deleted)', '/var/log/gone (deleted)', '/var/log/syslog'] });
  b.process(51, ['/usr/sbin/rsyslogd', '-n'], { open: ['/var/log/gone (deleted)'] });
  b.process(52, ['python3', '/srv/x.py'], { open: ['/var/log/more (deleted)'] });
  b.tool('docker', "printf '2.5GB (40%%)\\n0B\\n750MB\\n1.25kB (100%%)\\n'");
  const { folders, held, docker } = hidden();
  assert.deepEqual(folders.map((f) => [f.path, f.sizeBytes >= 5 * MB]), [['/var/lib/docker', true]]);
  assert.deepEqual(held.sort((x, y) => y.sizeBytes - x.sizeBytes), [{ program: 'rsyslogd', sizeBytes: 3 * MB }, { program: 'python3', sizeBytes: 2 * MB }]);
  assert.deepEqual(docker, { sizeBytes: folders[0].sizeBytes, unusedBytes: 3_250_001_250 });
  b.put('/no-sudo');
  assert.equal(hidden(), null);
});
