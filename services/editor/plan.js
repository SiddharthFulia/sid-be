// Cuts an export into short pieces and says what each one shows. Every piece is
// rendered by its own ffmpeg, so memory depends on what is on screen at once and
// not on the length, and an interrupted export goes on with the next piece.
//
// Where the cuts fall only matters for speed: a layer may start and end anywhere
// inside a piece.

import { sceneAt, hasPicture, fillsFrame, cornersOf } from './spec.js';

const LONGEST = 8;             // seconds
const REVERSED = 48;           // frames: playing backwards keeps a whole piece in memory
const SHORTEST = 0.4;          // seconds, between two cuts at the edges of videos
const CALM = 1;                // seconds, worth a cut to separate a moving stretch from a still one
const INPUTS = 24;

const moving = (c) => c.media?.kind === 'video';

/** [[first, last + 1], ...] in frames, without gaps. */
export function planPieces(tl, from, to) {
  const { fps } = tl;
  const hard = new Set(); const soft = new Set(); const backwards = [];
  for (const t of tl.tracks) {
    if (t.kind !== 'visual' || t.hidden) continue;
    for (const c of t.clips) {
      if (!hasPicture(c) || c.e <= from || c.s >= to) continue;
      const end = c.trans ? c.s + c.trans.n : c.s;
      if (moving(c) || c.clip.blend !== 'normal') { hard.add(c.s); hard.add(c.e); }
      if (c.trans) { hard.add(c.s); hard.add(end); }
      if (moving(c) && c.clip.reverse) backwards.push([c.s, c.e]);
      if (c.trans && c.prev?.clip.reverse) backwards.push([c.s, end]);
      if (c.clip.fadeIn) soft.add(c.s + Math.ceil(c.clip.fadeIn * fps));
      if (c.clip.fadeOut) soft.add(c.s + Math.floor((c.length - c.clip.fadeOut) * fps));
      for (const keys of Object.values(c.clip.keys)) { soft.add(c.s + Math.floor(keys[0].t * fps)); soft.add(c.s + Math.ceil(keys[keys.length - 1].t * fps)); }
    }
  }
  const cuts = [from];
  const add = (list, gap) => { for (const f of [...list].sort((a, b) => a - b)) if (f > from && f < to && cuts.every((k) => Math.abs(k - f) >= gap) && to - f >= gap) cuts.push(f); };
  add(hard, Math.max(1, Math.round(SHORTEST * fps)));
  add(soft, Math.round(CALM * fps));
  cuts.sort((a, b) => a - b); cuts.push(to);

  const pieces = [];
  for (let i = 1; i < cuts.length; i += 1) {
    const [a, b] = [cuts[i - 1], cuts[i]];
    const max = backwards.some(([s, e]) => s < b && e > a) ? REVERSED : LONGEST * fps;
    const n = Math.ceil((b - a) / max);
    for (let k = 0; k < n; k += 1) pieces.push([a + Math.round(((b - a) * k) / n), a + Math.round(((b - a) * (k + 1)) / n)]);
  }
  return pieces;
}

/** More than a line of the layer's box is inside the frame. */
const inView = (l, W, H) => { const c = cornersOf(l); const xs = c.map(([x]) => x); const ys = c.map(([, y]) => y); return Math.max(...xs) > 1 && Math.min(...xs) < W - 1 && Math.max(...ys) > 1 && Math.min(...ys) < H - 1; };
const near = (a, b, d = 0.01) => Math.abs(a - b) < d;

/**
 * The layers of a piece, bottom to top. An item is one layer over a run of
 * frames: { kind, clip, media, overlayKey, color, a (first frame within the
 * piece), n, frames: [the layer in each frame] } and what doesn't change in it.
 */
export function pieceItems(tl, from, to, W, H) {
  const open = new Map(); const items = [];
  for (let f = from; f < to; f += 1) {
    for (const layer of sceneAt(tl, f, W, H).layers) {
      if (layer.kind === 'color') continue;
      const id = layer.kind === 'cover' ? `cover:${layer.track}` : layer.clip;
      const byKind = open.get(id) || new Map(); open.set(id, byKind);
      const key = `${layer.kind}:${layer.overlayKey || ''}`;
      let item = byKind.get(key);
      if (!item || item.a + item.n !== f - from) {
        item = { kind: layer.kind, clip: layer.clip, media: layer.media, overlayKey: layer.overlayKey, color: layer.color, track: layer.track, a: f - from, n: 0, frame: f, frames: [] };
        item.z = layer.kind === 'backdrop' ? [-1, f - layer.n] : [layer.track, layer.kind === 'cover' ? Infinity : f - layer.n];
        byKind.set(key, item); items.push(item);
      }
      item.n += 1; item.frames.push(layer);
    }
  }
  const N = to - from;
  for (const i of items) {
    const first = i.frames[0];
    i.whole = i.n === N;
    i.steady = i.frames.every((l) => near(l.opacity, first.opacity, 0.002));
    i.gated = i.frames.some((l) => l.gate);
    if (i.kind !== 'picture') continue;
    i.fixed = i.frames.every((l) => near(l.w, first.w) && near(l.h, first.h) && near(l.cx, first.cx) && near(l.cy, first.cy) && near(l.rotation, first.rotation));
    i.fills = i.frames.every((l) => fillsFrame(l, W, H));
    i.covers = i.whole && first.solid && i.steady && first.opacity > 0.998 && !i.gated && i.fills;
  }
  const seen = items.filter((i) => i.kind !== 'picture' || i.frames.some((l) => inView(l, W, H)));
  seen.sort((x, y) => x.z[0] - y.z[0] || x.z[1] - y.z[1] || x.a - y.a);
  // Whatever lies below a picture that hides everything is not even read.
  let floor = -1;
  seen.forEach((i, k) => { if (i.covers || (i.kind === 'backdrop' && i.whole && i.steady && i.frames[0].opacity > 0.998)) floor = k; });
  return floor > 0 ? seen.slice(floor) : seen;
}

/** Pieces with their items. One that would open too many files is halved. */
export function planExport(tl, from, to, W, H) {
  const out = [];
  const add = (a, b) => {
    const items = pieceItems(tl, a, b, W, H);
    if (items.length > INPUTS && b - a > 1) { const mid = (a + b) >> 1; add(a, mid); add(mid, b); return; }
    out.push({ from: a, to: b, n: b - a, items });
  };
  for (const [a, b] of planPieces(tl, from, to)) add(a, b);
  return out;
}
