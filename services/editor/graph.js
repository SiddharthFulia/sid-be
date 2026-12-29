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
import { rgbOf, cornersOf, needsLut, buildLut, buildKeyLut, LUT_SIZE, KEY_LUT_SIZE, blurSigma, sharpenAmount, pixelGrid, vignetteAt, grainTile, grainCell, GRAIN_TILE, rasterMask, rasterGate, gateAlpha, BACKDROP } from './spec.js';
import { readUpload, readOwn } from './ffmpeg.js';
import { sourcePath, madePath } from './media.js';
import { colorsIn, toSdr, TURN } from './prepare.js';

const GOOD = 'flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp';
const TAGS = 'setsar=1,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';
const TO_VIDEO = `scale=out_color_matrix=bt709:out_range=tv:${GOOD},format=yuv420p,${TAGS}`;
const even = (v) => Math.max(2, Math.round(v / 2) * 2);
const f = (v, digits = 5) => { const t = Number(v).toFixed(digits); if (!/^-?\d+(\.\d+)?$/.test(t)) throw new Error(`not a number: ${v}`); return t.includes('.') ? t.replace(/\.?0+$/, '') || '0' : t; };
const hex = (color) => `0x${rgbOf(color).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;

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

// How a picture travels through the steps: its label (at), whether it has an alpha
// plane (alpha), whether anything in there is see-through (veil), whether the
// colours are multiplied by it (pre: needed to scale and turn), and whether it is
// a single picture (still) or one per frame.
const PRE = 'setparams=range=pc,premultiply=inplace=1';
const UNPRE = 'setparams=range=pc,unpremultiply=inplace=1';
const toPre = (g, p) => (p.veil && !p.pre ? { ...p, pre: true, at: g.add(p.at, PRE) } : p);
const toStraight = (g, p) => (p.veil && p.pre ? { ...p, pre: false, at: g.add(p.at, UNPRE) } : { ...p, pre: false });
const seeThrough = (g, p, opacity) => (opacity < 0.998 ? { ...p, veil: true, at: g.add(p.at, `colorchannelmixer=aa=${f(opacity)}`) } : p);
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

// ── Step 14: placing ───────────────────────────────────────────

const perFrame = (values, digits = 3) => {
  const t = values.map((v) => f(v, digits));
  return t.every((v) => v === t[0]) ? t[0] : `'${t.map((v, i) => `${v}*eq(on,${i + 1})`).join('+').replace(/\+-/g, '-')}'`;
};

/** Puts a w x h picture anywhere, at any size and angle, on a W x H canvas. Steps finer than a pixel stay smooth. */
function place(g, item, p, w, h, W, H) {
  const cw = Math.max(W, w + 4); const ch = Math.max(H, h + 4);
  p = toPre(g, item.fixed ? p : run(g, p, item.n));
  const frames = item.fixed ? item.frames.slice(0, 1) : item.frames;
  // Where the canvas corners go when the picture's corners go to their places.
  // The filter counts from pixel middles, hence the halves.
  const xs = [[], [], [], []]; const ys = [[], [], [], []];
  for (const l of frames) {
    const [tl, tr, bl] = cornersOf(l);
    [[0, 0], [cw, 0], [0, ch], [cw, ch]].forEach(([x, y], i) => {
      const u = (x + 0.5 - 2) / w; const v = (y + 0.5 - 2) / h;
      xs[i].push(tl[0] + (tr[0] - tl[0]) * u + (bl[0] - tl[0]) * v - 0.5);
      ys[i].push(tl[1] + (tr[1] - tl[1]) * u + (bl[1] - tl[1]) * v - 0.5);
    });
  }
  const spots = xs.map((x, i) => `x${i}=${perFrame(x)}:y${i}=${perFrame(ys[i])}`).join(':');
  p.at = g.add(p.at, [`pad=${cw}:${ch}:2:2:color=black@0`, `perspective=${spots}:sense=destination:interpolation=linear:eval=${item.fixed ? 'init' : 'frame'}`, (cw !== W || ch !== H) && `crop=${W}:${H}:0:0`]);
  return toStraight(g, { ...p, pre: true, veil: true });
}

/** A fixed picture on a W x H canvas, whatever sticks out cut off. */
function toCanvas(g, p, w, h, x, y, W, H) {
  if (x === 0 && y === 0 && w === W && h === H) return p;
  const x0 = Math.max(0, -x); const y0 = Math.max(0, -y); const vw = Math.min(w - x0, W - Math.max(0, x)); const vh = Math.min(h - y0, H - Math.max(0, y));
  return { ...p, veil: true, at: g.add(p.at, [`crop=${vw}:${vh}:${x0}:${y0}`, `pad=${W}:${H}:${Math.max(0, x)}:${Math.max(0, y)}:color=black@0`]) };
}

/** Step 13 and 15: opacity and gates. Changing ones are a grey picture per frame, multiplied into the alpha. */
function fade(g, item, p, w, h, W, H) {
  p = toStraight(g, p);
  if (item.steady && !item.gated) return seeThrough(g, p, item.frames[0].opacity);
  p = run(g, p, item.n);
  let grey;
  if (!item.gated) grey = g.add(g.grey(16, 16, item.n, (k) => Buffer.alloc(256, Math.round(item.frames[k].opacity * 255))), `scale=${w}:${h}:flags=neighbor`);
  else {
    // Fields that only change sideways or downwards need one row or column, so they
    // get every pixel. The others are drawn at half size.
    const used = new Set(item.frames.map((l) => l.gate?.field).filter(Boolean)); const only = (list) => [...used].every((x) => list.includes(x));
    const down = only(['up', 'down', 'splitV', 'blinds']); const across = only(['left', 'right', 'splitH']);
    const gw = down ? 2 : across ? W : even(W / 2); const gh = across ? 2 : down ? H : even(H / 2); const fields = new Map();
    grey = g.add(g.grey(gw, gh, item.n, (k) => {
      const { gate, opacity } = item.frames[k];
      if (!gate) return Buffer.alloc(gw * gh, Math.round(opacity * 255));
      if (!fields.has(gate.field)) fields.set(gate.field, rasterGate(gate.field, gw, gh, W / H));
      const field = fields.get(gate.field); const b = Buffer.alloc(gw * gh);
      for (let i = 0; i < b.length; i += 1) { const a = gateAlpha(field[i], gate.p); b[i] = Math.round((gate.inverse ? 1 - a : a) * opacity * 255); }
      return b;
    }), `scale=${w}:${h}:flags=${down || across || used.has('dissolve') ? 'neighbor' : 'bilinear'}`);
  }
  return { ...p, veil: true, at: g.add([p.at, g.add(grey, 'mergeplanes=0x00000000:gbrap')], 'blend=c0_mode=normal:c1_mode=normal:c2_mode=normal:c3_mode=multiply:shortest=1') };
}

// ── One item ───────────────────────────────────────────────────

/** Sizes to scale a picture to before placing it. */
function workSize(item, W, H) {
  let big = item.frames[0];
  for (const l of item.frames) if (l.w > big.w) big = l;
  // A picture zoomed far beyond the frame is worked on smaller and enlarged while placing.
  const k = Math.min(1, Math.sqrt((2.4 * W * H) / (big.w * big.h)), 8000 / big.w, 8000 / big.h);
  let w = Math.max(2, Math.round(big.w * k)); let h = Math.max(2, Math.round(big.h * k));
  // 854 x 480 is not quite 16:9. A picture that is meant to fill the frame does, without a line of background.
  if (item.fixed && item.fills && k === 1 && Math.abs(big.rotation % 360) < 0.01) { w = Math.max(w, W); h = Math.max(h, H); }
  return { w, h, exact: k === 1 };
}

/** A picture ready to lay over what is below: { at, x, y, full }. The planner has left out what is outside the frame. */
function picture(g, item, frames, W, H, alpha) {
  const { w, h, exact } = workSize(item, W, H);
  let p;
  if (item.clip.overlay) {
    p = { still: true, veil: true, pre: true, alpha: true, at: g.add(g.input(readUpload(item.file, 'png', ['-threads', '1'])), [`settb=1/${g.fps}`, 'setpts=0', 'format=gbrap', PRE, `scale=${w}:${h}:${GOOD}`, 'format=gbrap']) };
  } else {
    const { filters, scale, rgb } = shapeFilters(item, w, h, alpha);
    p = { ...frames, alpha };
    if (item.media.alpha) { p.veil = true; p.pre = true; p.at = g.add(p.at, ['format=gbrap', PRE, ...filters, scale, 'format=gbrap']); }
    else if (p.backwards) p.at = g.add(p.at, [...filters, `${scale}:out_color_matrix=bt709:out_range=tv`, 'format=yuv420p', 'reverse', 'setpts=N', `scale=${GOOD}:in_color_matrix=bt709:in_range=tv`, ...rgb]);
    else p.at = g.add(p.at, [...filters, scale, ...rgb]);
  }
  p = finish(g, item, p, w, h, H);
  const l = item.frames[0];
  const upright = item.fixed && exact && Math.abs(l.rotation % 360) < 0.01;
  let x = Math.round(l.cx - w / 2); let y = Math.round(l.cy - h / 2);
  if (upright && item.fills) { x = Math.max(Math.min(0, x), W - w); y = Math.max(Math.min(0, y), H - h); }      // no line left open by rounding
  if (!upright) return { ...fade(g, item, place(g, item, p, w, h, W, H), W, H, W, H), x: 0, y: 0, full: true };
  if (item.gated || item.covers || item.clip.blend !== 'normal') { return { ...fade(g, item, toCanvas(g, p, w, h, x, y, W, H), W, H, W, H), x: 0, y: 0, full: true }; }
  return { ...fade(g, item, p, w, h, W, H), x, y, full: x === 0 && y === 0 && w === W && h === H };
}

function backdrop(g, item, frames, W, H) {
  const { media: m, clip } = item;
  const cw = m.width * (1 - clip.crop.l - clip.crop.r); const ch = m.height * (1 - clip.crop.t - clip.crop.b);
  const sw = even(W / 8); const sh = even(H / 8); const k = Math.max(sw / cw, sh / ch);
  const { filters, scale, rgb } = shapeFilters(item, Math.max(sw, even(cw * k)), Math.max(sh, even(ch * k)), true);
  const light = f(BACKDROP.light);
  let p = { ...frames, alpha: true, veil: m.alpha, pre: m.alpha };
  p.at = g.add(p.at, [m.alpha && `format=gbrap,${PRE}`, ...filters, scale, ...rgb, p.backwards && 'reverse', p.backwards && 'setpts=N', `crop=${sw}:${sh}`, `gblur=sigma=${f(BACKDROP.blur * sh, 3)}:steps=2`, `colorchannelmixer=rr=${light}:gg=${light}:bb=${light}`]);
  p = fade(g, item, p, sw, sh, W, H);
  p.at = g.add(p.at, `scale=${W}:${H}:flags=bilinear`);
  return { ...p, x: 0, y: 0, full: true };
}

function cover(g, item, W, H) {
  let p = { still: true, alpha: true, at: g.colour([`color=c=${hex(item.color)}:s=16x16:r=${g.fps}`, 'format=gbrap', 'trim=end_frame=1']) };
  p = fade(g, item, p, 16, 16, W, H);
  p.at = g.add(p.at, `scale=${W}:${H}:flags=neighbor`);
  return { ...p, x: 0, y: 0, full: true };
}

// ── Step 16: everything together ───────────────────────────────

/** Moves an item to its place in the piece and says how an overlay should end it. */
function timing(g, item, p, N) {
  if (p.still) return { at: item.a ? g.add(p.at, `setpts=${item.a}`) : p.at, extra: `:eof_action=repeat${item.a + item.n < N ? `:enable='lt(n,${item.a + item.n})'` : ''}` };
  return { at: item.a ? g.add(p.at, `setpts=N+${item.a}`) : p.at, extra: ':eof_action=pass' };
}

function blendOver(g, item, base, p, N) {
  p = run(g, p, item.n);
  if (item.n < N) p.at = g.add(p.at, `tpad=start=${item.a}:stop=${N - item.a - item.n}:start_mode=add:stop_mode=add:color=black@0`);
  const [paint, veil] = g.add(p.at, 'split', 2);
  const colour = g.add(paint, 'mergeplanes=0x000102:gbrp');
  const mask = g.add(veil, 'mergeplanes=0x030303:gbrp');
  const [below, keep] = g.add(base, 'split', 2);
  // The base comes first: ffmpeg's "overlay" looks at its first input the way the
  // canvas mode of that name looks at the picture below.
  const mixed = g.add([below, colour], `blend=all_mode=${item.clip.blend}:shortest=1`);
  return g.add([keep, mixed, mask], 'maskedmerge');
}

/** Nothing but one plain video that fills the frame: no trip through RGB. */
const isPlain = (item, W, H) => item.kind === 'picture' && item.covers && item.fixed && item.media.kind === 'video' && !item.clip.overlay && item.clip.pixelate === 0 && !needsLut(item.clip)
  && ['blur', 'sharpen', 'vignette', 'grain'].every((k) => item.clip.color[k] === 0) && Math.abs(item.frames[0].rotation % 360) < 0.01
  && Math.abs(item.frames[0].w - W) < 1 && Math.abs(item.frames[0].h - H) < 1 && Math.abs(item.frames[0].cx - W / 2) < 0.6 && Math.abs(item.frames[0].cy - H / 2) < 0.6;

/** The command for one piece: { inputs, script, output label, files }. */
export function buildPiece({ piece, W, H, fps, background, dir, name, threads }) {
  const g = new Graph({ dir, name, fps, threads });
  const { items, n: N } = piece;
  const done = (at) => ({ inputs: g.inputs, script: `${g.lines.join(';\n')}\n`, out: at, files: g.files });

  if (items.length === 1 && isPlain(items[0], W, H)) {
    const p = sourceFrames(g, items[0], N);
    const { filters, scale } = shapeFilters(items[0], W, H, false);
    return done(g.add(run(g, p, N).at, [...filters, `${scale}:out_color_matrix=bt709:out_range=tv`, 'format=yuv420p', p.backwards && 'reverse', p.backwards && 'setpts=N', TAGS]));
  }

  // A picture and its own blurred backdrop read the file once.
  const read = new Map();
  const framesOf = (item) => {
    const twin = items.find((o) => o !== item && o.clip === item.clip && o.kind !== item.kind && o.a === item.a && o.n === item.n);
    if (!twin) return sourceFrames(g, item, item.n);
    if (!read.has(item.clip)) { const p = sourceFrames(g, item, item.n); read.set(item.clip, { p, two: g.add(p.at, 'split', 2) }); }
    const { p, two } = read.get(item.clip);
    return { ...p, at: two.shift() };
  };

  let base = null;
  for (const item of items) {
    const bottom = base === null && (item.covers || (item.kind === 'backdrop' && item.whole && item.steady && item.frames[0].opacity > 0.998));
    let p;
    if (item.kind === 'cover') p = cover(g, item, W, H);
    else if (item.kind === 'backdrop') p = backdrop(g, item, framesOf(item), W, H);
    else p = picture(g, item, item.clip.overlay ? null : framesOf(item), W, H, !(bottom && item.fixed && Math.abs(item.frames[0].rotation % 360) < 0.01 && workSize(item, W, H).exact));
    if (bottom && p.full) { p = run(g, p, N); base = p.alpha ? g.add(p.at, 'mergeplanes=0x000102:gbrp') : p.at; continue; }
    base ??= g.colour([`color=c=${hex(background.color)}:s=${W}x${H}:r=${fps}`, 'format=gbrp', `trim=end_frame=${N}`]);
    if (item.kind === 'picture' && item.clip.blend !== 'normal') { base = blendOver(g, item, base, p, N); continue; }
    const { at, extra } = timing(g, item, p, N);
    base = g.add([base, at], `overlay=x=${p.x}:y=${p.y}:eval=init:format=gbrp:alpha=straight${extra}`);
  }
  base ??= g.colour([`color=c=${hex(background.color)}:s=${W}x${H}:r=${fps}`, 'format=gbrp', `trim=end_frame=${N}`]);
  return done(g.add(base, TO_VIDEO));
}
