// What scripts/care.sh cleans and, more important, what it leaves alone.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { ITEMS } from '../../services/care/items.js';
import { KB, MB, box, sleep } from './box.mjs';
import { furnish, sqlite } from './furnished.mjs';

const ids = ITEMS.map((i) => i.id);
function films(b, rows = []) {
  fs.rmSync(b.at(`${b.app}/data/sid.db`), { force: true });
  const db = new Database(b.at(`${b.app}/data/sid.db`));
  db.exec('CREATE TABLE combined_videos (id TEXT, status TEXT, createdAt TEXT)');
  for (const [status, at] of rows) db.prepare('INSERT INTO combined_videos VALUES (?, ?, ?)').run('x', status, at);
  db.close();
}
const said = (job, step) => job.lines.filter((l) => l.step === step).at(-1);

test('the list of the page and the list of the script are the same', () => {
  const script = fs.readFileSync(new URL('../../scripts/care.sh', import.meta.url), 'utf8');
  assert.deepEqual(/readonly IDS=\((.*?)\)/.exec(script)[1].split(' '), ids);
  const b = box();
  assert.deepEqual(b.state().items.map((i) => i.id), ids);
});

test('all of it is cleaned, and nothing but that is gone', async () => {
  const b = furnish();
  films(b, [['processing', '2020-01-01T00:00:00.000Z'], ['done', new Date().toISOString()]]);
  b.put('/var/log/held.1', 90 * KB);
  b.process(42, ['/usr/sbin/somed'], { open: ['/var/log/held.1'] });
  b.put(`${b.app}/data/combine-uploads/open.mp4`, MB, { days: 2 });
  b.process(43, ['node', 'x.js'], { open: ['/home/ubuntu/sid-be/data/combine-uploads/open.mp4'] });
  b.sh('touch "$R/var/log/a b\n-rf.gz" "$R/var/log/-rf.1"; printf x >"$R/var/log/a b\n-rf.gz"; printf x >"$R/var/log/-rf.1"; mkdir "$R/var/log/folder.1"; printf x >"$R/var/log/folder.1/inside"');
  b.link('/var/log/link.gz', `${b.app}/data/sid.db`);
  const before = b.all();
  const all = b.state().items;
  // the last five take long to look at: `state` leaves them to `advice`
  assert.deepEqual(all.filter((i) => !i.can).map((i) => i.id), ['journal', ...ids.slice(9)]);
  const job = await b.job('clean', ...ids.filter((i) => i !== 'journal'));
  assert.deepEqual([job.end, job.code], ['done', null], JSON.stringify(job.lines));
  const after = new Set(b.all());
  const gone = before.filter((l) => !after.has(l)).map((l) => l.replace(/^\S+ \S+ /, ''));
  const folders = ['home/ubuntu/.cache/pip', 'home/ubuntu/.npm/_cacache', 'home/ubuntu/.nvm/.cache', 'home/ubuntu/.ollama', 'usr/share/ollama', 'usr/local/lib/ollama'];
  const files = ['etc/group', 'etc/passwd', 'etc/systemd/system/ollama.service', 'home/ubuntu/.pm2/logs/face-service-out.log', 'home/ubuntu/.pm2/logs/long-gone-out.log', 'home/ubuntu/.pm2/logs/sid-be-error.log', 'home/ubuntu/.pm2/logs/sid-be-out.log',
    'home/ubuntu/sid-be/data/combine-uploads/old one.mp4', 'usr/local/bin/ollama', 'var/cache/apt/archives/one_1.0_arm64.deb', 'var/lib/snapd/snaps/core20_2318.snap', 'var/lib/snapd/snaps/lxd_28373.snap',
    'var/log/-rf.1', 'var/log/a b\n-rf.gz', 'var/log/nginx/access log.3.gz', 'var/log/syslog.1', 'var/log/syslog.2.gz'];
  assert.deepEqual(gone.filter((p) => !folders.some((f) => p === f || p.startsWith(`${f}/`))).sort(), files.sort());
  for (const f of folders) assert.equal(b.there(`/${f}`), false, f);
  assert.deepEqual([...after].filter((l) => !before.includes(l)).map((l) => l.replace(/^\S+ \S+ /, '')).sort(), ['etc/group', 'etc/passwd', 'home/ubuntu/.pm2/logs/face-service-out.log', 'home/ubuntu/.pm2/logs/long-gone-out.log', 'home/ubuntu/.pm2/logs/sid-be-error.log', 'home/ubuntu/.pm2/logs/sid-be-out.log']);

  // the log: one line for each, no name and no path of a file, and the sum
  assert.deepEqual(job.lines.map((l) => l.step).filter((s, i, a) => s && a.indexOf(s) === i), ['start', ...ids.filter((i) => !['journal', 'apt-cache', 'site-logs'].includes(i)), 'apt-cache', 'site-logs']);
  assert.ok(!/mp4|\/home|\/var|sid\.db/.test(fs.readFileSync(b.file(job.id), 'utf8')));
  assert.equal(job.freedBytes, job.lines.reduce((n, l) => n + (l.bytes || 0), 0));
  assert.ok(job.freedBytes > 15 * MB);
  const calls = b.calls();
  assert.ok(calls.includes('snap remove lxd --revision=28373') && !calls.some((c) => c.startsWith('snap remove old-tool')));
  assert.ok(!calls.some((c) => /^userdel.*-r|flush.*env/.test(c)));
  const stop = calls.findIndex((c) => c === 'systemctl stop ollama.service');
  assert.ok(stop > 0 && calls.slice(stop).some((c) => /rm -rf .*usr.share.ollama/.test(c)) && !calls.slice(0, stop).some((c) => /rm -rf .*usr.share.ollama/.test(c)));
  assert.ok(!fs.existsSync(b.at(`${b.app}/data/care/at-work.${job.id}`)));

  // once more: there is nothing left, and that is a good end
  const again = await b.job('clean', 'npm-cache');
  assert.deepEqual([again.end, again.freedBytes, again.say, said(again, 'npm-cache').ok], ['done', 0, 'There was nothing to clean.', true]);
});

test('the journal is made small, not deleted', async () => {
  const b = furnish();
  b.sh('truncate -s 201M "$R/var/log/journal/abc/system.journal"; dd if=/dev/zero of="$R/var/log/journal/abc/system.journal" bs=1M count=201 2>/dev/null');
  const { can, bytes } = b.item('journal');
  assert.ok(can && bytes >= MB && bytes < 2 * MB, `${bytes}`);
  const job = await b.job('clean', 'journal');
  assert.equal(job.end, 'done');
  assert.equal(fs.statSync(b.at('/var/log/journal/abc/system.journal')).size, 200_000);
  assert.deepEqual(b.calls().filter((c) => c.startsWith('journalctl')), ['journalctl --rotate', 'journalctl --vacuum-size=200M']);
});

test('links that lead elsewhere and folders that are hung in are not followed', async () => {
  const b = furnish();
  films(b);
  b.sh('cd "$R"; mkdir -p else/pip else/share; echo keep >else/pip/a; echo keep >else/share/a; rm -rf home/ubuntu/.cache/pip usr/share/ollama; ln -s "$R/else/pip" home/ubuntu/.cache/pip; ln -s "$R/else/share" usr/share/ollama; mv home/ubuntu/.npm else/npm; ln -s "$R/else/npm" home/ubuntu/.npm; mv home/ubuntu/sid-be/data/combine-uploads else/up; ln -s "$R/else/up" home/ubuntu/sid-be/data/combine-uploads');
  const before = b.all();
  const job = await b.job('clean', 'pip-cache', 'npm-cache', 'join-uploads', 'ollama');
  assert.deepEqual([job.end, job.code], ['failed', 'NOT_DONE'], JSON.stringify(job.lines));
  for (const id of ['pip-cache', 'join-uploads', 'ollama']) assert.match(said(job, id).say, /link to another place/);
  const after = new Set(b.all());
  assert.deepEqual(before.filter((l) => !after.has(l)).map((l) => l.slice(2)), []);

  const c = furnish();
  c.put('/proc/self/mountinfo', `22 1 8:1 / / rw - ext4 x rw\n30 22 8:1 /m ${c.R}/usr/share/ollama/.ollama/models rw - ext4 x rw\n31 22 8:1 /n ${c.home}/.cache/pip/http\\040x rw - ext4 x rw\n`);
  const items = c.state().items;
  for (const id of ['pip-cache', 'ollama']) { const i = items.find((x) => x.id === id); assert.match(i.why, /hung in/); assert.equal(i.can, false); }
  assert.equal(items.find((x) => x.id === 'npm-cache').can, true);
});

test('what is at work right now is left alone', async () => {
  const b = furnish();
  films(b, [['queued', new Date().toISOString()]]);
  b.process(60, ['/usr/bin/python3', '-m', 'pip', 'install', 'x']);
  b.process(61, ['npm install --omit=dev']);
  b.process(62, ['/usr/lib/apt/apt.systemd.daily', 'install']);
  b.put('/proc/net/tcp', `  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 0100007F:2CAA 0100007F:C350 01 00000000:00000000 00:00000000 00000000   998        0 555 1 0 100 0 0 10 0
   1: 0100007F:C350 0100007F:2CAA 01 00000000:00000000 00:00000000 00000000  1000        0 777 1 0 100 0 0 10 0
`);
  b.process(63, ['node', '/srv/other.js'], { open: ['socket:[777]'] });
  const items = Object.fromEntries(b.state().items.map((i) => [i.id, i]));
  assert.match(items['pip-cache'].why, /^pip is at work/);
  assert.match(items['npm-cache'].why, /^npm is at work/);
  assert.match(items['apt-cache'].why, /at work/);
  assert.match(items['join-uploads'].why, /being joined/);
  assert.match(items.ollama.why, /^node is connected/);
  const before = b.all();
  const job = await b.job('clean', 'pip-cache', 'npm-cache', 'apt-cache', 'join-uploads', 'ollama');
  assert.deepEqual([job.end, job.code, job.freedBytes], ['failed', 'NOT_DONE', 0]);
  assert.deepEqual(b.all(), before);
  assert.ok(!b.calls().some((c) => c.startsWith('systemctl stop')));

  // npm that has been running for months as `npm start`, and this very cleaning, are no reason
  b.gone(61); b.process(61, ['npm start']); b.process(64, ['bash', '/home/ubuntu/sid-be/data/care/run.sh', 'work', 'x', 'clean', 'npm-cache']);
  b.gone(60);
  const now = Object.fromEntries(b.state().items.map((i) => [i.id, i]));
  assert.ok(now['npm-cache'].can && now['pip-cache'].can);
});

test('somebody begins to use Ollama while its service stops: nothing goes, and it runs again', async () => {
  const b = furnish();
  b.tool('systemctl', `case "$1 \${2-}" in "stop ollama.service") rm -rf "${b.R}/proc/500"; mkdir -p "${b.R}/proc/70/fd"; printf 'python3\\0x.py\\0' >"${b.R}/proc/70/cmdline"; ln -s "${b.R}/usr/share/ollama/.ollama/models/blobs/sha256-1" "${b.R}/proc/70/fd/3" ;; esac`);
  const job = await b.job('clean', 'ollama');
  assert.equal(job.code, 'NOT_DONE');
  assert.match(said(job, 'ollama').say, /^python3 uses its files right now\. Nothing was deleted\.$/);
  assert.ok(b.there('/usr/share/ollama/.ollama/models/blobs/sha256-1') && b.there('/etc/systemd/system/ollama.service'));
  assert.deepEqual(b.calls().filter((c) => /^systemctl (enable|start)/.test(c)), ['systemctl enable ollama.service', 'systemctl start ollama.service']);
});

test('without administrator rights it says so and touches none of it', async () => {
  const b = furnish({ sudo: false });
  films(b);
  const all = b.state();
  assert.equal(all.root, false);
  for (const id of ['apt-cache', 'old-logs', 'ollama', 'old-snaps']) assert.match(all.items.find((i) => i.id === id).why, /administrator rights/, id);
  const before = b.all();
  const job = await b.job('clean', 'apt-cache', 'old-logs', 'ollama', 'old-snaps', 'join-uploads');
  assert.equal(job.code, 'NOT_ALL');
  const after = new Set(b.all());
  assert.deepEqual(before.filter((l) => !after.has(l)).map((l) => l.split('/').at(-1)), ['old one.mp4']);
});

test('an order that is not on the list does nothing', () => {
  const b = furnish();
  sqlite(b);
  const before = b.all();
  for (const args of [[], ['clean'], ['clean', '/'], ['clean', '../..'], ['clean', 'pip-cache', '--force'], ['clean', '-rf'], ['clean', '$(touch x)'], ['clean', 'home'], ['work'], ['rm', 'pip-cache'], ['do_clean']]) {
    const { code, refused, job } = b.start(...args);
    assert.deepEqual([code, job, typeof refused], [64, undefined, 'string'], args.join(' '));
  }
  assert.equal(b.care(['work', '../x', 'clean', 'pip-cache']).code, 64);
  assert.equal(b.care(['nonsense']).code, 64);
  assert.match(b.care(['help']).out, /clean <id>/);
  assert.deepEqual(b.all(), before);
});

test('outside of a made-up server it only works in /home/<user>', () => {
  const b = box();
  fs.rmSync(b.at('/.care-test'));
  const { code, err } = b.care(['state']);
  assert.equal(code, 64);
  assert.match(err, /has to lie in \/home/);
});

test('when the look at who uses it is cut off, it stays', async () => {
  const b = furnish();
  films(b);
  // the look at links in /proc ends before it has said anything, or in the middle: one that is ended, and a sudo that refuses
  b.put('/var/log/held.1', 90 * KB);
  b.put(`${b.app}/data/combine-uploads/open.mp4`, MB, { days: 2 });
  b.process(42, ['/usr/sbin/somed'], { open: ['/var/log/held.1', '/home/ubuntu/sid-be/data/combine-uploads/open.mp4'] });
  const before = b.all();
  for (const how of ['exit 1', '"$@" | head -c 40; exit 124', '"$@" | head -c 40; exit 0']) {
    b.tool('sudo', `[[ $1 == -n ]] && shift\nif [[ "$*" == *find*-lname* ]]; then ${how}; fi\nexec "$@"`);
    const items = Object.fromEntries(b.state().items.map((i) => [i.id, i]));
    for (const id of ['old-logs', 'join-uploads', 'ollama']) assert.deepEqual([items[id].can, /could not be looked at/.test(items[id].why)], [false, true], `${id}, ${how}: ${items[id].why}`);
    const job = await b.job('clean', 'old-logs', 'join-uploads', 'ollama');      // eslint-disable-line no-await-in-loop
    assert.equal(job.code, 'NOT_DONE');
    assert.deepEqual(b.all(), before);
  }
  // the second look, at the numbers of the files that are open, is refused
  b.tool('sudo', `[[ $1 == -n ]] && shift\nif [[ $1 == stat ]]; then exit 1; fi\nexec "$@"`);
  const second = Object.fromEntries(b.state().items.map((i) => [i.id, i]));
  for (const id of ['old-logs', 'join-uploads']) assert.match(second[id].why, /could not be looked at/);
  assert.equal((await b.job('clean', 'old-logs', 'join-uploads')).code, 'NOT_DONE');
  assert.deepEqual(b.all(), before);
  // and when it is cut off only after the service was stopped, it runs again
  b.tool('sudo', `[[ $1 == -n ]] && shift\nif [[ "$*" == *find*-lname* && ! -e "${b.R}/proc/500" ]]; then exit 124; fi\nexec "$@"`);
  const job = await b.job('clean', 'ollama');
  assert.match(said(job, 'ollama').say, /could not be looked at.* Nothing was deleted\.$/);
  assert.deepEqual(b.all(), before);
  assert.ok(b.calls().includes('systemctl start ollama.service'));
});

test('a disk so full that nothing can be written until the first thing is gone', async () => {
  const b = furnish();
  const care = `${b.app}/data/care`;
  b.put(`${care}/lock`); b.put(`${care}/room`, MB);
  // no real disk to fill here: the file of the job is a folder until rm has taken the cache
  b.tool('rm', `/usr/bin/rm "$@"; rc=$?
if [[ "$*" == *room* ]]; then echo room >>"${b.R}/order"; fi
if [[ "$*" == *cache/pip* ]]; then rmdir "${b.R}/home/ubuntu/sid-be/data/care/"*.jsonl; fi; exit $rc`);
  b.tool('touch', `/usr/bin/touch "$@"; echo touch >>"${b.R}/order"`);
  b.tool('cp', 'for i in {1..400}; do [[ -e "' + b.R + '/begun" ]] && break; sleep 0.05; done; exec /usr/bin/cp "$@"');
  const child = b.spawn(['start', 'clean', 'pip-cache', 'apt-cache']);
  let out = ''; child.stdout.on('data', (d) => { out += d; });
  const ended = new Promise((r) => { child.on('exit', r); });
  let file;
  for (let i = 0; i < 200 && !file; i++) { await sleep(50); file = fs.readdirSync(b.at(care)).find((n) => n.endsWith('.jsonl')); }      // eslint-disable-line no-await-in-loop
  fs.rmSync(b.at(`${care}/${file}`)); fs.mkdirSync(b.at(`${care}/${file}`));
  b.put('/begun');
  await ended;
  const id = JSON.parse(out).job;
  assert.equal(`${id}.jsonl`, file);
  for (let i = 0; i < 300 && !(fs.statSync(b.file(id), { throwIfNoEntry: false })?.isFile() && b.lines(id).at(-1)?.end); i++) await sleep(100);      // eslint-disable-line no-await-in-loop
  assert.deepEqual(b.lines(id).map((l) => [l.step ?? l.end, l.ok]), [['start', undefined], ['pip-cache', undefined], ['pip-cache', true], ['apt-cache', undefined], ['apt-cache', true], ['done', undefined]]);
  for (let i = 0; i < 200 && fs.statSync(b.at(`${care}/room`), { throwIfNoEntry: false })?.size !== MB; i++) await sleep(100);      // eslint-disable-line no-await-in-loop
  assert.deepEqual([fs.readFileSync(b.at('/order'), 'utf8').split('\n')[0], fs.statSync(b.at(`${care}/room`)).size], ['room', MB]);      // given away first, and set aside again
});

test('the log of PM2 always has room of its own, and the logs are emptied last', async () => {
  const b = furnish(), log = `${b.home}/.pm2/pm2.log`;
  b.tool('fallocate', '');
  b.put(log, 'x'.repeat(700));
  const short = () => b.calls().filter((c) => /^(pm2 flush|fallocate|truncate)/.test(c)).map((c) => c.replace(b.R, ''));
  b.tool('truncate', `exec ${b.sh('command -v truncate').trim()} "$@"`);
  const job = await b.job('clean', 'site-logs', 'pip-cache');
  assert.equal(job.end, 'done');
  assert.deepEqual(job.lines.filter((l) => l.say === 'It is being cleaned.').map((l) => l.step), ['pip-cache', 'site-logs']);
  const calls = short(), last = calls.at(-1);
  assert.match(last, /^fallocate -n -o 0 -l 1048576 -- \/home\/ubuntu\/\.pm2\/pm2\.log$/);
  assert.ok(calls.some((c) => /^fallocate -n -o 0 .*\/sid-be-out\.log$/.test(c)) && !calls.some((c) => /^fallocate.*long-gone/.test(c)));
  assert.ok(calls.includes('fallocate -n -o 700 -l 1048576 -- /home/ubuntu/.pm2/pm2.log'));       // behind what is written
  const flush = calls.indexOf('pm2 flush');
  assert.ok(flush > 0 && /^fallocate/.test(calls[flush + 1]));
  assert.ok(!calls.some((c) => /^truncate.*pm2\.log/.test(c)));           // that would give the room away again

  // With little room left the logs of the programs go all the same, and PM2's own stays.
  const out = `${b.home}/.pm2/logs/sid-be-out.log`;
  b.put(out, MB); b.put(log, 'x'.repeat(900));
  const real = b.sh('command -v stat').trim(), before = short().length;
  b.tool('stat', `[[ $1 == -f ]] && { echo "300 4096"; exit; }\nexec ${real} "$@"`);
  const full = await b.job('clean', 'site-logs');
  assert.equal(full.end, 'done', JSON.stringify(full.lines));
  assert.ok(full.lines.some((l) => l.say === 'The log of PM2 itself stays as it is until there is more room on the disk.'));
  assert.deepEqual([fs.statSync(b.at(out)).size, fs.statSync(b.at(log)).size, short().slice(before).includes('pm2 flush')], [0, 900, false]);
  // A log that could not be written is closed for PM2. It is opened again when there is room, and only then.
  const opened = () => b.calls().filter((c) => c === 'pm2 reloadLogs').length;
  assert.equal(opened(), 0);
  b.put('/looks', '');
  b.tool('stat', `[[ $1 == -f ]] && { echo x >>"${b.R}/looks"; if (( $(wc -l <"${b.R}/looks") == 1 )); then echo "300 4096"; else echo "300000 4096"; fi; exit; }\nexec ${real} "$@"`);
  await b.job('clean', 'pip-cache');
  assert.equal(opened(), 1);
});
