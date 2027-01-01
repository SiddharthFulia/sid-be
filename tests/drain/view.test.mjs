// What the owner sees of the work at hand: GET /admin/care/work and its stream.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { startSmall } from './small.mjs';

let S;
before(async () => { S = await startSmall({ port: 4170, broker: false }); await S.start(); });
after(() => S?.close());

/** Reads the stream of the owner: `frames` grows, close() ends it. */
async function listen() {
  const stop = new AbortController(), frames = [], owner = await S.owner();
  const res = await fetch(`${S.base}/admin/care/work/live`, { headers: owner.headers, signal: stop.signal });
  const all = { res, frames, at: [], text: '', close: () => stop.abort() };
  (async () => {
    const words = new TextDecoder(); let rest = '';
    for await (const part of res.body) {
      const piece = words.decode(part, { stream: true }); all.text += piece; rest += piece;
      const parts = rest.split('\n\n'); rest = parts.pop();
      for (const p of parts) if (p.startsWith('data: ')) { frames.push(JSON.parse(p.slice(6))); all.at.push(Date.now()); }
    }
  })().catch(() => {});
  return all;
}
const WORDS = ['finishes', 'goes-back', 'goes-on', 'begins-again', 'ends'];

test('only the owner may look', async () => {
  for (const url of ['/admin/care/work', '/admin/care/work/live']) assert.equal((await S.call('GET', url)).http, 401);
});

test('nothing at work: an empty list, and the question itself does not count', async () => {
  const w = await S.until('quiet', async () => { const now = await S.work(); return now.items.length === 0 && now; });
  assert.deepEqual(w, { items: [], waiting: [], requests: { open: 0, slowest: [] }, streams: 0, ending: null });
});

test('work in the API shows from its beginning to its end, with the pattern of an address and never an ID', async () => {
  S.hold('ffmpeg');
  const id = await S.join();
  const w = await S.until('joining', async () => { const now = await S.work(); return now.items.length && now; });
  assert.equal(w.items.length, 1);
  const [item] = w.items;
  assert.match(item.id, /^[a-z0-9]{12}$/);
  assert.deepEqual([item.kind, item.where, item.normal, item.force], ['combine', 'api', 'finishes', 'begins-again']);
  assert.ok(Math.abs(Date.parse(item.startedAt) - Date.now()) < 10_000);
  assert.ok(!JSON.stringify(w).includes(String(id)), 'the ID of the film stays out of it');
  S.free('ffmpeg');
  await S.until('over', async () => (await S.work()).items.length === 0);
});

test('a request that takes long is work, with its route; short ones and files are not', async () => {
  S.hold('ffmpeg');
  const form = new FormData(); form.append('video', new Blob([Buffer.alloc(3000)], { type: 'video/mp4' }), 'secret-name.mp4');
  form.append('operations', JSON.stringify([{ type: 'trim', start: 0, end: 2 }]));
  const asked = S.call('POST', '/edit/process', form);
  const w = await S.until('cutting', async () => { const now = await S.work(); return now.items.some((i) => i.kind === 'cut') && now; });
  assert.equal(w.requests.open, 1);
  assert.equal(w.requests.slowest[0].route, 'POST /api/edit/process');
  assert.ok(w.requests.slowest[0].ms >= 1000);
  assert.ok(!JSON.stringify(w).includes('secret-name'));
  assert.equal(w.items.find((i) => i.kind === 'cut').force, 'ends');
  S.free('ffmpeg');
  await asked;
  await S.until('over', async () => (await S.work()).requests.open === 0);
});

test('the tables tell about the consumer, the editor, learning and the PC; old rows of a PC that went off do not count', async () => {
  const now = new Date().toISOString(), long = new Date(Date.now() - 20 * 3600_000).toISOString();
  const image = S.db.prepare("INSERT INTO enhanced_images (imageId, status, type, engine, prompt, createdAt, startedAt) VALUES (?, ?, 'fast', 'atelier', 'a secret prompt', ?, ?)");
  image.run('img_1', 'processing', now, now); image.run('img_2', 'processing', long, long); image.run('img_3', 'queued', now, null);
  S.db.prepare("INSERT INTO editor_jobs (lane, kind, refId, status, attempt, owner, leaseUntil, createdAt) VALUES ('render', 'render', 'r1', 'running', 1, 'x', ?, ?)").run(Date.now() + 60_000, Date.now());
  S.db.prepare("INSERT INTO editor_jobs (lane, kind, refId, status, attempt, owner, leaseUntil, createdAt) VALUES ('media', 'process', 'm1', 'queued', 0, NULL, 0, ?)").run(Date.now());
  const w = await S.work();
  assert.deepEqual(w.items.map((i) => [i.kind, i.where, i.normal, i.force]).sort(), [['export', 'editor', 'finishes', 'goes-back'], ['image', 'pc', 'goes-on', 'goes-on']]);
  assert.deepEqual(w.waiting, [{ queue: 'Editor', count: 1 }, { queue: 'Pictures', count: 1 }]);
  assert.ok(!JSON.stringify(w).includes('secret'));
  for (const i of w.items) assert.ok(WORDS.includes(i.normal) && WORDS.includes(i.force) && i.label);
  S.db.exec('DELETE FROM enhanced_images; DELETE FROM editor_jobs');
});

test('programs of visitors: how many run and wait, and nothing of whose they are', async () => {
  process.env.JUDGE_DATA_DIR = path.join(S.home, 'data', 'judge');
  const store = await import('../../services/judge/store.js');
  const add = () => { const id = store.newId(); store.add({ id, owner: 'k:secret', ip: 'secret', lang: 'js', version: 'x', kind: 'run', slug: null, same: id, guess: 60_000, queuedAt: Date.now() }, { code: 'secret' }); return id; };
  const [a, b] = [add(), add()];
  store.claim(a, 'j'); store.begin(a, 'j');
  const w = await S.work(), [item] = w.items.filter((i) => i.kind === 'program');
  assert.deepEqual([item.where, item.normal, item.force, item.label], ['judge', 'finishes', 'goes-back', 'A program of a visitor']);
  assert.deepEqual(w.waiting, [{ queue: 'Programs of visitors', count: 1 }]);
  assert.ok(!JSON.stringify(w).includes('secret') && !JSON.stringify(w).includes(a));
  // A restart by force cuts it off. It stands in the judge's file and comes again, so nobody has to keep a list of it.
  await S.affected({ job: 'cut-off', names: ['sid-be-judge'] });
  const lines = S.log('cut-off').map(({ step, of, id, state, items }) => (step === 'affected' ? [step, items.map((i) => i.id)] : [step, of, id, state]));
  assert.deepEqual(lines, [['affected', [item.id]], ['item', 'sid-be-judge', item.id, 'kept']]);
  assert.equal(S.care('affected-sid-be-judge.json'), null);
  store.end(a, 'j', {}); store.endWaiting(b, 'failed', 'LEFT');
  store.closeTables();
});

test('the stream: whole at first, then only what changed, at most one a second, and quiet while nothing happens', async () => {
  const a = await listen(), b = await listen();
  assert.match(a.res.headers.get('content-type'), /^text\/event-stream/);
  assert.equal(a.res.headers.get('content-encoding'), null);
  assert.equal(a.res.headers.get('x-accel-buffering'), 'no');
  assert.match(a.res.headers.get('cache-control'), /no-store/);
  await S.until('the first frames', () => a.frames.length && b.frames.length);
  assert.equal(a.frames[0].whole, true);
  assert.deepEqual(a.frames[0].items, []);
  await new Promise((r) => { setTimeout(r, 2200); });
  assert.equal(a.frames.length, 1, `nothing happened, and still: ${JSON.stringify(a.frames.slice(1))}`);

  S.hold('ffmpeg');
  await S.join();
  await S.until('it begins', () => a.frames.some((f) => f.items?.some((i) => i.kind === 'combine')));
  S.free('ffmpeg');
  const began = a.frames.find((f) => f.items?.some((i) => i.kind === 'combine'));
  assert.equal(began.whole, undefined);
  await S.until('it ends, for both', () => [a, b].every((page) => page.frames.some((f) => f.gone?.includes(began.items[0].id))));
  for (let i = 2; i < a.at.length; i += 1) assert.ok(a.at[i] - a.at[i - 1] > 700, 'not more than one a second');
  // Both see the same, and nobody counts as a page that listens for news.
  assert.deepEqual(b.frames.at(-1), a.frames.at(-1));
  assert.equal((await S.work()).streams, 0);
  a.close(); b.close();
});

test('pages that listen for news are counted', async () => {
  const stop = new AbortController();
  await fetch(`${S.base}/events/job/abc`, { signal: stop.signal });
  assert.equal((await S.work()).streams, 1);
  stop.abort();
  await S.until('gone', async () => (await S.work()).streams === 0);
});
