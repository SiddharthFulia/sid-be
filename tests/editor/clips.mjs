// Small clips made with ffmpeg. The pictures are the chart of reference.mjs, so
// every pixel of every frame is known.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chart } from './reference.mjs';

const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';
export function run(args, input) {
  const r = spawnSync(FFMPEG, ['-v', 'error', '-y', ...args], { input, maxBuffer: 2 ** 30 });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.join(' ')}\n${r.stderr}`);
  return r.stdout;
}
export const probe = (file) => JSON.parse(spawnSync(FFPROBE, ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file]).stdout);

const pixels = (w, h, n, draw) => {
  const b = Buffer.alloc(w * h * 3);
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) for (const v of draw((x + 0.5) / w, (y + 0.5) / h, n)) b[i++] = Math.round(v * 255);
  return b;
};
const bt709 = (sar) => ['-vf', `scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709,setsar=${sar}`];

/** A chart video. tone: Hz of its sound, 0 for none. sar: shape of a pixel. */
export function video(file, { w = 640, h = 360, fps = 30, seconds = 3, tone = 440, draw = chart, codec = ['-c:v', 'libx264', '-crf', '6', '-preset', 'veryfast', '-g', '20'], more = [], sar = '1' } = {}) {
  const frames = Buffer.concat(Array.from({ length: Math.round(seconds * fps) }, (_, n) => pixels(w, h, n, draw)));
  run(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', ...(tone ? ['-f', 'lavfi', '-i', `sine=${tone}:r=48000:d=${seconds}`, '-c:a', /webm$/.test(file) ? 'libopus' : 'aac', '-b:a', '160k'] : []), ...bt709(sar), ...codec, '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', ...more, file], frames);
  return file;
}
/**
 * Marks an MP4 the way a phone does: stored lying down, "turn me" in its header.
 * Written by hand, because the ffmpeg option for it is new in 6.0.
 */
export function turned(from, to, clockwise, w, h) {
  const b = fs.readFileSync(from); const at = b.indexOf('tkhd'); const matrix = at + 4 + (b[at + 4] ? 52 : 40);
  const [a, c, x, y] = { 90: [0, 1, h, 0], 180: [-1, 0, w, h], 270: [0, -1, 0, w] }[clockwise];
  [a, c, 0, -c, a, 0, x, y].forEach((v, i) => b.writeInt32BE(v * 65536, matrix + i * 4));
  fs.writeFileSync(to, b); return to;
}
export function photo(file, { w = 800, h = 600, draw = chart, alpha } = {}) {
  if (!alpha) run(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', ...(/jpg$/.test(file) ? ['-q:v', '1', '-pix_fmt', 'yuvj444p'] : []), file], pixels(w, h, -1, draw));
  else {
    const b = Buffer.alloc(w * h * 4);
    for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const [u, v] = [(x + 0.5) / w, (y + 0.5) / h]; for (const q of [...draw(u, v), alpha(u, v)]) b[i++] = Math.round(q * 255); }
    run(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', file], b);
  }
  return file;
}
export const sound = (file, filter, seconds, more = []) => { run(['-f', 'lavfi', '-i', `${filter}:d=${seconds}`, ...more, file]); return file; };

/** A WebM like Chrome records it: frames come a little unevenly, and neither length nor frame rate is in the file. */
export function recorded(file, { w = 160, h = 120, seconds = 3 } = {}) {
  const b = run(['-f', 'lavfi', '-i', `testsrc=s=${w}x${h}:r=30:d=${seconds}`, '-f', 'lavfi', '-i', `sine=440:r=48000:d=${seconds}`, '-vf', 'settb=1/1000,setpts=PTS+floor(random(7)*12)', '-vsync', '0', '-enc_time_base:v', '1:1000', '-c:v', 'libvpx', '-b:v', '300k', '-c:a', 'libopus', '-f', 'webm', '-']);
  // DefaultDuration (23E383, 4 bytes) becomes a Void element of the same size
  for (let i = b.indexOf('23e38384', 'hex'); i > 0; i = b.indexOf('23e38384', i, 'hex')) b.set([0xec, 0x86], i);
  fs.writeFileSync(file, b);
  return file;
}

/** Frames of a finished export as rgb24: { [n]: Buffer }. */
export function framesOf(file, list) {
  const out = path.join(path.dirname(file), `frames-${process.pid}-${Math.floor(Math.random() * 1e9)}.raw`);
  run(['-i', file, '-vf', `select='${[...list].sort((a, b) => a - b).map((n) => `eq(n,${n})`).join('+')}',format=rgb24`, '-vsync', '0', '-f', 'rawvideo', out]);
  const all = fs.readFileSync(out); fs.rmSync(out);
  const size = all.length / list.length;
  return Object.fromEntries([...list].sort((a, b) => a - b).map((n, i) => [n, all.subarray(i * size, (i + 1) * size)]));
}
/** Mono samples at 48 kHz. */
export const samplesOf = (file, channel = null) => { const b = run(['-i', file, '-af', channel === null ? 'aformat=channel_layouts=stereo,pan=mono|c0=0.5*c0+0.5*c1' : `pan=mono|c0=c${channel}`, '-ar', '48000', '-f', 'f32le', '-']); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4))); };
export const loudness = (s, from, to) => { let q = 0; const [a, b] = [Math.round(from * 48000), Math.min(s.length, Math.round(to * 48000))]; for (let i = a; i < b; i += 1) q += s[i] * s[i]; return Math.sqrt(q / Math.max(1, b - a)); };
/** The pitch between two moments, from zero crossings. */
export const pitch = (s, from, to) => { let n = 0; const [a, b] = [Math.round(from * 48000), Math.round(to * 48000)]; for (let i = a + 1; i < b; i += 1) if (s[i - 1] < 0 && s[i] >= 0) n += 1; return n / (to - from); };
