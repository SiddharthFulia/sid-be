// A restart in order and one by force (scripts/care.sh with services/care/restart.js). No signal goes
// out in here: on a made-up server the script tells a stand-in, which says it to fake-pm2.mjs.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JOB_MS, box, sleep } from './box.mjs';

const servers = [];
after(() => { for (const s of servers) { s.close(); s.closeAllConnections(); } });
const PARTS = ['sid-be', 'sid-be-consumer', 'sid-be-editor'];
async function site({ takesPart = true, left = 0, git = false } = {}) {
  const b = box();
  b.pm2();
  const more = git ? b.git() : {};
  servers.push(await b.api());
  for (const p of b.programs()) b.process(p.pid, ['node', p.name]);
  const care = `${b.app}/data/care`;
  const says = (name, more = {}) => b.put(`${care}/process-${name}.json`, JSON.stringify({ pid: b.programs().find((p) => p.name === name).pid, since: 'x', ending: false, ...more }));
  if (takesPart) { b.put('/takes-part'); for (const n of PARTS) says(n); }
  b.put('/left', String(left));
  const kills = () => b.calls().filter((c) => c.startsWith('kill '));
  const has = (name) => fs.existsSync(b.at(`${care}/${name}`));
  const until = async (what, fn) => { for (const end = Date.now() + JOB_MS; Date.now() < end;) { const v = fn(); if (v) return v; await sleep(100); } throw new Error(`never: ${what}\n${b.calls().join('\n')}`); };      // eslint-disable-line no-await-in-loop
  const step = (id, name) => until(name, () => b.lines(id).find((l) => l.step === name));
  const end = (id) => until('the end', () => b.lines(id).find((l) => l.end));
  return { b, care, says, kills, has, until, step, end, ...more };
}
const pid = (b, name) => b.programs().find((p) => p.name === name).pid;

test('in order: it waits until what is at work has ended, and follows it after the start', async () => {
  const { b, care, says, kills, has, step, end, until } = await site({ left: 2 });
  const was = PARTS.map((n) => pid(b, n));
  const { job } = b.start('restart', 'all');
  await step(job, 'wait');
  await until('three signals', () => kills().length === 3);
  assert.deepEqual(kills().sort(), was.map((p) => `kill -USR2 ${p}`).sort());      // and none for face-service
  const order = JSON.parse(fs.readFileSync(b.at(`${care}/restart.json`), 'utf8'));
  assert.deepEqual([order.job, order.mode], [job, 'normal']);
  assert.ok(Date.parse(order.until) - Date.parse(order.at) <= 121_000 && Date.parse(order.until) > Date.now());
  await sleep(1500);
  assert.ok(!b.calls().some((c) => c.startsWith('pm2 restart')), 'two things are still at work');

  b.put('/listens', 'sid-be');
  b.put(`${care}/affected-sid-be.json`, JSON.stringify({ job, mode: 'normal', items: [] }));
  for (const n of PARTS) says(n, { ending: true, left: 0 });
  await step(job, 'after');
  assert.ok(!has('restart.json'));
  assert.deepEqual(b.calls().filter((c) => c.startsWith('pm2 restart')), ['sid-be-consumer', 'sid-be-editor', 'face-service', 'sid-be'].map((n) => `pm2 restart ${n}`));
  assert.equal(b.lines(job)[0].mode, 'normal');
  // The lock is free again, so others may work while it only listens.
  await until('the lock', () => !has(`at-work.${job}`));
  assert.equal((await b.job('restart', 'face-service')).end, 'done');
  assert.ok(!b.lines(job).some((l) => l.end));
  fs.appendFileSync(b.file(job), '{"step":"item","of":"sid-be","id":"a","state":"done"}\n{"step":"settled","of":"sid-be","left":1}\n');
  fs.rmSync(b.at(`${care}/affected-sid-be.json`));
  assert.equal((await end(job)).say, 'Everything runs again. One thing that was at work is not over yet.');
});

test('by force, with one that was stopped on purpose: nobody waits for it, and the end names it', async () => {
  const { b, care, has, until } = await site();
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, status: 'stopped', pid: 0 } : p))));
  const { job } = b.start('restart', 'all', 'force');
  // Its list, as the API wrote it until now. Only the editor itself would take it away.
  b.put(`${care}/affected-sid-be-editor.json`, JSON.stringify({ job, mode: 'force', items: [] }));
  b.put(`${care}/written.${job}`);
  await until('the end of the job', () => b.lines(job).some((l) => l.step === 'after' || l.end));
  await sleep(3000);
  const last = b.lines(job).at(-1);
  assert.deepEqual([last.end, last.say], ['done', 'Everything runs again. Still stopped, as before: sid-be-editor.']);
  assert.ok(!has('affected-sid-be-editor.json'));
  assert.equal(b.programs().find((p) => p.name === 'sid-be-editor').status, 'stopped');
});

test('a version that does not know the signal never gets it, nor does a number that is not its own', async () => {
  for (const takesPart of [false, true]) {
    const { b, kills, says } = await site({ takesPart });      // eslint-disable-line no-await-in-loop
    if (takesPart) for (const n of PARTS) says(n, { pid: 9999 });
    const job = await b.job('restart', 'all');                 // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, kills()], ['done', []]);
    assert.ok(!job.lines.some((l) => l.step === 'wait'));
  }
});

test('in a deploy minutes pass: the number of then may belong to somebody else, so PM2 is asked anew', async () => {
  const { b, care, says, kills, until, end, push, head } = await site({ git: true });
  const api = pid(b, 'sid-be'), was = pid(b, 'sid-be-editor'), other = pid(b, 'sid-be-consumer'), next = push({ 'npm.txt': 'hang' });
  const { job } = b.start('deploy');
  await until('npm', () => b.there('/hangs'));
  // Meanwhile both started again. One said so in its file, the other is an older version, and its file is from before.
  const list = b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, pid: 7001 } : p.name === 'sid-be-consumer' ? { ...p, pid: 7002 } : p));
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(list));
  b.process(7001, ['node', 'sid-be-editor']); b.process(7002, ['node', 'sid-be-consumer']);
  says('sid-be-editor');
  assert.equal(JSON.parse(fs.readFileSync(b.at(`${care}/process-sid-be-consumer.json`), 'utf8')).pid, other);
  b.put('/go-on');
  assert.equal((await end(job)).end, 'done');
  assert.equal(head(), next);
  assert.deepEqual(kills().sort(), [`kill -USR2 ${api}`, 'kill -USR2 7001'].sort());
  assert.ok(!kills().some((k) => k.endsWith(` ${was}`) || k.endsWith(` ${other}`) || k.endsWith(' 7002')));
});

test('by force: they stand still first, then they and all they have started end, and nobody else', async () => {
  const { b, kills } = await site();
  const [api, consumer, editor, face] = b.programs().map((p) => p.pid);
  const stat = (n, mother, name = 'node') => b.put(`/proc/${n}/stat`, `${n} (${name}) S ${mother} 1 1 0 -1 0 0 0`);
  for (const p of [api, consumer, editor, face]) stat(p, 7);
  stat(7, 1); stat(2001, api, 'ffmpeg (x) S 1'); stat(2002, 2001); stat(3000, 1); stat(3001, 7);
  fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-editor' ? { ...p, status: 'errored', pid: 0 } : p))));
  const job = await b.job('restart', 'all', 'force');
  assert.deepEqual([job.end, job.say, job.lines[0].mode, job.lines[0].say, job.lines[0].ids], ['done', 'Everything runs again.', 'force', 'The server is restarted by force.', ['all']]);
  const sets = kills().map((c) => [c.split(' ')[1], c.split(' ').slice(2).map(Number).sort((x, y) => x - y)]);
  const main = [api, consumer, face].sort((x, y) => x - y);
  assert.deepEqual(sets, [['-STOP', main], ['-KILL', main], ['-KILL', [...main, 2001, 2002]]]);
  assert.deepEqual(b.calls().filter((c) => c.startsWith('pm2 restart')), ['pm2 restart sid-be-editor']);      // PM2 had given that one up
  assert.ok(b.programs().every((p) => p.status === 'online' && ![api, consumer, face].includes(p.pid)));
  assert.equal(b.start('restart', 'all', 'hard').code, 64);
  assert.equal(b.start('restart', 'force').code, 64);
});

test('whoever forces it while it waits is not made to wait, and one that says nothing is not waited for', async () => {
  const { b, care, kills, step, end, has } = await site({ left: 1 });
  const { job } = b.start('restart', 'sid-be');
  await step(job, 'wait');
  b.put(`${care}/force.${job}`);
  assert.equal((await end(job)).end, 'done');
  assert.deepEqual(kills().map((c) => c.split(' ')[1]), ['-USR2', '-STOP', '-KILL', '-KILL']);
  assert.ok(!has(`force.${job}`) && !has('restart.json'));

  b.put('/left', 'silent');
  const at = Date.now(), quiet = await b.job('restart', 'sid-be-editor');
  assert.equal(quiet.end, 'done');
  assert.ok(Date.now() - at < 60_000);
});

test('one that PM2 lets wait after many falls: nobody waits that long', async () => {
  const { b, kills } = await site();
  for (const how of ['force', null]) {
    const before = b.calls().length;
    fs.writeFileSync(b.at('/pm2.json'), JSON.stringify(b.programs().map((p) => (p.name === 'sid-be-consumer' ? { ...p, status: 'waiting restart', wait: 999 } : p))));
    const job = await b.job('restart', 'sid-be-consumer', ...(how ? [how] : []));      // eslint-disable-line no-await-in-loop
    assert.deepEqual([job.end, kills()], ['done', []]);                            // its number is from before the fall
    assert.deepEqual(b.calls().slice(before).filter((c) => /^pm2 (stop|restart)/.test(c)), ['pm2 stop sid-be-consumer', 'pm2 restart sid-be-consumer']);
  }
});
