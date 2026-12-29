// Every picture tool of spec.js, rendered on small clips and compared pixel by
// pixel with the reference, which knows nothing of ffmpeg.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startLocal, clip, drawing, project, videoSource, photoSource } from './local.mjs';
import { video, photo, turned, framesOf, probe, run } from './clips.mjs';
import { compare, pixelAt, chart } from './reference.mjs';
import { TRANSITIONS, LOOKS, BLENDS, MASKS, FITS } from '../../services/editor/spec.js';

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

test('every transition, from its first to its last frame', async () => {
  for (const type of Object.keys(TRANSITIONS)) {
    await same(type, project([[clip(v, { out: 0.5 }), clip(p, { start: 0.5, out: 0.7, transition: { type, duration: 0.4 } })]]), { frames: [14, 15, 18, 21, 26, 27, 35], ...(type === 'dissolve' || type === 'blinds' ? { used: 0.02, mean: 7 } : { used: 0.6, mean: 4 }) });
  }
  await same('into a smaller picture', project([[clip(p, { fit: 'cover' })], [clip(v, { out: 0.5, scale: 0.6 }), clip(v25, { start: 0.5, out: 0.5, scale: 0.4, transition: { type: 'fade', duration: 0.4 } })]]), { frames: [14, 15, 20, 26, 29] });
  await same('nothing before it', project([[clip(v, { transition: { type: 'wipeLeft', duration: 0.5 } })]]), { frames: [0, 5, 14, 29] });
  await same('from a clip that plays backwards', project([[clip(v, { in: 1, out: 1.5, reverse: true }), clip(p, { start: 0.5, out: 0.5, transition: { type: 'pushLeft', duration: 0.4 } })]]), { frames: [14, 15, 20, 26, 29] });
});

test('several transitions, layers and drawings at once', async () => {
  await same('everything', project([
    [clip(v, { out: 1 }), clip(v25, { start: 1, out: 1, fit: 'cover', transition: { type: 'circleOpen', duration: 0.5 } }), clip(p, { start: 2, out: 1, fit: 'cover', transition: { type: 'fadeBlack', duration: 0.5 } })],
    [clip(cut, { start: 0.4, out: 2, scale: 0.5, x: 0.2, rotation: 10, blend: 'screen' })],
    [clip(v, { start: 0.8, in: 1, out: 2.5, speed: 1.5, scale: 0.3, x: -0.3, y: 0.25, mask: { type: 'circle' }, fadeIn: 0.3 })],
    [drawing('card', { start: 0.2, out: 2.2, y: -0.3, fadeOut: 0.4 })],
  ]), { frames: [0, 6, 12, 24, 30, 35, 44, 59, 60, 66, 72, 89], mean: 4, used: 0.6 });
});

test('blurred background', async () => {
  const file = await L.render(project([[clip(tall)]], { background: { type: 'blur', color: '#000000' } }));
  const f = framesOf(file, [0])[0]; const at = (x, y) => [...f.subarray((y * W + x) * 3, (y * W + x) * 3 + 3)];
  // tall fills the frame's width, so the middle third of its height shows, darkened
  for (const [x, y] of [[60, 240], [200, 100], [790, 400]]) {
    const u = x / W; const t = 0.5 + ((y - H / 2) / W) * (300 / 900);
    chart(u, t).forEach((want, i) => assert.ok(Math.abs(want * 0.55 * 255 - at(x, y)[i]) < 9, `backdrop ${x},${y}: ${at(x, y)} instead of ${chart(u, t).map((q) => Math.round(q * 0.55 * 255))}`));
  }
  const mid = pixelAt(L.timeline(project([[clip(tall)]])), 0, 427, 240, W, H, sources).map((q) => q * 255);
  mid.forEach((want, i) => assert.ok(Math.abs(want - at(427, 240)[i]) < 7));
});

test('blur, sharpen, pixelate and grain do what their formulas say', async () => {
  // A white bar on black: blur makes its edge an error function, sharpen overshoots by k.
  const bar = await L.add(photo(L.file('bar.png'), { w: 854, h: 480, draw: (u) => { const q = u > 0.5 ? 0.7 : 0.3; return [q, q, q]; } }));
  const row = async (color, more = {}) => { const file = await L.render(project([[clip(bar, { out: 0.1, color, ...more })]])); const f = framesOf(file, [1])[1]; return (x, y = 240) => f[(y * W + x) * 3]; };
  const erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
  const blur = await row({ blur: 0.5 }); const sigma = 0.5 * 0.05 * 480;
  for (const d of [-30, -12, -5, 0, 5, 12, 30]) { const want = 255 * (0.5 + 0.2 * erf((d + 0.5) / (sigma * Math.SQRT2))); assert.ok(Math.abs(blur(427 + d) - want) < 7, `blur at ${d}: ${blur(427 + d)} instead of ${want.toFixed(0)}`); }
  const sharp = await row({ sharpen: 0.4 }); const k = 0.4 * 0.75;
  assert.ok(Math.abs(sharp(426) - 255 * (0.3 - 0.4 * k)) < 14 && Math.abs(sharp(427) - 255 * (0.7 + 0.4 * k)) < 14, `sharpen: ${[425, 426, 427, 428].map((x) => sharp(x))}`);
  assert.ok(Math.abs(sharp(300) - 76.5) < 4 && Math.abs(sharp(600) - 178.5) < 4);

  const blocks = await L.render(project([[clip(v, { out: 0.1, pixelate: 0.8 })]])); const f = framesOf(blocks, [1])[1];
  const short = Math.round(120 * (8 / 120) ** 0.8); const cell = 480 / short;
  const at = (x, y) => f[(Math.floor(y) * W + Math.floor(x)) * 3 + 1];
  for (let r = 2; r < 9; r += 1) {
    assert.ok(Math.abs(at(400, r * cell + 3) - at(400, (r + 1) * cell - 4)) < 5, `one colour inside block ${r}`);
    assert.ok(at(400, (r + 1) * cell + 4) - at(400, r * cell + 4) > 6, `a step after block ${r}`);
  }

  const flat = await L.add(photo(L.file('flat.png'), { w: 854, h: 480, draw: () => [0.5, 0.5, 0.5] })); sources[flat] = () => [0.5, 0.5, 0.5];
  const doc = project([[clip(flat, { out: 0.2, color: { grain: 0.8 } })]]); const file = await L.render(doc); const tl = L.timeline(doc); const got = framesOf(file, [0, 1, 4]);
  for (const n of [0, 1, 4]) {
    // The codec eats part of it, so look at how well it follows the tile.
    let xy = 0; let xx = 0; let yy = 0;
    for (let y = 3; y < H; y += 7) for (let x = 3; x < W; x += 7) { const a = pixelAt(tl, n, x, y, W, H, sources)[0] * 255 - 127.5; const b = got[n][(y * W + x) * 3] - 127.5; xy += a * b; xx += a * a; yy += b * b; }
    assert.ok(xy / Math.sqrt(xx * yy) > 0.9, `grain of frame ${n} follows the tile: ${(xy / Math.sqrt(xx * yy)).toFixed(2)}`);
    assert.ok(Math.abs(Math.sqrt(yy / xx) - 1) < 0.2, `grain of frame ${n} is as strong: ${Math.sqrt(yy / xx).toFixed(2)}`);
  }
});

test('a phone video with a rotation flag stands upright, whichever way it was held', async () => {
  run(['-i', L.file('v.mp4'), '-c', 'copy', '-an', L.file('plain.mp4')]); const show = videoSource(30, 3);
  // What the stored picture shows at a place of the upright one
  const ways = { 90: (u, x, t) => show(x, 1 - u, t), 180: (u, x, t) => show(1 - u, 1 - x, t), 270: (u, x, t) => show(1 - x, u, t) };
  for (const [way, source] of Object.entries(ways)) {
    const id = await L.add(turned(L.file('plain.mp4'), L.file(`turned${way}.mp4`), way, 640, 360)); const row = L.row(id); const size = way === '180' ? [640, 360] : [360, 640]; sources[id] = source;
    assert.deepEqual([row.rotation, row.width, row.height], [Number(way), ...size]);
    const out = probe(await same(`turned ${way}`, project([[clip(id)]]))).streams[0]; assert.deepEqual([out.tags?.rotate, out.side_data_list], [undefined, undefined]);
    await same(`turned ${way}, cropped, at an angle`, project([[clip(id, { crop: { l: 0.1, t: 0.3, r: 0, b: 0 }, rotation: 25, flipH: true })]]));
    // The preview is upright too, and no longer says "turn me": a browser would turn it once more
    const proxy = L.media.madePath(row, 'proxy'); const v0 = probe(proxy).streams.find((s) => s.codec_type === 'video'); assert.deepEqual([v0.width, v0.height, v0.tags?.rotate, v0.side_data_list], [...size, undefined, undefined]);
    for (const [what, b, w] of [['preview', framesOf(proxy, [30])[30], size[0]], ['poster', framesOf(L.media.madePath(row, 'poster'), [0])[0], Math.min(480, size[0])]]) {
      const h = b.length / 3 / w; assert.equal(h / w, size[1] / size[0]);
      for (const [u, x] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) { const at = (Math.floor(x * h) * w + Math.floor(u * w)) * 3; source(u, x, 1).slice(0, 2).forEach((c, i) => assert.ok(Math.abs(b[at + i] - c * 255) < 14, `${what} of ${way} at ${u}, ${x}: ${b[at + i]} instead of ${Math.round(c * 255)}`)); }
    }
  }
});

test('HDR from a phone becomes an ordinary picture, in the preview and in the export', async () => {
  // A grey ramp over the lower three quarters of the signal: PQ up to about 1000 nits, and HLG
  const nits = (e) => { const p = e ** (4096 / (2523 * 128)); return 10000 * (Math.max(p - 3424 / 4096, 0) / (2413 / 128 - (2392 / 128) * p)) ** (16384 / 2610); };
  for (const trc of ['smpte2084', 'arib-std-b67']) {
    const id = await L.add(video(L.file(`${trc}.mp4`), { tone: 0, seconds: 1, codec: ['-vf', "format=yuv420p10le,geq=lum='64+876*0.75*X/W':cb=512:cr=512", '-c:v', 'libx264', '-crf', '6', '-pix_fmt', 'yuv420p10le'], more: ['-color_primaries', 'bt2020', '-color_trc', trc, '-colorspace', 'bt2020nc', '-color_range', 'tv'] }));
    const file = await L.render(project([[clip(id)]])); let last = -1;
    for (const [where, b, w, h] of [['export', framesOf(file, [10])[10], W, H], ['preview', framesOf(L.media.madePath(L.row(id), 'proxy'), [10])[10], 640, 360]]) {
      last = -1;
      for (let x = 0.02; x < 1; x += 0.04) {
        const at = (Math.floor(h / 2) * w + Math.floor(x * w)) * 3; const [r, g, q] = b.subarray(at, at + 3); const light = nits(0.75 * x) / 203;
        assert.ok(Math.max(r, g, q) - Math.min(r, g, q) <= 3, `${trc}, ${where}: grey stays grey`); assert.ok(g >= last - 1, `${trc}, ${where}: no steps back`); last = g;
        // Below 60 nits nothing is squeezed, so the value is known; lights roll off and never burn out
        if (trc === 'smpte2084' && light < 0.3) assert.ok(Math.abs(g - 255 * light ** (1 / 2.4)) <= 5, `${where} at ${x.toFixed(2)}: ${g}`);
      }
      assert.ok(last > 200 && last < 254, `${trc}, ${where}: the brightest is ${last}`);
    }
  }
});

test('pixels that are not square, and files that say nothing about them', async () => {
  const wide = await L.add(video(L.file('wide.mp4'), { w: 320, h: 360, sar: '2/1', seconds: 1 })); sources[wide] = videoSource(30, 1); assert.deepEqual([L.row(wide).width, L.row(wide).height], [640, 360]);
  const none = await L.add(video(L.file('none.mp4'), { w: 640, h: 360, sar: '0', seconds: 1 })); sources[none] = videoSource(30, 1);
  for (const [name, id] of [['stretched', wide], ['silent', none]]) {
    await same(name, project([[clip(id)]])); await same(`${name}, cropped`, project([[clip(id, { crop: { l: 0.25, t: 0.1, r: 0.1, b: 0 } })]]));
    await same(`${name}, everything`, project([[clip(p, { fit: 'cover' })], [clip(id, { scale: 0.7, rotation: 10, mask: { type: 'rounded', radius: 0.4 }, color: { vignette: 0.4 }, chroma: { on: true, color: '#0000ff', similarity: 0.1, blend: 0.1 } }), clip(cut, { start: 1, out: 0.5, blend: 'multiply', transition: { type: 'clock', duration: 0.3 } })]]), { mean: 4 });
  }
});

test('sizes, formats and what is in the files', async () => {
  const doc = project([[clip(v, { out: 1 })], { kind: 'visual', clips: [drawing('card')] }], { width: 1080, height: 1920 });
  const overlays = { card: L.file('card.png') };
  for (const [height, size] of [[480, [480, 854]], [1080, [1080, 1920]]]) {
    const { streams, format } = probe(await L.render(doc, { height, overlays, quality: 'good' })); const s = streams.find((x) => x.codec_type === 'video');
    assert.deepEqual([s.width, s.height, s.codec_name, s.pix_fmt, s.avg_frame_rate, s.nb_read_frames, s.color_space, s.color_range], [...size, 'h264', 'yuv420p', '30/1', '30', 'bt709', 'tv']);
    assert.ok(Math.abs(format.duration - 1) < 0.06 && streams.some((x) => x.codec_name === 'aac'));
  }
  const webm = probe(await L.render(project([[clip(v, { out: 3 })]]), { format: 'webm', quality: 'small' }));
  assert.deepEqual(webm.streams.map((s) => s.codec_name), ['vp9', 'opus']); assert.equal(webm.streams[0].nb_read_frames, '90');
  const gif = probe(await L.render(project([[clip(v, { out: 2 })]]), { format: 'gif', height: 480 })).streams[0];
  assert.deepEqual([gif.codec_name, gif.width, gif.height, Number(gif.nb_read_frames)], ['gif', 854, 480, 30]);
  const part = probe(await L.render(project([[clip(v, { out: 3 })]]), { from: 1, to: 2.5 })).streams;
  assert.equal(part[0].nb_read_frames, '45');
});
