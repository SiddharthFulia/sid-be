// Films that are computed anew: two at a time, and nobody has both places while somebody else waits (services/ffmpeg/turn.js).
import { root } from './stand.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import cp, { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const { createCombine, deleteCombine, getCombine, making } = await import('../../services/ffmpeg/combineStore.js'), { startCombine } = await import('../../services/ffmpeg/combineJob.js');
const { PLACES, endWhenStuck, inTurn } = await import('../../services/ffmpeg/turn.js'), { combineVideos } = await import('../../services/ffmpeg/combine.js');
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

const until = async (what, is, ms = 20_000) => { for (const end = Date.now() + ms; !is();) { if (Date.now() > end) throw new Error(`never: ${what}`); await new Promise((r) => { setTimeout(r, 40); }); } };
const within = (what, p, ms = 20_000) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`never: ${what}`)), ms); })]).finally(() => clearTimeout(t)); };
const films = () => fs.readdirSync(path.resolve('data', 'combined-videos')), working = (id) => fs.existsSync(path.join(os.tmpdir(), `sid-combine-${id}`));
/** A film of these parts, as a visitor orders it. What is at work and what is left shows whether it is made. */
const film = (who, parts) => { const { id } = createCombine({ sources: parts.map((url) => ({ url })), title: who }); return { id, over: startCombine(id, who) }; };
/** Every program that computes a film is this one instead, until the test is over. */
function instead(t, code) {
  const real = cp.spawn, kids = [];
  cp.spawn = (name, args = [], options = {}) => { if (![name, ...args].map(String).includes('-filter_complex')) return real(name, args, options); const kid = real(process.execPath, ['-e', code], { ...options, windowsHide: true }); kids.push(kid); return kid; };
  syncBuiltinESMExports();
  t.after(() => { cp.spawn = real; syncBuiltinESMExports(); for (const k of kids) k.kill('SIGKILL'); });
  return kids;
}
const HANGS = 'setInterval(() => {}, 1e6)';

test('a film that is deleted while it waits leaves the line, and nothing is computed for it', async (t) => {
  const part = clip('gone.mkv', 'ffv1'), held = [work('x', []), work('y', [])], kids = instead(t, HANGS); await soon();
  const { id, over } = film('z', [part, part]); await until('it waits', () => working(id) && getCombine(id).status === 'processing'); await new Promise((r) => { setTimeout(r, 1500); });
  assert.equal(deleteCombine(id), true); await within('it leaves the line', over);
  assert.deepEqual([working(id), making.size, kids.length], [false, 0, 0], 'its working files are gone at once, not only when its turn comes');
  for (const h of held) h.end(); await Promise.all(held.map((h) => h.over)); await new Promise((r) => { setTimeout(r, 300); }); assert.equal(kids.length, 0);
});
test('a film that is deleted while it is computed ends, and its place is free', async (t) => {
  const part = clip('going.mkv', 'ffv1'), held = work('x', []), kids = instead(t, HANGS), before = films(); await soon();
  const { id, over } = film('z', [part, part]); await until('it is computed', () => kids.length === 1);
  const next = work('y', []); let begun = false; next.over.then(() => { begun = true; }); await soon();
  deleteCombine(id); await within('it ends', over); assert.equal(kids[0].signalCode, 'SIGKILL');
  next.end(); await next.over; assert.equal(begun, true); held.end(); await held.over;
  assert.deepEqual([films(), working(id)], [before, false]);
});
test('a program that comes no further is ended, its film says so, and the next one has its place', async (t) => {
  process.env.FILMS_QUIET_MS = '5000'; t.after(() => { delete process.env.FILMS_QUIET_MS; });
  const part = clip('stuck.mkv', 'ffv1'), held = work('x', []), kids = instead(t, HANGS); await soon();
  const { id, over } = film('z', [part, part]); await until('it is computed', () => kids.length === 1);
  const begun = [], next = work('y', begun); await soon(); assert.deepEqual(begun, []);
  await within('it is ended', over); assert.equal(getCombine(id).status, 'failed'); assert.match(getCombine(id).error, /came no further/);
  await until('the next one', () => begun.length === 1); next.end(); held.end(); await Promise.all([next.over, held.over]);
});
test('one that goes on is not ended, however long it takes, and one that says the same again and again is', async (t) => {
  const says = (code) => spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'ignore', 'pipe'] }), ended = (p) => new Promise((r) => { p.once('close', (code, signal) => r(signal ?? code)); });
  const on = says("let n = 0; const i = setInterval(() => { console.error('frame= ' + (n += 1) + ' fps=1 time=00:00:0' + n + '.00 speed=1x'); if (n === 9) clearInterval(i); }, 700)"), a = endWhenStuck(on, 3000), same = says("setInterval(() => console.error('frame= 7 fps=1 time=00:00:07.00 speed=1x'), 300)"), b = endWhenStuck(same, 3000), ends = Promise.all([ended(on), ended(same)]);
  t.after(() => { on.kill('SIGKILL'); same.kill('SIGKILL'); }); assert.deepEqual(await within('both end', ends, 30_000), [0, 'SIGKILL']); assert.equal(a.stuck, null); assert.match(b.stuck.message, /came no further/);
});
