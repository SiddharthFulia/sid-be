// The sound of an export. ffmpeg only decodes; cutting, volume, fades, keys, bass
// and treble, pan and ducking are worked out here with the functions of spec.js,
// the same ones the page plays with. It goes through the timeline once in steps of
// 5 ms and holds a few blocks at a time, however long the export is.

import fs from 'fs';
import path from 'path';
import { clipGain, soundsOf, duckCurve, panGains, shelf, PEAK_RATE } from './spec.js';
import { ffmpeg, readOwn } from './ffmpeg.js';
import { madePath } from './media.js';
import { readPeaks, cleanSound } from './prepare.js';

export const RATE = 48000;
const BLOCK = RATE / 200;              // 5 ms: gains are straight lines inside it
const CEILING = 0.98;

/** Tempo steps ffmpeg can do well: each between a half and double. */
export function tempo(speed) {
  const out = []; let s = speed;
  while (s > 2) { out.push(2); s /= 2; }
  while (s < 0.5) { out.push(0.5); s /= 0.5; }
  if (Math.abs(s - 1) > 1e-6) out.push(s);
  return out.map((v) => `atempo=${v.toFixed(6)}`);
}

/** Stereo samples of one clip, block by block, in the order they are heard. */
class Reader {
  constructor(sound, first, frames, dir, options) { Object.assign(this, { sound, first, frames, dir, options }); this.queue = []; this.queued = 0; this.ended = false; this.done = 0; this.wake = null; this.resume = null; this.error = null; }

  source() { const m = this.sound.media; return this.sound.clip.denoise ? madePath(m, 'clean') : madePath(m, 'proxy'); }

  async start() {
    const { clip } = this.sound; const seconds = this.frames / RATE;
    const skipped = this.first / RATE;                                   // the export may begin inside the clip
    const from = clip.reverse ? clip.out - (skipped + seconds) * clip.speed : clip.in + skipped * clip.speed;
    const lead = Math.max(0, -from);                                     // only when playing backwards past the beginning
    const args = [...readOwn(this.source(), 'mov', from > 0 ? ['-ss', from.toFixed(6)] : []), '-vn', '-map', '0:a:0', '-af', [...tempo(clip.speed), `aresample=${RATE}`].join(','), '-t', Math.max(0.001, seconds - lead / clip.speed).toFixed(6), '-f', 'f32le', '-ac', '2', '-ar', String(RATE), 'pipe:1'];
    if (clip.reverse) {
      // Decode the part forwards to disk and read it from its end.
      this.file = path.join(this.dir, `back-${this.sound.s}-${this.sound.track}.raw`);
      const out = fs.openSync(this.file, 'w');
      try { await ffmpeg(args, { ...this.options, onData: (d) => { fs.writeSync(out, d); } }); } finally { fs.closeSync(out); }
      this.fd = fs.openSync(this.file, 'r');
      this.have = Math.floor(fs.fstatSync(this.fd).size / 8);
      this.want = Math.round((seconds - lead / clip.speed) * RATE);
      return;
    }
    this.stop = null; let rest = null;
    this.running = ffmpeg(args, {
      ...this.options,
      check: () => { this.options.check(); if (this.stop) throw this.stop; },
      onData: (d) => {
        const b = rest ? Buffer.concat([rest, d]) : d; const whole = b.length - (b.length % 8);
        rest = whole < b.length ? Buffer.from(b.subarray(whole)) : null;
        if (whole) { this.queue.push(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + whole))); this.queued += whole / 8; }
        this.wake?.(); this.wake = null;
        // Far enough ahead: let ffmpeg wait until the mixer has caught up.
        if (this.queued > RATE) return new Promise((r) => { this.resume = r; });
        return undefined;
      },
    }).catch((err) => { if (!this.stop) this.error = err; }).finally(() => { this.ended = true; this.wake?.(); this.wake = null; });
  }

  /** The next n frames as [left, right, left, ...], silence after the end. */
  async read(n) {
    const out = new Float32Array(n * 2);
    if (this.fd !== undefined) {
      // Position 0 of what is heard is the last sample of the decoded part.
      const top = this.want - this.done; const lo = Math.max(0, top - n); const count = Math.min(this.have, top) - lo;
      if (count > 0) {
        const b = Buffer.alloc(count * 8); fs.readSync(this.fd, b, 0, b.length, lo * 8);
        for (let i = 0; i < count; i += 1) { const at = top - 1 - (lo + i); out[at * 2] = b.readFloatLE(i * 8); out[at * 2 + 1] = b.readFloatLE(i * 8 + 4); }
      }
      this.done += n;
      return out;
    }
    while (this.queued < n && !this.ended) {
      this.resume?.(); this.resume = null;
      await new Promise((r) => { this.wake = r; if (this.ended || this.queued >= n) r(); });
    }
    if (this.error) throw this.error;
    let filled = 0;
    while (filled < n && this.queue.length) {
      const head = this.queue[0]; const take = Math.min(n - filled, head.length / 2);
      out.set(head.subarray(0, take * 2), filled * 2);
      if (take * 2 === head.length) this.queue.shift(); else this.queue[0] = head.subarray(take * 2);
      filled += take; this.queued -= take;
    }
    if (this.queued < RATE / 2) { this.resume?.(); this.resume = null; }
    return out;
  }

  async close() {
    if (this.fd !== undefined) { fs.closeSync(this.fd); fs.rmSync(this.file, { force: true }); return; }
    this.stop = new Error('not needed any more');
    this.resume?.(); this.queue = []; this.queued = -Infinity;
    await this.running;
  }
}

/** Bass, treble and pan of one clip, with the memory the filters need. */
function shaper(clip) {
  const filters = [];
  if (clip.eq.bass) filters.push(shelf('bass', clip.eq.bass, RATE));
  if (clip.eq.treble) filters.push(shelf('treble', clip.eq.treble, RATE));
  const pan = clip.pan ? panGains(clip.pan) : null;
  if (!filters.length && !pan) return null;
  const state = filters.map(() => new Float64Array(8));
  return (b) => {
    filters.forEach(([b0, b1, b2, a1, a2], k) => {
      const z = state[k];
      for (let i = 0; i < b.length; i += 2) for (let c = 0; c < 2; c += 1) {
        const o = c * 4; const x = b[i + c];
        const y = b0 * x + b1 * z[o] + b2 * z[o + 1] - a1 * z[o + 2] - a2 * z[o + 3];
        z[o + 1] = z[o]; z[o] = x; z[o + 3] = z[o + 2]; z[o + 2] = y;
        b[i + c] = y;
      }
    });
    if (pan) for (let i = 0; i < b.length; i += 2) { const l = b[i]; const r = b[i + 1]; b[i] = l * pan[0] + r * pan[2]; b[i + 1] = l * pan[1] + r * pan[3]; }
  };
}

/**
 * Mixes a stretch of the timeline into `file` as 16 bit stereo at 48 kHz.
 * Returns the number of sample frames, or 0 when nothing is heard.
 */
export async function mixSound(tl, fromSec, toSec, file, options) {
  const first = Math.round(fromSec * RATE); const total = Math.round(toSec * RATE) - first;
  const sounds = soundsOf(tl).map((s) => ({ ...s, start: Math.round(s.from * RATE) - first, end: Math.round(s.to * RATE) - first })).filter((s) => s.start < total && s.end > 0).sort((a, b) => a.start - b.start);
  if (!sounds.length) return 0;

  for (const s of sounds) if (s.clip.denoise && !fs.existsSync(madePath(s.media, 'clean'))) await cleanSound(s.media, { ...options, progress: () => {} });
  let duck = null;
  if (sounds.some((s) => s.clip.duck)) {
    const peaks = {};
    for (const s of soundsOf(tl)) peaks[s.clip.mediaId] ??= readPeaks(s.media);
    duck = duckCurve(tl, peaks);
  }
  const duckAt = (t) => { const x = Math.min(duck.length - 1, Math.max(0, t * PEAK_RATE)); const i = Math.floor(x); return duck[i] + ((duck[i + 1] ?? duck[i]) - duck[i]) * (x - i); };

  const dir = path.dirname(file); const part = `${file}.part`;
  const out = fs.openSync(part, 'w');
  const open = new Set(); let next = 0;
  // Loud spots are turned down just before they come, never clipped: a block is
  // written once the one after it is known.
  let held = null; let heldNeed = 1; let gain = 1;
  const write = (block, need, after) => {
    const goal = Math.min(need, after, gain + 0.02); const b = Buffer.allocUnsafe(block.length * 2); const n = block.length / 2;
    const start = Math.min(gain, need);
    for (let i = 0; i < n; i += 1) {
      const k = start + ((goal - start) * i) / n;
      for (let c = 0; c < 2; c += 1) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(block[i * 2 + c] * k * 32767))), (i * 2 + c) * 2);
    }
    gain = goal;
    fs.writeSync(out, b);
  };
  try {
    for (let at = 0; at < total; at += BLOCK) {
      const n = Math.min(BLOCK, total - at);
      while (next < sounds.length && sounds[next].start < at + n) {
        const s = sounds[next]; next += 1;
        const begin = Math.max(0, s.start); const reader = new Reader(s, begin - s.start, Math.min(s.end, total) - begin, dir, options);
        await reader.start();
        open.add({ s, reader, begin, end: Math.min(s.end, total), shape: shaper(s.clip) });
      }
      const block = new Float32Array(n * 2);
      for (const o of [...open]) {
        const a = Math.max(at, o.begin); const b = Math.min(at + n, o.end);
        if (b > a) {
          const data = await o.reader.read(b - a); o.shape?.(data);
          const level = (pos) => { const t = (pos - o.s.start) / RATE; return clipGain(o.s.clip, t, o.s.length) * o.s.trackVolume * (o.s.clip.duck ? duckAt((pos + first) / RATE) : 1); };
          const g0 = level(a); const g1 = level(b); const count = b - a; const offset = (a - at) * 2;
          for (let i = 0; i < count; i += 1) { const g = g0 + ((g1 - g0) * i) / count; block[offset + i * 2] += data[i * 2] * g; block[offset + i * 2 + 1] += data[i * 2 + 1] * g; }
        }
        if (at + n >= o.end) { open.delete(o); await o.reader.close(); }
      }
      let top = 0;
      for (const v of block) { const x = v < 0 ? -v : v; if (x > top) top = x; }
      const need = top > CEILING ? CEILING / top : 1;
      if (held) write(held, heldNeed, need);
      held = block; heldNeed = need;
      if (at % (BLOCK * 200) === 0) { options.check(); options.progress(at / total); await new Promise((r) => { setImmediate(r); }); }
    }
    write(held, heldNeed, 1);
  } finally {
    fs.closeSync(out);
    for (const o of open) await o.reader.close().catch(() => {});
  }
  fs.renameSync(part, file);
  return total;
}
