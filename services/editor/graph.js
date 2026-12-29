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
const all = (p, mode) => (p.alpha ? `blend=c0_mode=${mode}:c1_mode=${mode}:c2_mode=${mode}:c3_mode=normal` : `blend=all_mode=${mode}`);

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
