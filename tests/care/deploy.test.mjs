// Restarting and deploying with scripts/care.sh, with a real git and a made-up PM2, npm and API. What
// the versions do wrong is in their own files: behaviour.txt (fake-pm2.mjs) and npm.txt (box.mjs).
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { box, sleep } from './box.mjs';

const servers = [];
after(() => { for (const s of servers) { s.close(); s.closeAllConnections(); } });
const CARDS = 'services/care/restart.js';      // with it a version has programs that say who they are
async function site({ cards = false } = {}) {
  const b = box();
  if (cards) b.put(`${b.app}/${CARDS}`, 'x');
  b.pm2();
  const g = b.git();
  servers.push(await b.api());
  return { b, ...g };
}
const pids = (b) => Object.fromEntries(b.programs().map((p) => [p.name, p.pid]));
const steps = (job) => job.lines.map((l) => l.step).filter((s, i, a) => s && a[i - 1] !== s);
const packages = (b) => fs.readdirSync(b.at(`${b.app}/node_modules`)).sort();
const left = (b) => fs.readdirSync(b.at(`${b.app}/data/care`)).filter((n) => !n.endsWith('.jsonl')).sort();
const CLEAN = ['lock', 'room', 'run.sh'];
const does = (b, word) => b.calls().filter((c) => c.startsWith(`pm2 ${word}`));

test('restart: one, all of them, one that was stopped on purpose and one that does not come up', async () => {
  const { b } = await site();
  const was = pids(b);
  const one = await b.job('restart', 'face-service');
  assert.deepEqual([one.end, one.code, one.say, one.freedBytes], ['done', null, 'face-service runs again.', null]);
  assert.notEqual(pids(b)['face-service'], was['face-service']);
  assert.equal(pids(b)['sid-be'], was['sid-be']);
  // PM2 writes the surroundings of whoever calls it into the programs for ever
  const names = fs.readFileSync(b.at('/pm2-env'), 'utf8').split(/\s+/).filter((n) => n && !/^(_|PWD|SHLVL|SYSTEMROOT|WINDIR|TEMP|TMP|MSYS.*|OLDPWD|.*ORIGINAL.*|TERM|EXEPATH|PLINK.*)$/.test(n));
  assert.deepEqual(names, ['HOME', 'LOGNAME', 'PATH', 'USER']);

  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, status: 'stopped', pid: 0 } : p))));
  const all = await b.job('restart', 'all');
  assert.deepEqual([all.end, all.say], ['done', 'Everything runs again. Still stopped, as before: sid-be-editor.']);
  assert.deepEqual(does(b, 'restart').slice(1), ['pm2 restart sid-be-consumer', 'pm2 restart face-service', 'pm2 restart sid-be']);      // the API last
  assert.match(all.lines.find((l) => l.step === 'sid-be-editor').say, /on purpose/);
  assert.match(all.lines.filter((l) => l.step === 'sid-be').at(-1).say, /^It answers again, after \d+ seconds?\.$/);

  b.put('/stuck', 'sid-be-consumer');
  const before = b.calls().length, bad = await b.job('restart', 'sid-be-consumer');
  assert.deepEqual([bad.end, bad.code, bad.say], ['failed', 'NOT_UP', 'Not everything came up again: sid-be-consumer.']);
  assert.ok(b.calls().slice(before).filter((c) => c === 'pm2 jlist').length <= 5, 'PM2 has given it up, so nobody waits');
  assert.equal(b.start('restart', 'somebody-else').code, 64);
  assert.equal(b.start('restart').code, 64);
  assert.equal(b.start('restart', 'all', 'sid-be').code, 64);
});

test('restart: the API that does not answer, and the old one that still does', async () => {
  const { b } = await site();
  for (const [how, code] of [['dead', 'DOWN'], ['old', 'NOT_UP']]) {
    b.put(`${b.app}/behaviour.txt`, how);
    const job = await b.job('restart', 'sid-be');      // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, job.code], ['failed', code], how);
  }
});

test('deploy: a new version comes, and then there is nothing new', async () => {
  const { b, push, head } = await site();
  const was = pids(b), id = push({ 'server.js': 'new' }, 'A "better" one');
  assert.deepEqual(JSON.parse(b.care(['newest']).out).newest, { id, title: 'A "better" one', at: JSON.parse(b.care(['newest']).out).newest.at, behind: 1 });
  assert.notEqual(head(), id);
  const job = await b.job('deploy');
  assert.deepEqual([job.end, job.code, job.say], ['done', null, 'The newest version runs: A "better" one'], JSON.stringify(job.lines));
  assert.deepEqual(steps(job), ['start', 'version', 'keep', 'files', 'packages', 'copy', 'programs', 'sid-be', 'sid-be-consumer', 'sid-be-editor']);
  assert.equal(job.lines.find((l) => l.step === 'copy').say, 'Copy of the database: good: 3 MB, written in 1 s, checked in 1 s, 4 copies');
  assert.deepEqual(job.lines[0].ids, []);
  assert.equal(head(), id);
  assert.deepEqual([packages(b), left(b)], [['one', 'two'], CLEAN]);
  assert.equal(pids(b)['face-service'], was['face-service']);
  assert.ok(['sid-be', 'sid-be-consumer', 'sid-be-editor'].every((n) => pids(b)[n] !== was[n]));
  assert.equal(does(b, 'save').length, 1);
  const { version } = b.state();
  assert.deepEqual([version.id, version.title], [id, 'A "better" one']);
  assert.equal(JSON.parse(b.care(['newest']).out).newest.behind, 0);

  const now = pids(b);
  const nothing = await b.job('deploy');
  assert.deepEqual([nothing.end, nothing.code, nothing.say], ['done', 'NOTHING_NEW', 'The newest version runs already.']);
  assert.deepEqual(pids(b), now);
  const again = await b.job('deploy', 'again');
  assert.deepEqual([again.end, again.code], ['done', null]);
  assert.notEqual(pids(b)['sid-be'], now['sid-be']);
});

test('deploy: what goes wrong before anything was changed', async () => {
  const { b, push, head } = await site();
  push({ 'server.js': 'new' });
  const was = pids(b), id = head();
  b.put('/no-net');
  const net = await b.job('deploy');
  assert.deepEqual([net.end, net.code], ['failed', 'NOT_FETCHED']);
  assert.equal(JSON.parse(b.care(['newest']).out).newest, null);
  b.sh('rm "$R/no-net"');
  b.put(`${b.app}/.git/index.lock`);
  assert.equal((await b.job('deploy')).code, 'NOT_READY');
  b.sh('rm "$R/home/ubuntu/sid-be/.git/index.lock"');
  b.tool('stat', `[[ $1 == -f ]] && { echo "100 4096"; exit; }\nexec /usr/bin/stat "$@"`);
  const room = await b.job('deploy');
  assert.equal(room.code, 'NO_ROOM');
  assert.match(room.say, /^There is too little room: 400 KB are free, and 300 MB are needed\./);
  b.sh('rm "$R/bin/stat"');
  // PM2 could not write its number on a full disk, or an old one stands there: it is found all the same.
  const sees = () => JSON.parse(b.care(['state', 'quick']).out).processes?.length;
  for (const number of ['', '99999', '104']) { b.put(`${b.home}/.pm2/pm2.pid`, number); assert.equal(sees(), 4, number); }
  b.process(7, ['PM2 v5.4.3: God Daemon (/home/somebody/.pm2)']);
  assert.equal((await b.job('deploy')).code, 'NOT_READY');
  assert.deepEqual([head(), pids(b), packages(b), left(b), does(b, 'startOrRestart')], [id, was, ['one'], CLEAN, []]);
});

test('deploy: the packages fail, and the version before never stopped', async () => {
  const { b, push, head } = await site();
  const was = pids(b), id = head();
  push({ 'npm.txt': 'fail' });
  const job = await b.job('deploy');
  assert.deepEqual([job.end, job.code], ['failed', 'WENT_BACK']);
  assert.equal(job.say, 'The packages could not be installed (ENOTFOUND). The version before runs on, it was never stopped.');
  assert.deepEqual([head(), pids(b), packages(b), left(b)], [id, was, ['one'], CLEAN]);
  assert.ok(!/secret|home/.test(fs.readFileSync(b.file(job.id), 'utf8')));

  // ended in the middle: the same
  push({ 'npm.txt': 'hang' });
  const { job: hangs } = b.start('deploy');
  while (!fs.existsSync(b.at('/hangs'))) await sleep(200);      // eslint-disable-line no-await-in-loop
  assert.equal(b.state().busy.id, hangs);
  assert.equal(b.start('clean', 'pip-cache').busy, hangs);
  // only the process of this very job: its id stands in what it was started with, and nowhere else
  b.sh('for p in /proc/[0-9]*; do [[ ${p##*/} != $$ ]] || continue; mapfile -d "" -t w <"$p/cmdline" || continue; if [[ ${w[2]-} == work && ${w[3]-} == "$ID" ]]; then kill -TERM "${p##*/}"; fi; done 2>/dev/null; true', { ID: hangs });
  for (let i = 0; i < 200 && !b.lines(hangs).at(-1).end; i++) await sleep(200);      // eslint-disable-line no-await-in-loop
  const last = b.lines(hangs).at(-1);
  assert.deepEqual([last.end, last.code], ['failed', 'WENT_BACK'], JSON.stringify(b.lines(hangs)));
  assert.match(last.say, /^Somebody ended this/);
  await sleep(800);
  b.put('/go-on');                                          // an npm that was not ended would write now
  await sleep(800);
  assert.deepEqual([head(), pids(b), packages(b), left(b)], [id, was, ['one'], CLEAN]);
});

test('deploy: PM2 starts the API by itself while npm works, and then npm fails', async () => {
  const { b, push, head } = await site();
  const id = head();
  push({ 'npm.txt': 'hang fail later' });
  const { job } = b.start('deploy');
  while (!fs.existsSync(b.at('/hangs'))) await sleep(200);      // eslint-disable-line no-await-in-loop
  const list = b.programs().map((p) => (p.name === 'sid-be' ? { ...p, pid: 5000, restarts: p.restarts + 1, status: 'errored' } : p));
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(list));
  b.put('/fails'); b.put('/go-on');
  for (let i = 0; i < 300 && !b.lines(job).at(-1).end; i++) await sleep(200);      // eslint-disable-line no-await-in-loop
  const last = b.lines(job).at(-1);
  assert.deepEqual([last.end, last.code], ['failed', 'WENT_BACK'], JSON.stringify(b.lines(job)));
  assert.match(last.say, /runs again/);
  assert.deepEqual([head(), b.programs()[0].status, b.programs()[0].revision, packages(b)], [id, 'online', id, ['one']]);
});

test('deploy: what was stopped on purpose stays stopped, and old leftovers are not believed', async () => {
  const { b, push, head, git } = await site();
  const older = head();
  const good = push({ 'server.js': 'good' });
  git('home/ubuntu/sid-be', `git fetch -q origin && git reset -q --hard ${good}`);
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, status: 'stopped', pid: 0, revision: good } : { ...p, revision: good }))));
  b.put(`${b.app}/data/care/deploying`, `${older}\n`);
  b.put(`${b.app}/data/care/before/old/index.js`, 'old');
  b.put('/busy');                                                              // one answer that doesn't come proves nothing
  push({ 'behaviour.txt': 'dead' });
  const job = await b.job('deploy');
  assert.equal(job.code, 'WENT_BACK', JSON.stringify(job.lines));
  assert.deepEqual([head(), packages(b), left(b)], [good, ['one'], CLEAN]);
  assert.equal(b.programs().find((p) => p.name === 'sid-be-editor').status, 'stopped');
  assert.equal(job.lines.filter((l) => l.step === 'sid-be-editor').length, 2);
});

for (const how of ['dead', 'crash', 'dies', 'no-db', 'old', 'consumer', 'falls']) {
  test(`deploy: the new version is not good (${how}), and the one before runs again`, async () => {
    const { b, push, head } = await site();
    const id = head(), was = pids(b);
    push({ 'behaviour.txt': how, 'ecosystem.config.cjs': 'module.exports = { apps: [{ name: "sid-be" }, { name: "sid-be-consumer" }, { name: "sid-be-editor" }, { name: "sid-be-more" }] };\n' });
    const job = await b.job('deploy');
    assert.deepEqual([job.end, job.code], ['failed', 'WENT_BACK'], JSON.stringify(job.lines));
    assert.match(job.say, /The version before runs again\. The database stays as it is\.$/);
    assert.deepEqual([head(), packages(b), left(b)], [id, ['one'], CLEAN]);
    const now = b.programs();
    assert.deepEqual(now.map((p) => [p.name, p.status]), ['sid-be', 'sid-be-consumer', 'sid-be-editor', 'face-service'].map((n) => [n, 'online']));
    assert.equal(now.find((p) => p.name === 'sid-be').revision, id);
    assert.equal(pids(b)['face-service'], was['face-service']);
    assert.equal(does(b, 'save').length, 0);
  });
}

test('a program that could not be loaded is dead, although PM2 calls it online', async () => {
  const { b, push, head } = await site({ cards: true });
  const id = head();
  assert.equal((await b.job('restart', 'all')).say, 'Everything runs again.');
  b.put(`${b.app}/behaviour.txt`, 'unloaded');
  const alone = await b.job('restart', 'sid-be-consumer');
  assert.deepEqual([alone.end, alone.code, alone.say], ['failed', 'NOT_UP', 'Not everything came up again: sid-be-consumer.']);
  assert.ok(b.programs().every((p) => p.status === 'online'));
  fs.rmSync(b.at(`${b.app}/behaviour.txt`));

  push({ 'behaviour.txt': 'unloaded' });
  const job = await b.job('deploy');
  assert.deepEqual([job.end, job.code], ['failed', 'WENT_BACK'], JSON.stringify(job.lines));
  assert.match(job.say, /^sid-be-consumer does not stay up with the new version\. The version before runs again\./);
  assert.equal(head(), id);
});

test('back to a version whose programs do not say who they are, and forward to one in which they do', async () => {
  const { b, push, head } = await site();
  const id = head();
  push({ [CARDS]: 'x', 'behaviour.txt': 'unloaded' });
  const back = await b.job('deploy');
  assert.match(back.say, /^sid-be-consumer does not stay up with the new version\. The version before runs again\./, JSON.stringify(back.lines));
  assert.equal(head(), id);
  const next = push({ 'behaviour.txt': 'well' });
  const job = await b.job('deploy');
  assert.deepEqual([job.end, job.code, head()], ['done', null, next], JSON.stringify(job.lines));
});

test('a program its owner has stopped is no failed deploy, also where programs say who they are', async () => {
  const { b, push, head } = await site({ cards: true });
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, status: 'stopped', pid: 0 } : p))));
  const next = push({ 'a.txt': 'new' });
  const job = await b.job('deploy');
  assert.deepEqual([job.end, head()], ['done', next], JSON.stringify(job.lines));
  assert.equal(b.programs().find((p) => p.name === 'sid-be-editor').status, 'stopped');
});

test('a program that is new with a version has to run as well, and is restarted like the others', async () => {
  const { b, push, head } = await site({ cards: true });
  const id = head(), names = () => b.programs().map((p) => p.name);
  const none = await b.job('restart', 'sid-be-judge');
  assert.deepEqual([none.end, none.say], ['failed', 'PM2 knows no sid-be-judge on this server.']);

  b.put('/stuck', 'sid-be-judge');
  push({ 'ecosystem.config.cjs': 'module.exports = { apps: [{ name: "sid-be" }, { name: "sid-be-consumer" }, { name: "sid-be-editor" }, { name: "sid-be-judge" }] };\n' });
  const back = await b.job('deploy');
  assert.match(back.say, /^sid-be-judge does not stay up with the new version\. The version before runs again\./, JSON.stringify(back.lines));
  assert.deepEqual([back.code, head(), names().includes('sid-be-judge')], ['WENT_BACK', id, false]);

  fs.rmSync(b.at('/stuck'));
  const next = push({ 'a.txt': 'new' });
  const job = await b.job('deploy');
  assert.deepEqual([job.end, head(), names().includes('sid-be-judge')], ['done', next, true], JSON.stringify(job.lines));
  assert.equal(job.lines.filter((l) => l.step === 'sid-be-judge').at(-1).say, 'It runs.');
  const runs = () => new Promise((r) => { b.spawn(['runs'], { stdio: 'ignore' }).on('exit', r); });
  assert.equal(await runs(), 0);

  for (const how of [[], ['force']]) assert.equal((await b.job('restart', 'sid-be-judge', ...how)).say, 'sid-be-judge runs again.');      // eslint-disable-line no-await-in-loop
  const before = does(b, 'restart').length;
  assert.equal((await b.job('restart', 'all')).say, 'Everything runs again.');
  assert.deepEqual(does(b, 'restart').slice(before), ['sid-be-consumer', 'sid-be-editor', 'sid-be-judge', 'face-service', 'sid-be'].map((n) => `pm2 restart ${n}`));
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-judge' ? { ...p, status: 'errored', pid: 0 } : p))));
  assert.equal(await runs(), 1);
});

test('deploy: neither the new one nor the one before answers', async () => {
  const { b, push, head, git } = await site();
  git('home/ubuntu/sid-be', 'echo dead >behaviour.txt && git add -A && git commit -qm "Bad already" && git push -q origin HEAD:main && git fetch -q origin');
  git('author', 'git pull -q origin main');
  const id = head();
  push({ 'server.js': 'new' });
  const job = await b.job('deploy');
  assert.deepEqual([job.end, job.code], ['failed', 'DOWN']);
  assert.match(job.say, /Over SSH, this shows why: pm2 logs sid-be --lines 50$/);
  assert.equal(head(), id);
});

test('deploy: one that died in the middle does not spoil the way back of the next one', async () => {
  const { b, push, head, git } = await site();
  const good = head();
  const half = push({ 'server.js': 'half' });
  git('home/ubuntu/sid-be', `git fetch -q origin && git reset -q --hard ${half}`);
  b.put(`${b.app}/data/care/deploying`, `${good}\n`);
  b.sh('cd "$R/home/ubuntu/sid-be" && cp -a node_modules data/care/before && rm -rf node_modules/one');
  push({ 'behaviour.txt': 'dead' });
  const job = await b.job('deploy');
  assert.equal(job.code, 'WENT_BACK');
  assert.ok(job.lines.some((l) => l.step === 'look'));
  assert.deepEqual([head(), packages(b), left(b)], [good, ['one'], CLEAN]);
});

test('one that fell and waits for its next start: PM2 reports a fault, and it comes by itself', async () => {
  const { b, push, head } = await site();
  const waits = (name) => fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === name ? { ...p, status: 'waiting restart', wait: 3 } : p))));
  waits('face-service');
  const one = await b.job('restart', 'face-service');
  assert.deepEqual([one.end, one.say], ['done', 'face-service runs again.']);

  const was = pids(b), next = push({ 'npm.txt': 'hang' });
  const { job } = b.start('deploy');
  for (let i = 0; i < 600 && !b.there('/hangs'); i++) await sleep(100);      // eslint-disable-line no-await-in-loop
  waits('sid-be-consumer');                                                   // with half of the packages it fell
  b.put('/go-on');
  let end;
  for (let i = 0; i < 1200 && !end; i++) { await sleep(100); end = b.lines(job).find((l) => l.end); }      // eslint-disable-line no-await-in-loop
  assert.deepEqual([end.end, head()], ['done', next], JSON.stringify(b.lines(job)));
  assert.ok(b.programs().every((p) => p.status === 'online'));
  for (const n of ['sid-be', 'sid-be-consumer', 'sid-be-editor']) assert.notEqual(pids(b)[n], was[n], n);      // also the one PM2 left out
  assert.deepEqual(does(b, 'startOrRestart').map((c) => c.includes('--only')), [false, true]);
});

test('before a restart and a deploy the logs get room, and nobody minds when that fails', async () => {
  const { b, push, head } = await site();
  b.put(`${b.home}/.pm2/pm2.log`, 'x'.repeat(50));
  b.tool('fallocate', 'echo "fallocate: Operation not supported" >&2; exit 1');
  const calls = () => b.calls().filter((c) => /^(fallocate|pm2 (restart|startOrRestart))/.test(c)).map((c) => c.replace(/^(\S+).*/, '$1'));
  assert.equal((await b.job('restart', 'sid-be-editor')).end, 'done');
  assert.deepEqual(calls(), ['fallocate', 'pm2', 'fallocate']);
  const target = push({ 'a.txt': 'new' });
  assert.equal((await b.job('deploy')).end, 'done');
  assert.equal(head(), target);
  assert.deepEqual(calls().slice(3), ['fallocate', 'pm2', 'fallocate']);
  b.put('/bin/fallocate', '#!/usr/bin/env bash\nexit 127\n', { mode: 0o755 });
  const runs = b.spawn(['runs'], { stdio: 'ignore' });                  // not b.care: the made-up API answers out of this process
  assert.equal(await new Promise((r) => { runs.on('exit', r); }), 0);
});

test('on a full disk nothing is restarted: what runs goes on, and the page can still clean', async () => {
  const { b, push, head } = await site();
  const real = b.sh('command -v stat').trim(), was = pids(b), old = head();
  // so many blocks of 4 KB are free
  b.tool('stat', `if [[ $1 == -f && -e "${b.R}/free" ]]; then echo "$(<"${b.R}/free") 4096"; exit; fi\nexec ${real} "$@"`);
  b.put('/free', '221');
  for (const args of [['restart', 'all'], ['restart', 'sid-be']]) {
    const job = await b.job(...args);      // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, job.code, job.say], ['failed', 'NO_ROOM', 'Only 884 KB are free on the disk. Clean first: on a full disk a restart may not come back.']);
  }
  push({ 'a.txt': 'new' });
  assert.equal((await b.job('deploy')).code, 'NO_ROOM');
  // and when the packages have taken the last of it
  b.put('/free', '200000');
  b.tool('npm', `echo 100 >"${b.R}/free"; echo two >node_modules/two`);
  const late = await b.job('deploy');
  assert.deepEqual([late.code, head(), packages(b)], ['WENT_BACK', old, ['one']]);
  assert.deepEqual([pids(b), does(b, 'restart'), does(b, 'startOrRestart')], [was, [], []]);
});
