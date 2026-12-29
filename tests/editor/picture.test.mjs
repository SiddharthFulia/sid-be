// Every picture tool of spec.js, rendered on small clips and compared pixel by
// pixel with the reference, which knows nothing of ffmpeg.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startLocal, clip, drawing, project, videoSource, photoSource } from './local.mjs';
import { video, photo, framesOf } from './clips.mjs';
import { compare, chart } from './reference.mjs';
import { LOOKS, BLENDS, MASKS, FITS } from '../../services/editor/spec.js';

const [W, H] = [854, 480];
let L; let v; let v25; let p; let cut; let tall; let green; const sources = {};
// A soft hole in the middle, for pictures with transparency
const hole = (u, x) => Math.min(1, Math.max(0, (Math.hypot(u - 0.5, x - 0.5) - 0.15) / 0.25));
// A blue and orange card in front of a green screen
const screen = (u, x) => (u > 0.3 && u < 0.7 && x > 0.2 ? [0.9, 0.5 - 0.3 * x, 0.2 + 0.6 * x] : [0.1, 0.75, 0.2]);

before(async () => {
  L = await startLocal();
  const add = async (file, source) => { const id = await L.add(file); sources[id] = source; return id; };
  v = await add(video(L.file('v.mp4')), videoSource(30, 3));
  v25 = await add(video(L.file('v25.webm'), { w: 480, h: 360, fps: 25, seconds: 2, tone: 0, codec: ['-c:v', 'libvpx-vp9', '-crf', '12', '-b:v', '0', '-deadline', 'realtime', '-cpu-used', '6'] }), videoSource(25, 2));
  p = await add(photo(L.file('p.jpg')), photoSource());
  cut = await add(photo(L.file('cut.png'), { w: 500, h: 500, alpha: hole }), photoSource(chart, hole));
  tall = await add(photo(L.file('tall.png'), { w: 300, h: 900 }), photoSource());
  green = await add(photo(L.file('green.png'), { draw: screen }), photoSource(screen));
  photo(L.file('card.png'), { w: 640, h: 180, alpha: hole });
  photo(L.file('card2.png'), { w: 640, h: 180, draw: (a, b) => [1 - a, b, 0.3], alpha: () => 1 });
  sources.card = photoSource(chart, hole); sources.card2 = photoSource((a, b) => [1 - a, b, 0.3]);
});
after(() => L.close());

/** Renders and compares a few frames. */
async function same(name, doc, { mean = 3.2, frames, used = 0.75, how = {}, more = {} } = {}) {
  const file = await L.render(doc, { overlays: { card: L.file('card.png'), card2: L.file('card2.png') }, ...how });
  const tl = L.timeline(doc); const list = frames || [...new Set([0, 1, Math.floor(tl.frames / 2), tl.frames - 1])];
  const got = framesOf(file, list);
  for (const n of list) {
    const r = compare(tl, n, got[n], W, H, sources, more);
    assert.ok(r.mean <= mean && r.light <= 10 && r.worst.off <= 32, `${name}, frame ${n}: mean ${r.mean.toFixed(1)}, brightness ${r.light.toFixed(1)}, worst ${JSON.stringify(r.worst)}`);
    assert.ok(r.used >= used, `${name}, frame ${n}: only ${(r.used * 100).toFixed(0)}% compared`);
  }
  return file;
}

test('cuts, speeds, backwards, freeze and holding the last frame', async () => {
  await same('trim', project([[clip(v, { in: 0.5, out: 1.5 })]]));
  await same('three cuts in a row', project([[clip(v, { in: 2, out: 2.5 }), clip(v, { start: 0.5, in: 0, out: 0.5 }), clip(v25, { start: 1, in: 1, out: 1.5 })]]), { frames: [0, 14, 15, 29, 30, 44] });
  for (const speed of [0.25, 0.7, 1.5, 4]) await same(`speed ${speed}`, project([[clip(v, { in: 0.2, out: 0.2 + speed * 0.6, speed })]]));
  await same('backwards', project([[clip(v, { in: 0.5, out: 2.5, reverse: true })]]), { frames: [0, 7, 47, 48, 59] });
  await same('backwards, twice as fast', project([[clip(v, { in: 0, out: 3, reverse: true, speed: 2 })]]), { frames: [0, 20, 44] });
  await same('backwards at 25 fps', project([[clip(v25, { in: 0, out: 2, reverse: true })]]), { frames: [0, 1, 30, 59] });
  await same('freeze', project([[clip(v, { in: 1.3, out: 1.3, freeze: 0.5 })]]));
  await same('gap', project([[clip(v, { start: 0.5, out: 0.5 })]]), { frames: [0, 14, 15, 29] });
  await same('a long clip in several pieces', project([[clip(v, { out: 2.9, speed: 0.25 })]]), { frames: [0, 119, 120, 121, 239, 240, 347] });
});

test('other frame rates and sizes', async () => {
  await same('25 in 30', project([[clip(v25, { out: 1 })]]), { frames: [0, 1, 5, 6, 7, 29] });
  for (const fps of [24, 25, 50, 60]) await same(`30 in ${fps}`, project([[clip(v, { out: 1 })]], { fps }), { frames: [0, 1, 7, 13, fps - 1] });
});

test('placing: fit, position, size, angle, flips, crop, opacity', async () => {
  for (const fit of FITS) { await same(fit, project([[clip(tall, { fit })]])); await same(`${fit} video`, project([[clip(v25, { fit })]])); }
  await same('moved', project([[clip(p, { fit: 'cover' })], [clip(v, { scale: 0.45, x: 0.21, y: -0.17 })]]));
  await same('turned', project([[clip(p, { fit: 'cover' })], [clip(v, { scale: 0.6, x: -0.1, rotation: -33 })]]));
  await same('partly outside', project([[clip(p, { fit: 'cover' })], [clip(v, { x: 0.6, y: 0.5 })]]));
  await same('outside', project([[clip(p, { fit: 'cover' })], [clip(v, { x: 1.4 })]]));
  await same('huge', project([[clip(v, { scale: 6, x: 1.5, rotation: 10 })]]));
  await same('flipped and cropped', project([[clip(v, { flipH: true, flipV: true, crop: { l: 0.2, t: 0.1, r: 0.05, b: 0.3 } })]]));
  await same('see-through', project([[clip(p, { fit: 'cover' })], [clip(v, { scale: 0.7, opacity: 0.35 })]]));
  await same('transparent photo', project([[clip(v)], [clip(cut, { scale: 0.9, rotation: 15 })]]));
  await same('transparent photo, straight', project([[clip(v)], [clip(cut, { opacity: 0.6 })]]));
});

test('keys on every property and every ease, and fades', async () => {
  const at = (from, to, ease) => [{ t: 0.1, v: from, ease }, { t: 0.6, v: to, ease: 'linear' }, { t: 0.8, v: (from + to) / 2 }];
  for (const ease of ['linear', 'in', 'out', 'inout']) await same(`keys ${ease}`, project([[clip(p, { fit: 'cover' })], [clip(v, { keys: { x: at(-0.3, 0.3, ease), y: at(0.2, -0.2, ease), scale: at(0.3, 0.8, ease), rotation: at(0, 120, ease), opacity: at(0.2, 1, ease) } })]]), { frames: [0, 5, 10, 17, 20, 29] });
  await same('slow zoom on a photo', project([[clip(p, { fit: 'cover', in: 0, out: 1.5, keys: { scale: [{ t: 0, v: 1 }, { t: 1.5, v: 1.4 }], x: [{ t: 0, v: 0 }, { t: 1.5, v: 0.05 }] } })]]));
  await same('fades', project([[clip(p, { fit: 'cover' })], [clip(v, { scale: 0.8, fadeIn: 0.4, fadeOut: 0.3 })]]), { frames: [0, 5, 15, 25, 29] });
});

test('drawings, also ones that change over time', async () => {
  await same('text', project([[clip(v)], [drawing('card', { y: 0.2 })]]));
  await same('text that moves', project([[clip(v)], [drawing('card', { keys: { x: [{ t: 0, v: -0.5 }, { t: 1, v: 0.2 }], rotation: [{ t: 0, v: 0 }, { t: 1, v: 45 }] } })]]));
  const words = drawing('card'); words.overlay.frames = [{ t: 0.4, key: 'card2' }, { t: 0.7, key: 'card' }];
  await same('two drawings in turn', project([[clip(v)], [words]]), { frames: [0, 11, 12, 20, 21, 29] });
  await same('a drawing for a moment', project([[clip(v)], [drawing('card2', { start: 0.3, out: 0.4 })]]), { frames: [8, 9, 20, 21] });
  await assert.rejects(L.render(project([[drawing('nowhere')]])), /missing/);
});

test('every colour slider in both directions', async () => {
  for (const key of ['brightness', 'contrast', 'saturation', 'temperature', 'tint', 'hue', 'gamma', 'vignette']) for (const value of [-0.6, 0.6]) await same(`${key} ${value}`, project([[clip(p, { fit: 'cover', out: 0.1, color: { [key]: value } })]]), { mean: 4.2, frames: [1] });
  await same('all together on a video', project([[clip(v, { out: 0.3, look: 'warm', lookAmount: 0.5, color: { brightness: 0.1, contrast: 0.15, saturation: 0.2, temperature: -0.3, tint: 0.2, hue: 0.1, gamma: 0.2, vignette: 0.4 } })]]), { mean: 4 });
});

test('every look', async () => {
  const names = Object.keys(LOOKS);      // all on one timeline
  const doc = project([names.map((look, i) => clip(p, { fit: 'cover', start: i * 0.5, out: 0.5, look, lookAmount: i % 3 === 0 ? 0.5 : 1 }))]);
  await same('looks', doc, { frames: names.map((_, i) => i * 15 + 7), mean: 4.5 });
});

test('every blend mode', async () => {
  for (const blend of BLENDS) {
    await same(`${blend}`, project([[clip(p, { fit: 'cover' })], [clip(v, { out: 0.3, scale: 0.7, blend, opacity: 0.8 })]], {}), { frames: [0, 5], mean: 4 });
    await same(`${blend}, turned, for a moment, transparent`, project([[clip(p, { fit: 'cover' })], [clip(cut, { start: 0.2, out: 0.3, blend, rotation: 20 })]]), { frames: [0, 5, 6, 14, 15], mean: 4 });
  }
});

test('every shape mask', async () => {
  for (const type of MASKS) for (const feather of [0, 0.4]) await same(`${type} ${feather}`, project([[clip(p, { fit: 'cover', out: 0.2 })], [clip(v, { out: 0.2, scale: 0.8, mask: { type, feather, radius: 0.5 } })]]), { frames: [3], used: 0.6 });
  await same('a turned heart on a transparent photo', project([[clip(v)], [clip(cut, { rotation: 30, mask: { type: 'heart', feather: 0.2 } })]]), { used: 0.6 });
});

test('green screen', async () => {
  await same('green screen', project([[clip(p, { fit: 'cover' })], [clip(green, { chroma: { on: true, color: '#1abf33', similarity: 0.3, blend: 0.2 } })]]), {});
  await same('green screen with colours, turned', project([[clip(v)], [clip(green, { rotation: 12, chroma: { on: true, color: '#1abf33', similarity: 0.25, blend: 0.1 }, color: { contrast: 0.2, vignette: 0.3 } })]]), { mean: 4 });
  await same('soft edge of the key', project([[clip(p, { fit: 'cover' })], [clip(v, { chroma: { on: true, color: '#30d060', similarity: 0.2, blend: 0.5 } })]]), { mean: 4 });
});
