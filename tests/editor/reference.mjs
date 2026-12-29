// The right answer for one pixel of an export, worked out from spec.js alone,
// step by step in the order its header lists. The test pictures are formulas too
// (chart), so nothing here goes through ffmpeg.

import { sceneAt, rgbOf, keyAlpha, removeSpill, adjustColor, needsLut, vignetteAt, maskAt, gateField, gateAlpha, grainTile, grainOffset, grainCell, GRAIN_TILE } from '../../services/editor/spec.js';

const clamp = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a + (b - a) * t;

/** Test picture: red grows to the right, green downwards, blue counts frames. n < 0: a photo. */
export const chart = (u, v, n = -1) => [0.15 + 0.7 * u, 0.15 + 0.7 * v, n < 0 ? 0.5 : 0.2 + 0.6 * (((n * 7) % 30) / 29)];

const BLEND = {
  multiply: (b, s) => b * s, screen: (b, s) => b + s - b * s,
  overlay: (b, s) => (b < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s)),
  lighten: Math.max, darken: Math.min, difference: (b, s) => Math.abs(b - s),
};

function picture(layer, x, y, frame, W, H, sources) {
  const { clip } = layer;
  const a = (-layer.rotation * Math.PI) / 180; const dx = x + 0.5 - layer.cx; const dy = y + 0.5 - layer.cy;
  const u = (dx * Math.cos(a) - dy * Math.sin(a)) / layer.w + 0.5; const v = (dx * Math.sin(a) + dy * Math.cos(a)) / layer.h + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  const fu = clip.flipH ? 1 - u : u; const fv = clip.flipV ? 1 - v : v;
  const source = sources[clip.overlay ? layer.overlayKey : clip.mediaId];
  const { crop } = clip;
  let [r, g, b, alpha = 1] = source(crop.l + fu * (1 - crop.l - crop.r), crop.t + fv * (1 - crop.t - crop.b), layer.srcT);
  let c = [r, g, b];
  alpha *= keyAlpha(c, clip.chroma);
  if (needsLut(clip)) c = adjustColor(removeSpill(c, clip.chroma), clip.color, clip.look, clip.lookAmount);
  if (clip.color.vignette) { const k = vignetteAt(clip, u, v); c = c.map((q) => mix(q, clip.color.vignette > 0 ? 0 : 1, k)); }
  if (clip.color.grain > 0) {
    const cell = grainCell(H); const o = grainOffset(frame);
    const tx = (Math.floor((u * layer.w) / cell) + o.x) % GRAIN_TILE; const ty = (Math.floor((v * layer.h) / cell) + o.y) % GRAIN_TILE;
    c = c.map((q) => clamp(q + ((grainTile()[ty * GRAIN_TILE + tx] - 128) / 255) * clip.color.grain));
  }
  alpha *= maskAt(clip.mask, u, v, layer.w / layer.h, 1 / Math.min(layer.w, layer.h)) * layer.opacity;
  if (layer.gate) { const k = gateAlpha(gateField(layer.gate.field, (x + 0.5) / W, (y + 0.5) / H, W / H), layer.gate.p); alpha *= layer.gate.inverse ? 1 - k : k; }
  return { c, alpha, blend: clip.blend };
}

/** [r, g, b] in 0..1. sources: { [mediaId or overlay key]: (u, v, seconds) => [r, g, b, alpha] } */
export function pixelAt(tl, frame, x, y, W, H, sources) {
  let out = [0, 0, 0];
  for (const layer of sceneAt(tl, frame, W, H).layers) {
    if (layer.kind === 'color') out = rgbOf(layer.color);
    else if (layer.kind === 'cover') out = out.map((q, i) => mix(q, rgbOf(layer.color)[i], layer.opacity));
    else if (layer.kind === 'picture') {
      const p = picture(layer, x, y, frame, W, H, sources);
      if (p) out = out.map((q, i) => mix(q, p.blend === 'normal' ? p.c[i] : clamp(BLEND[p.blend](q, p.c[i])), p.alpha));
    }
  }
  return out;
}

/**
 * Compares a decoded frame with the reference on a grid of points. Points next
 * to an edge are left out: there codecs and resamplers may differ.
 */
export function compare(tl, frame, image, W, H, sources, { step = 17, edge = 0.05, grain = false } = {}) {
  let sum = 0; let n = 0; let seen = 0; let worst = { off: 0 }; let light = 0;
  for (let y = 5; y < H - 4; y += step) for (let x = 5; x < W - 4; x += step) {
    seen += 1;
    const want = pixelAt(tl, frame, x, y, W, H, sources);
    if (!grain && [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 3], [3, 0], [0, -3], [-3, 0]].some(([dx, dy]) => pixelAt(tl, frame, x + dx, y + dy, W, H, sources).some((q, i) => Math.abs(q - want[i]) > edge))) continue;
    const i = (y * W + x) * 3;
    const off = Math.max(...want.map((q, k) => Math.abs(q * 255 - image[i + k])));
    n += 1; sum += off;
    // Brightness is stored for every pixel, colour only for every fourth and coarser.
    light = Math.max(light, Math.abs([0.2126, 0.7152, 0.0722].reduce((s, k, c) => s + k * (want[c] * 255 - image[i + c]), 0)));
    if (off > worst.off) worst = { off: Math.round(off * 10) / 10, x, y, want: want.map((q) => Math.round(q * 255)), got: [...image.subarray(i, i + 3)] };
  }
  return { mean: sum / Math.max(1, n), light, worst, used: n / seen };
}
