// Turns the items of one piece into an ffmpeg command, step by step as spec.js
// lists them. Only filters and options that ffmpeg 4.4 has.
//
// Nothing a person typed gets in here: every value is a number or a name that
// cleanClip() has checked against the spec, files are named by us. Everything is
// composed as planar RGB. Shapes, gates, vignettes and changing opacity are written
// by this file as raw grey pictures and multiplied in.
//
// Two traps between ffmpeg versions: overlay with alpha=premultiplied gives other
// colours in 6 than in 4, so colours are never premultiplied when they get there;
// and premultiply takes RGB frames marked as "tv" range for something they are not,
// so they are marked "pc" first.

import fs from 'fs';
import path from 'path';
import { needsLut, buildLut, buildKeyLut, LUT_SIZE, KEY_LUT_SIZE, blurSigma, sharpenAmount, pixelGrid, vignetteAt, grainTile, grainCell, GRAIN_TILE, rasterMask } from './spec.js';
import { readUpload, readOwn } from './ffmpeg.js';
import { sourcePath, madePath } from './media.js';
import { colorsIn, toSdr, TURN } from './prepare.js';

const GOOD = 'flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp';
const f = (v, digits = 5) => { const t = Number(v).toFixed(digits); if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(`not a number: ${v}`); return t.includes('.') ? t.replace(/\.?0+$/, '') || '0' : t; };

class Graph {
  constructor({ dir, name, fps, threads }) { Object.assign(this, { dir, name, fps, threads }); this.inputs = []; this.count = 0; this.lines = []; this.labels = 0; this.files = []; this.tables = new Map(); }

  label() { this.labels += 1; return `[l${this.labels}]`; }
  /** One filter chain; ins and the result are labels. */
  add(ins, chain, outs = 1) {
    const out = Array.from({ length: outs }, () => this.label());
    this.lines.push(`${[].concat(ins).join('')}${[].concat(chain).filter(Boolean).join(',')}${out.join('')}`);
    return outs === 1 ? out[0] : out;
  }
  // The pixel shape written in a file is dropped at the door: sizes here are final,
  // and some filters refuse to join streams that disagree about it.
  input(args, stream = 'v:0') { this.inputs.push(...args); this.count += 1; return this.add(`[${this.count - 1}:${stream}]`, 'setsar=0'); }
  colour(chain) { return this.add([], [...chain, 'setsar=0']); }
  file(ext) { const file = path.join(this.dir, `${this.name}-${this.files.length}.${ext}`); this.files.push(file); return file; }

  /** Grey pictures made here, one per frame (or one for all). */
  grey(w, h, frames, draw) {
    const file = this.file('raw'); const fd = fs.openSync(file, 'w');
    try { for (let k = 0; k < frames; k += 1) fs.writeSync(fd, draw(k)); } finally { fs.closeSync(fd); }
    return this.add(this.input(readOwn(file, 'rawvideo', ['-pixel_format', 'gray', '-video_size', `${w}x${h}`, '-framerate', String(this.fps)])), 'setpts=N');
  }
  /** A colour table on disk, in the .cube format. */
  table(key, size, values, channels) {
    if (!this.tables.has(key)) {
      const lines = [`LUT_3D_SIZE ${size}`];
      for (let i = 0; i < values.length; i += channels) lines.push(channels === 3 ? `${values[i].toFixed(5)} ${values[i + 1].toFixed(5)} ${values[i + 2].toFixed(5)}` : `${values[i].toFixed(5)} `.repeat(3));
      const file = path.basename(this.file('cube'));
      fs.writeFileSync(path.join(this.dir, file), `${lines.join('\n')}\n`);
      this.tables.set(key, file);
    }
    return this.tables.get(key);      // ffmpeg runs in this.dir, so the plain name is enough
  }
}
const UNPRE = 'setparams=range=pc,unpremultiply=inplace=1';
const toStraight = (g, p) => (p.veil && p.pre ? { ...p, pre: false, at: g.add(p.at, UNPRE) } : { ...p, pre: false });
const all = (p, mode) => (p.alpha ? `blend=c0_mode=${mode}:c1_mode=${mode}:c2_mode=${mode}:c3_mode=normal` : `blend=all_mode=${mode}`);
const spread = (p) => (p.alpha ? 'mergeplanes=0x00000000:gbrap' : 'mergeplanes=0x000000:gbrp');

function run(g, p, n) {                // one picture -> n equal ones
  if (!p.still) return p;
  return { ...p, still: false, at: g.add(p.at, [`loop=loop=-1:size=1:start=0`, 'setpts=N', `trim=end_frame=${n}`]) };
}

// ── Step 1: the source frames ──────────────────────────────────

function sourceFrames(g, item, n) {
  const { clip, media: m } = item; const { fps } = g;
  const image = m.kind === 'image'; const still = image || clip.freeze > 0;
  if (image) return { still: true, at: g.add(g.input(readUpload(madePath(m, 'proxy'), m.alpha ? 'png' : 'jpg', ['-threads', '1'])), [`settb=1/${fps}`, 'setpts=0']) };

  const k = item.frames[0].n; const step = clip.speed / fps;
  const first = clip.freeze > 0 ? clip.in : clip.reverse ? clip.out - (k + n) * step : clip.in + k * step;
  // Start reading at the key frame before, keep everything, and let the fps filter
  // hold the newest frame at or before each moment (sourceTime in spec.js).
  const seek = Math.max(0, Math.min(first, m.durationSec - 0.1));
  const ss = Math.floor(seek * 1000) / 1000;
  const shift = Math.round((first - ss) * 1e6) + 1000;
  const input = g.input(readUpload(sourcePath(m), m.format, ['-noautorotate', '-noaccurate_seek', '-threads', String(g.threads), ...(ss > 0 ? ['-ss', ss.toFixed(3)] : [])]), m.info.index);
  const at = g.add(input, ['settb=1/1000000', `setpts=(PTS-(${shift}))/${f(still ? 1 : clip.speed, 6)}`, 'tpad=stop=-1:stop_mode=clone', `fps=fps=${fps}:round=up:start_time=0`, `trim=end_frame=${still ? 1 : n}`, still && 'setpts=0']);
  return { still, at, backwards: clip.reverse && !still };
}

/** Steps 2 to 4 as filters on the stored picture: crop, flip, scale, to RGB. */
function shapeFilters(item, w, h, alpha) {
  const { clip, media: m } = item; const { info } = m;
  const image = m.kind === 'image';
  const cw = m.width; const ch = m.height;                       // upright size
  const crop = clip.crop; const cut = crop.l || crop.t || crop.r || crop.b;
  const sideways = m.rotation % 180 !== 0;
  const out = [TURN[m.rotation || 0]];
  if (cut) {
    // In stored pixels: anamorphic sources are not stretched yet.
    const ow = image || sideways ? cw : info.codedWidth; const oh = image || !sideways ? ch : info.codedWidth;
    out.push(`crop=${Math.max(1, Math.round(ow * (1 - crop.l - crop.r)))}:${Math.max(1, Math.round(oh * (1 - crop.t - crop.b)))}:${Math.round(ow * crop.l)}:${Math.round(oh * crop.t)}`);
  }
  if (clip.flipH) out.push('hflip');
  if (clip.flipV) out.push('vflip');
  const hdr = image ? '' : toSdr(info);
  if (hdr) out.push(`scale=${w}:${h}:flags=bicubic,format=yuv420p10le,${hdr}`);
  const from = image ? 'in_color_matrix=bt601:in_range=pc' : hdr ? 'in_color_matrix=bt709:in_range=tv' : colorsIn(info);
  return { filters: out.filter(Boolean), scale: `scale=${w}:${h}:${GOOD}:${from}`, rgb: [info.veil && 'format=gbrp', `format=${alpha ? 'gbrap' : 'gbrp'}`] };
}

// ── Steps 5 to 13: one finished picture ────────────────────────

function finish(g, item, p, w, h, H) {
  const { clip } = item; const { color } = clip;
  const pre = [];
  const grid = pixelGrid(clip, w, h);
  if (grid) pre.push(`scale=${grid.cols}:${grid.rows}:flags=area`, `scale=${w}:${h}:flags=neighbor`);
  if (color.blur > 0) pre.push(`gblur=sigma=${f(Math.min(1000, blurSigma(clip) * h), 3)}:steps=2`);
  if (color.sharpen > 0) { const k = Math.round(sharpenAmount(clip) * 100); const m = `'0 -${k} 0 -${k} ${100 + 4 * k} -${k} 0 -${k} 0'`; pre.push(`convolution=0m=${m}:1m=${m}:2m=${m}:0rdiv=0.01:1rdiv=0.01:2rdiv=0.01`); }
  if (pre.length) p.at = g.add(p.at, pre);
  p = toStraight(g, p);

  const masks = [];
  if (clip.chroma.on) {
    const [keep, look] = g.add(p.at, 'split', 2); p.at = keep;
    masks.push(g.add(look, [`lut3d=file=${g.table(`key:${JSON.stringify(clip.chroma)}`, KEY_LUT_SIZE, buildKeyLut(clip), 1)}:interp=trilinear`, 'extractplanes=g']));
  }
  if (needsLut(clip)) p.at = g.add(p.at, `lut3d=file=${g.table(`lut:${JSON.stringify([clip.chroma, color, clip.look, clip.lookAmount])}`, LUT_SIZE, buildLut(clip), 3)}:interp=trilinear`);
  if (color.vignette) {
    const dark = color.vignette > 0;
    const v = g.grey(w, h, 1, () => { const b = Buffer.alloc(w * h); for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) { const a = vignetteAt(clip, (x + 0.5) / w, (y + 0.5) / h); b[i] = Math.round((dark ? 1 - a : a) * 255); } return b; });
    p.at = g.add([p.at, g.add(v, spread(p))], all(p, dark ? 'multiply' : 'screen'));
  }
  if (color.grain > 0) {
    p = run(g, p, item.n);
    const cell = grainCell(H); const tw = Math.ceil(w / cell); const th = Math.ceil(h / cell); const base = grainTile();
    const fw = tw + GRAIN_TILE; const fh = th + GRAIN_TILE;
    const v = g.grey(fw, fh, 1, () => { const b = Buffer.alloc(fw * fh); for (let y = 0, i = 0; y < fh; y += 1) for (let x = 0; x < fw; x += 1, i += 1) b[i] = Math.round(128 + (base[(y % GRAIN_TILE) * GRAIN_TILE + (x % GRAIN_TILE)] - 128) * color.grain); return b; });
    const jump = g.add(v, ['loop=loop=-1:size=1:start=0', 'setpts=N', `trim=end_frame=${item.n}`, `crop=${tw}:${th}:'mod((n+${item.frame})*97,${GRAIN_TILE})':'mod((n+${item.frame})*57,${GRAIN_TILE})'`, `scale=${tw * cell}:${th * cell}:flags=neighbor`, `crop=${w}:${h}:0:0`, spread(p)]);
    p.at = g.add([p.at, jump], `${all(p, 'grainmerge')}:shortest=1`);
  }
  if (clip.mask.type !== 'none') masks.push(g.grey(w, h, 1, () => Buffer.from(rasterMask(clip.mask, w, h))));

  if (masks.length) {
    if (p.veil) { const [keep, a] = g.add(p.at, 'split', 2); p.at = keep; masks.unshift(g.add(a, 'extractplanes=a')); }
    // A shape is a single picture. It comes last, so blend repeats it for every frame of the others.
    let a = masks[0];
    for (const next of masks.slice(1)) a = g.add([a, next], 'blend=all_mode=multiply');
    if (!p.still && masks.length === 1 && !clip.chroma.on) a = run(g, { at: a, still: true }, item.n).at;
    p.at = g.add([p.at, a], 'mergeplanes=0x00010210:gbrap');
    p.veil = true;
  }
  return p;
}
