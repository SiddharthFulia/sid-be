// The sound of an export. ffmpeg only decodes; cutting, volume, fades, keys, bass
// and treble, pan and ducking are worked out here with the functions of spec.js,
// the same ones the page plays with. It goes through the timeline once in steps of
// 5 ms and holds a few blocks at a time, however long the export is.

import fs from 'fs';
import path from 'path';
import { ffmpeg, readOwn } from './ffmpeg.js';
import { madePath } from './media.js';

export const RATE = 48000;

/** Tempo steps ffmpeg can do well: each between a half and double. */
function tempo(speed) {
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
