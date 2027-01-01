// Films that are computed anew: two at a time, and nobody has both places while somebody else waits (services/ffmpeg/turn.js).
import { root } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const { PLACES, inTurn } = await import('../../services/ffmpeg/turn.js'), { combineVideos } = await import('../../services/ffmpeg/combine.js');
const soon = () => new Promise((r) => { setImmediate(r); });
/** A piece of work that lasts until it is told to end. */
const work = (who, begun) => { let end, fail; const over = inTurn(who, () => { begun.push(who); return new Promise((r, no) => { end = r; fail = no; }); }); return { over, end: (v) => end(v), fail: (e) => fail(e) }; };

test('two places. Whoever has the fewest at work is next, then who waits longest', async () => {
  assert.equal(PLACES, 2);
  const begun = [], a = ['ann', 'ann', 'ann', 'ann'].map((who) => work(who, begun)); await soon();
  const b = work('bob', begun), c = work('cid', begun); await soon();
  assert.deepEqual(begun, ['ann', 'ann']);
  a[0].end('ready'); assert.equal(await a[0].over, 'ready'); await soon(); assert.deepEqual(begun, ['ann', 'ann', 'bob'], 'not her third');
  a[1].end(); await soon(); assert.deepEqual(begun.slice(3), ['ann'], 'nobody of hers is at work, and she waits longer than cid');
  b.fail(new Error('broken')); await assert.rejects(b.over, /broken/); await soon(); assert.deepEqual(begun.slice(4), ['cid'], 'a place is free again also when it did not work out');
  c.end(); a[2].end(); await soon(); a[3].end(); await Promise.all([c, a[2], a[3]].map((x) => x.over)); assert.equal(begun.length, 6);
});
const clip = (name, codec) => { const file = path.resolve('data', name), r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=128x96:rate=10:duration=1', '-f', 'lavfi', '-i', 'sine=duration=1', '-c:v', codec, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', file]); assert.equal(r.status, 0, String(r.stderr ?? r.error)); return file; };
test('a film that must be computed waits for a place, one that is only joined does not', async () => {
  const plain = clip('plain.mp4', 'libx264'), other = clip('other.mkv', 'ffv1'), lines = [], held = [work('x', []), work('y', [])]; await soon();      // an mp4 can't hold the second kind
  assert.equal((await combineVideos(1, [plain, plain])).strategy, 'copy');
  let over = false; const computed = combineVideos(2, [other, other], { who: 'z', onLog: (l) => lines.push(l) }).finally(() => { over = true; });
  for (let i = 0; i < 200 && !lines.some((l) => /waits for its turn/.test(l)); i++) await new Promise((r) => { setTimeout(r, 50); });
  assert.ok(lines.some((l) => /waits for its turn/.test(l)), lines.join('\n')); await new Promise((r) => { setTimeout(r, 1000); }); assert.equal(over, false);
  held[0].end(); assert.equal((await computed).strategy, 'reencode'); held[1].end();
});
test('a video that is cut waits for a place as well', async () => {
  const file = clip('cut.mp4', 'libx264'), form = new FormData(), held = [work('x', []), work('y', [])]; await soon();
  form.set('clips', new Blob([fs.readFileSync(file)]), 'cut.mp4');
  let over = false; const cut = fetch(`${root()}/edit/process`, { method: 'POST', body: form }).then((r) => r.json()).finally(() => { over = true; });
  await new Promise((r) => { setTimeout(r, 2500); }); assert.equal(over, false);
  held[0].end(); const r = await cut; assert.equal(r.status, true, r.message); held[1].end();
});
