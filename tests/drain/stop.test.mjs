// The API ends in order: what can end does, what can't is taken up again by the next one.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { job, sleep, startSmall } from './small.mjs';

let S;
before(async () => { S = await startSmall({ port: 4171, broker: false, env: { CARE_WAIT_MS: '4000' } }); await S.start(); });
beforeEach(async () => { S.free('ffmpeg'); if (S.children['sid-be'].exitCode !== null) await S.start(); });
after(() => S?.close());

const film = () => S.db.prepare("SELECT * FROM combined_videos ORDER BY id DESC LIMIT 1").get();
const lines = () => S.db.prepare('SELECT kind, ref, attempt FROM open_work').all();
const states = (name, id) => S.log(name).filter((l) => l.step === 'item' && (!id || l.id === id)).map((l) => l.state);

test('with nothing at work it is gone at once', async () => {
  const { code, ms } = await S.stop();
  assert.equal(code, 0);
  assert.ok(ms < 2500, `${ms} ms`);
  await S.start();
});

test('a film that ends in time is finished, short questions are answered until then, and new long work waits for the next process', async () => {
  S.hold('ffmpeg');
  const videos = await S.twoVideos();
  await S.join(videos);
  await S.until('joining', () => S.programs() > 0);
  const first = film(), ending = S.stop();
  await sleep(300);
  assert.equal((await S.call('GET', '/health')).http, 200);
  const form = new FormData(); form.append('file', new Blob([Buffer.alloc(900)], { type: 'video/mp4' }), 'c.mp4');
  const no = await S.call('POST', '/combine/upload', form);
  assert.deepEqual([no.http, no.code, no.retryAfter], [503, 'RESTARTING', '60']);
  await S.join(videos);
  const second = film();
  assert.notEqual(second.id, first.id);
  assert.deepEqual(lines().map((l) => [l.ref, l.attempt]), [[String(first.id), 1], [String(second.id), 0]]);
  S.free('ffmpeg');
  const { code, ms } = await ending;
  assert.equal(code, 0);
  assert.ok(ms < 4000, `${ms} ms`);
  const one = (id) => S.db.prepare('SELECT * FROM combined_videos WHERE id = ?').get(id);
  assert.equal(one(first.id).status, 'completed');
  assert.equal(one(second.id).status, 'queued');
  await S.start();
  await S.until('the one that waited', () => one(second.id).status === 'completed');
  await S.until('no lines', () => lines().length === 0);
});

test('a film that does not end is cut off without a word about failing, and made once more', async () => {
  S.hold('ffmpeg');
  await S.join();
  await S.until('joining', () => S.programs() > 0);
  const { id } = film(), { code, ms } = await S.stop();
  assert.equal(code, 0);
  // It says that it is at half after all that time, so nobody waits the four seconds to the end.
  assert.ok(ms < 3900, `${ms} ms`);
  await S.until('ffmpeg ended with it', () => S.programs() === 0, 3000);
  assert.equal(film().status, 'processing');
  assert.equal(film().error, null);
  S.free('ffmpeg');
  await S.start();
  await S.until('made', () => film().status === 'completed');
  assert.equal(film().id, id);
  assert.equal(fs.readFileSync(film().outputPath, 'utf8'), 'first half, second half');
  assert.deepEqual(fs.readdirSync(path.dirname(film().outputPath)).filter((f) => f.includes('.part')), []);
});

test('whoever waits for an answer that does not come in time is told so, and streams end', async () => {
  S.hold('ffmpeg');
  const form = new FormData(); form.append('video', new Blob([Buffer.alloc(3000)], { type: 'video/mp4' }), 'a.mp4');
  form.append('operations', JSON.stringify([{ type: 'trim', start: 0, end: 2 }]));
  const asked = S.call('POST', '/edit/process', form);
  const stream = await fetch(`${S.base}/admin/care/work/live`, await S.owner());
  const read = stream.text();
  await S.until('cutting', () => S.programs() > 0);
  await sleep(1100);
  const { code } = await S.stop();
  assert.equal(code, 0);
  const answer = await asked;
  assert.deepEqual([answer.http, answer.code, answer.retryAfter], [503, 'RESTARTED', '15']);
  assert.match(answer.message, /once more/);
  assert.match(await read, /"whole":true/);
  S.free('ffmpeg');
  await S.start();
});

test('a connection that somebody uses again and again does not hold the end', async () => {
  let on = true, count = 0;
  const askers = Array.from({ length: 8 }, async () => { while (on) { try { await (await fetch(`${S.base}/health`)).text(); count += 1; } catch { await sleep(50); } await sleep(20); } });
  await sleep(500);
  const { code, ms } = await S.stop();
  on = false;
  await Promise.all(askers);
  assert.equal(code, 0);
  assert.ok(count > 20);
  assert.ok(ms < 3000, `${ms} ms`);
  await S.start();
});

test('a restart with notice: the log says what is at work and how it ends, the process waits for the script, and the next one says when all is over', async () => {
  const name = `normal-${job()}`;
  S.hold('ffmpeg');
  await S.join();
  await S.until('joining', () => S.programs() > 0);
  const { items: [item] } = await S.work();
  assert.equal(S.care('process-sid-be.json').ending, false);
  S.drain(name, 20_000);
  const during = await S.until('it ends', () => { const f = S.care('process-sid-be.json'); return f?.ending && f; });
  assert.equal(during.left, 1);
  assert.equal(during.pid, S.children['sid-be'].pid);
  assert.deepEqual(S.log(name)[0].items, [item]);
  assert.deepEqual(states(name), ['finishing']);
  assert.ok((await S.work()).ending.until);
  S.free('ffmpeg');
  await S.until('nothing left', () => S.care('process-sid-be.json').left === 0);
  assert.deepEqual(states(name, item.id), ['finishing', 'finished']);
  await sleep(700);
  assert.equal(S.children['sid-be'].exitCode, null, 'it does not end by itself');
  const { code, ms } = await S.stop();
  assert.equal(code, 0);
  assert.ok(ms < 2500, `${ms} ms`);
  await S.start();
  await S.until('settled', () => S.log(name).at(-1)?.step === 'settled');
  assert.deepEqual([S.log(name).at(-1).of, S.log(name).at(-1).left], ['sid-be', 0]);
  assert.equal(S.care('process-sid-be.json').ending, false);
  assert.equal(S.care('affected-sid-be.json'), null);
});

test('a restart with notice and too little time: kept, picked up, done', async () => {
  const name = `short-${job()}`;
  S.hold('ffmpeg');
  await S.join();
  await S.until('joining', () => S.programs() > 0);
  const { items: [item] } = await S.work();
  S.drain(name, 1000);
  await S.until('it ends', () => S.care('process-sid-be.json')?.ending);
  await sleep(1000);
  await S.stop();
  assert.deepEqual(states(name, item.id), ['finishing', 'kept']);
  await S.start();
  await S.until('picked up', () => states(name, item.id).at(-1) === 'picked-up');
  S.free('ffmpeg');
  await S.until('settled', () => S.log(name).at(-1)?.step === 'settled');
  assert.deepEqual(states(name, item.id), ['finishing', 'kept', 'picked-up', 'done']);
});

test('by force in the middle of a restart with notice: the list says before what is cut, and the rest comes again', async () => {
  const name = `force-${job()}`;
  S.hold('ffmpeg');
  await S.join();
  const form = new FormData(); form.append('video', new Blob([Buffer.alloc(3000)], { type: 'video/mp4' }), 'a.mp4');
  form.append('operations', JSON.stringify([{ type: 'trim', start: 0, end: 2 }]));
  const asked = S.call('POST', '/edit/process', form).catch(() => null);
  const items = await S.until('both', async () => { const w = await S.work(); return w.items.length === 2 && w.items; });
  const [cut, combine] = ['cut', 'combine'].map((kind) => items.find((i) => i.kind === kind));
  S.drain(name, 60_000);
  await S.until('it ends', () => S.care('process-sid-be.json')?.ending);
  const shown = await S.affected({ job: name, mode: 'force', names: ['sid-be'] });
  assert.deepEqual(shown.map((i) => i.force).sort(), ['begins-again', 'ends']);
  await S.kill();
  await asked;
  await S.start();
  await S.until('picked up', () => states(name, combine.id).at(-1) === 'picked-up');
  S.free('ffmpeg');
  await S.until('settled', () => S.log(name).at(-1)?.step === 'settled');
  assert.equal(states(name, cut.id).at(-1), 'cut');
  assert.deepEqual(states(name, combine.id).slice(-3), ['kept', 'picked-up', 'done']);
  assert.equal(S.log(name).at(-1).left, 0);
});

test('nobody comes after the notice: it goes on as if nothing had been, and does what it had put off', async () => {
  await S.stop();
  await S.start('sid-be', { CARE_FORGOTTEN_MS: '500' });
  const name = `forgotten-${job()}`, videos = await S.twoVideos();
  S.drain(name, 1500);
  await S.until('it ends', () => S.care('process-sid-be.json')?.ending);
  await S.join(videos);
  await sleep(300);
  assert.equal(film().status, 'queued');
  await S.until('made', () => film().status === 'completed');
  assert.equal(S.care('process-sid-be.json').ending, false);
  assert.equal(S.log(name).at(-1).step, 'settled');
});

test('a signal without an order, or with a strange one, changes nothing', async () => {
  for (const order of [null, { job: '../x', mode: 'normal', until: new Date(Date.now() + 5000).toISOString() }, { job: 'a', mode: 'normal', until: 'soon' }, { job: 'a', mode: 'normal', until: new Date(Date.now() + 86_400_000).toISOString() }, { job: 'a', mode: 'force', until: new Date(Date.now() + 5000).toISOString() }]) {
    S.writeCare('restart.json', order);
    S.signal('sid-be', 'SIGUSR2');
    await sleep(150);
    assert.equal(S.care('process-sid-be.json').ending, false);
  }
});
