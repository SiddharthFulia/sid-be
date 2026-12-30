// How each kind of job is done with ffmpeg. The numbers in `o` were checked in
// kinds.js, everything else comes from ffprobe or from tables here. Everything
// must work with ffmpeg 4.4, which the server has.

import { LIMITS } from './config.js';
import { RUN } from '../editor/config.js';
import { AAC, BT709, bitrateOf } from '../editor/encode.js';
import { FileError } from '../editor/errors.js';
import { ffmpeg, readUpload } from '../editor/ffmpeg.js';
import { SCALE, TAGS, TURN, colorsIn, even, toSdr } from '../editor/prepare.js';
import { tempo } from '../editor/sound.js';
import { sizeOf } from '../editor/storage.js';

// ffmpeg's name for each result: how it is written, and how it is read again
const MUXERS = { mp4: 'mp4', mov: 'mov', mkv: 'matroska', webm: 'webm', gif: 'gif', mp3: 'mp3', wav: 'wav', m4a: 'mp4', ogg: 'ogg', flac: 'flac' };
export const DEMUXERS = { ...MUXERS, mp4: 'mov', m4a: 'mov', webm: 'matroska' };

const minutes = (s) => `${+(s / 60).toFixed(1)} minutes`;

// How long our server needs for a video, in seconds per pixel, from jobs timed
// on it (the test has them). A film is read once per pass.
const READ = 5e-9; const WRITE = { small: 8e-9, webm: 10.5e-9, best: 13e-9, passes: 13e-9 };
export const secondsFor = (way, read, write) => read * READ * (way === 'passes' ? 2 : 1) + write * WRITE[way];
const wrote = (ext) => ['-map_metadata', '-1', '-map_chapters', '-1', '-sn', '-dn', '-t', String(LIMITS.maxSeconds), ...(['mp4', 'mov', 'm4a'].includes(ext) ? ['-movflags', '+faststart'] : []), '-f', MUXERS[ext]];

// ── Sound ──────────────────────────────────────────────────────

/** Output options for sound alone. Lossless formats have no bitrate. */
function soundCodec(to, info, kbps = 192) {
  const codec = {
    mp3: ['-c:a', 'libmp3lame', '-b:a', `${kbps}k`],
    m4a: [...AAC, '-b:a', `${kbps}k`],
    ogg: ['-c:a', 'libvorbis', '-b:a', `${info.mono ? Math.min(kbps, 160) : kbps}k`],       // Vorbis takes no more for one channel
    wav: ['-c:a', 'pcm_s16le'],
    flac: ['-c:a', 'flac', '-sample_fmt', 's16'],
  }[to];
  return [...codec, '-ar', info.hz === 44100 ? '44100' : '48000', '-ac', info.mono ? '1' : '2'];
}

/** How loud a file is, in numbers the second run of loudnorm wants. */
async function measureLoudness(read, lufs, run) {
  const { errors } = await run([...read, '-af', `loudnorm=I=${lufs}:TP=-1.5:LRA=11:print_format=json`, '-v', 'info', '-nostats', '-f', 'null', '-'], 0, 0.45);
  let m = {};
  try { m = JSON.parse(errors.slice(errors.lastIndexOf('{'), errors.lastIndexOf('}') + 1)); } catch { /* the message below */ }
  const [i, tp, lra, thresh, offset] = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'].map((key) => (m[key] === undefined ? NaN : Number(m[key])));
  if (![i, tp, lra, thresh, offset].every(Number.isFinite)) throw new FileError('This sound is silent or too short, so its loudness can not be measured.');
  // A range at least as wide as the file's own keeps quiet parts quiet
  const range = Math.min(20, Math.max(11, Math.ceil(lra)));
  return `loudnorm=I=${lufs}:TP=-1.5:LRA=${range}:measured_I=${Math.min(0, i)}:measured_TP=${tp}:measured_LRA=${lra}:measured_thresh=${Math.min(0, thresh)}:offset=${offset}:linear=true`;
}

async function sound(kind, o, { facts, format, source, seconds, target, run }) {
  if (!facts.hasAudio) throw new FileError('There is no sound in this file.');
  const { info } = facts;
  const read = [...readUpload(source, format), '-vn', '-map', `0:${info.audioIndex}`];
  let ext = o.to; let filters = []; let length = seconds; let done = 0;
  if (kind === 'audio-tempo') {
    ext = { wav: 'wav', flac: 'flac', ogg: 'ogg', mp4: 'm4a' }[format] || 'mp3';
    length = seconds / o.tempo;
    if (length > LIMITS.maxSeconds + 1) throw new FileError(`The result would be ${minutes(length)} long. The limit is ${minutes(LIMITS.maxSeconds)}.`, 'TOO_LONG');
    // Played faster or slower the pitch changes too; atempo then puts the speed right.
    const pitch = 2 ** (o.semitones / 12);
    filters = ['aresample=48000', ...(o.semitones ? [`asetrate=${Math.round(48000 * pitch)}`, 'aresample=48000'] : []), ...tempo(o.tempo / pitch)];
  }
  if (kind === 'audio-normalize') { filters = [await measureLoudness(read, o.lufs, run)]; done = 0.45; }
  await run([...read, ...(filters.length ? ['-af', filters.join(',')] : []), ...soundCodec(ext, info, o.kbps), ...wrote(ext), target], done, 1, length);
  return { ext, seconds: length };
}

// ── Picture ────────────────────────────────────────────────────

const X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-pix_fmt', 'yuv420p', ...BT709];
const VP9 = ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '7', '-row-mt', '1', '-tile-columns', '1', '-pix_fmt', 'yuv420p', ...BT709];
// How much smaller: quality for x264, and the most it may use of the source's bitrate
const LEVELS = { small: { crf: 31, share: 0.35, kbps: 96 }, medium: { crf: 27, share: 0.55, kbps: 128 }, high: { crf: 23, share: 0.8, kbps: 160 } };
const SHORT_SIDES = [1080, 720, 480, 360, 240];

/** Sizes with the shorter side at `short`, never larger than the source. */
function fit({ width, height }, short) {
  const k = Math.min(1, short / Math.min(width, height));
  return { width: even(width * k), height: even(height * k) };
}
/** ffmpeg turns the picture upright by itself; this gives it its size and ordinary colours. */
function paint(info, { width, height }) {
  const hdr = toSdr(info);
  return [hdr ? `scale=${width}:${height}:flags=bicubic,format=yuv420p10le,${hdr}` : `scale=${width}:${height}:${SCALE}:${colorsIn(info)}:out_color_matrix=bt709:out_range=tv`, 'setsar=1', 'format=yuv420p', TAGS];
}

/** The chosen part: its length, input options, and filters for picture and sound. */
function part({ from = 0, to = Infinity }, seconds, format) {
  if (from >= seconds) throw new FileError(`This video is ${+seconds.toFixed(1)} seconds long, so there is nothing at ${from} seconds.`);
  const length = Math.min(to, seconds) - from;
  // These formats have an index to jump with. The others are read from the start, or the first frames would be missing.
  if (!from || format === 'mp4' || format === 'mkv') return { length, before: ['-ss', from.toFixed(3), '-t', length.toFixed(3)], picture: [], sound: [] };
  const start = from.toFixed(3);
  return { length, before: ['-t', (from + length).toFixed(3)], picture: [`trim=start=${start}`, `setpts=PTS-${start}/TB`], sound: [`atrim=start=${start}`, `asetpts=PTS-${start}/TB`] };
}

function cropped({ x, y, w, h }, { width, height, info }) {
  if (x + w > width || y + h > height) throw new FileError(`The part to keep reaches over the edge. This video is ${width} x ${height}.`);
  const size = { width: w - (w % 2), height: h - (h % 2) };
  return { size, filters: [...(info.sar !== 1 ? [`scale=${width}:${height}`, 'setsar=1'] : []), `crop=${size.width}:${size.height}:${x}:${y}`] };
}
function resized({ width, height }, facts) {
  const size = { width: even(width || (height * facts.width) / facts.height), height: even(height || (width * facts.height) / facts.width) };
  if (Math.max(size.width, size.height) > 3840 || Math.min(size.width, size.height) < 16) throw new FileError(`That would make a video of ${size.width} x ${size.height}. The sides can be 16 to 3840.`);
  return size;
}

async function gif(o, { facts, format, source, seconds, target, dir, run }) {
  const cut = part(o, seconds, format);
  if (cut.length > LIMITS.gifSeconds + 0.05) throw new FileError(`A GIF can be ${LIMITS.gifSeconds} seconds long. Choose a shorter part.`, 'TOO_LONG');
  const read = readUpload(source, format, cut.before);
  const width = even(Math.min(o.width, facts.width)); const height = even((width * facts.height) / facts.width);
  const look = [...cut.picture, `fps=${o.fps}`, ...paint(facts.info, { width, height })].join(',');
  await run([...read, '-map', `0:${facts.info.index}`, '-vf', `${look},palettegen=stats_mode=diff`, '-frames:v', '1', '-f', 'image2', '-update', '1', `${dir}/palette.png`], 0, 0.3);
  await run([...read, '-protocol_whitelist', 'file', '-f', 'png_pipe', '-i', `file:${dir}/palette.png`, '-lavfi', `[0:${facts.info.index}]${look}[v];[v][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', '-f', 'gif', target], 0.3, 1, cut.length);
  return { ext: 'gif', seconds: cut.length };
}

async function video(kind, o, job) {
  const { facts, format, source, seconds, bytes, target, dir, run } = job;
  if (facts.kind !== 'video') throw new FileError('There is no picture in this file.');
  if (kind === 'video-gif') return gif(o, job);
  if (kind === 'video-mute' && !facts.hasAudio) throw new FileError('This video has no sound, so there is nothing to take away.');
  const { info } = facts;
  const ext = kind === 'video-convert' ? o.to : 'mp4';
  const cut = kind === 'video-trim' ? part(o, seconds, format) : { length: seconds, before: [], picture: [], sound: [] };
  const hears = facts.hasAudio && kind !== 'video-mute';

  let size = { width: even(facts.width), height: even(facts.height) };
  let { fps } = facts; let { length } = cut;
  const filters = [...cut.picture, info.guessed && `fps=${info.rate}`];
  const audio = [...cut.sound, 'aresample=48000:async=1:first_pts=0'];
  if (kind === 'video-crop') { const c = cropped(o, facts); size = c.size; filters.push(...c.filters); }
  if (kind === 'video-resize') size = resized(o, facts);
  if (kind === 'video-rotate') {
    filters.push(TURN[o.turn], { h: 'hflip', v: 'vflip' }[o.flip]);
    if (o.turn % 180) size = { width: size.height, height: size.width };
  }
  if (kind === 'video-speed') {
    length = seconds / o.speed; fps *= o.speed;
    if (length > LIMITS.maxSeconds + 1) throw new FileError(`The result would be ${minutes(length)} long. The limit is ${minutes(LIMITS.maxSeconds)}.`, 'TOO_LONG');
    filters.push(`setpts=PTS/${o.speed}`);
    if (fps > 60.5) { fps = 60; filters.push('fps=60'); }
    audio.push(...(o.keepPitch ? tempo(o.speed) : [`asetrate=${Math.round(48000 * o.speed)}`, 'aresample=48000']));
  }

  // The most that fits the limit for results, whatever the picture asks for
  const cap = (s) => Math.min(bitrateOf('mp4', 'best', s, fps), (LIMITS.maxResultBytes * 8 * 0.9) / length) - 192_000;
  const sourceRate = (bytes * 8) / seconds;
  let kbps = 192; let goal = null; let quality = { crf: 20, max: cap(size) };
  if (o.level) {
    const level = LEVELS[o.level];
    size = fit(facts, o.height || Infinity); kbps = level.kbps;
    quality = { crf: level.crf, max: Math.max(100_000, Math.min(cap(size), sourceRate * level.share)) };
  }
  if (o.targetMb) {
    goal = o.targetMb * 1e6;
    const total = (goal * 8 * 0.95) / length;
    kbps = total > 1_000_000 ? 128 : total > 300_000 ? 64 : 32;
    const rate = Math.min(total - (hears ? kbps * 1000 : 0), sourceRate);
    if (rate < 40_000) throw new FileError(`${o.targetMb} MB is too small for ${minutes(length)} of video. Allow at least ${Math.ceil((length * 80_000) / 8 / 1e6 / 0.95)} MB.`);
    // Fewer pixels look better than many bad ones
    const short = [Infinity, ...SHORT_SIDES].find((s) => { const f = fit(facts, s); return rate / (f.width * f.height * fps) >= 0.045; }) || SHORT_SIDES.at(-1);
    size = fit(facts, short); quality = { rate };
  }

  const readable = readUpload(source, format, ['-threads', String(RUN.threads), ...cut.before]);
  const pick = ['-map', `0:${info.index}`, ...(hears ? ['-map', `0:${info.audioIndex}`] : [])];
  const speech = !hears ? ['-an'] : ['-af', audio.join(','), ...(ext === 'webm' ? ['-c:a', 'libopus', '-b:a', '128k'] : [...AAC, '-b:a', `${kbps}k`]), '-ar', '48000', '-ac', info.mono ? '1' : '2'];

  // An ordinary MP4 picture only has to move to its new file. A turned one is left out, because not every file type can say "turn me".
  const same = ['video-convert', 'video-mute'].includes(kind) && ['mp4', 'mov'].includes(ext) && ['mp4', 'mkv'].includes(format) && info.codec === 'h264' && info.pixels === 'yuv420p' && !facts.rotation && info.sar === 1;
  if (same) {
    await run([...readable, ...pick, '-c:v', 'copy', ...speech, ...wrote(ext), target], 0, 1, length);
    return { ext, seconds: length };
  }

  const way = ext === 'webm' ? 'webm' : goal ? 'passes' : o.level ? 'small' : 'best';
  const work = secondsFor(way, info.codedWidth * info.codedHeight * facts.fps * cut.length, size.width * size.height * fps * length);
  if (work > LIMITS.workSeconds) throw new FileError(`This video would keep our server busy for about ${Math.round(work / 60)} minutes, and ${Math.round(LIMITS.workSeconds / 60)} is the most. Use a shorter part, or make it smaller first.`, 'TOO_LARGE');

  const picture = ['-vf', [...filters, ...paint(info, size)].filter(Boolean).join(','), '-g', String(Math.max(2, Math.round(fps * 2))), '-threads', String(RUN.threads)];
  const encode = ({ crf, max, rate }) => {
    const [top, codec] = [Math.round(max ?? rate * 1.5), ext === 'webm' ? VP9 : X264];
    if (rate) return [...codec, '-b:v', String(Math.round(rate)), '-maxrate', String(top), '-bufsize', String(top * 2)];
    return ext === 'webm' ? [...codec, '-crf', '32', '-b:v', String(top)] : [...codec, '-crf', String(crf), '-maxrate', String(top), '-bufsize', String(top * 2)];
  };
  const write = (q, from, more = []) => run([...readable, ...pick, ...picture, ...encode(q), ...more, ...speech, ...wrote(ext), target], from, 1, length);
  if (!goal) await write(quality, 0);
  else {
    // Two runs meet a size much better than one. A third only if it still came out too large.
    const log = (n) => ['-pass', String(n), '-passlogfile', `${dir}/pass`];
    await run([...readable, '-map', `0:${info.index}`, ...picture, ...encode(quality), ...log(1), '-an', '-t', String(LIMITS.maxSeconds), '-f', 'null', '-'], 0, 0.4, length);
    await write(quality, 0.4, log(2));
    if (sizeOf(target) > goal) await write({ rate: quality.rate * (goal / sizeOf(target)) * 0.93 }, 0.4, log(2));
    if (sizeOf(target) > goal) throw new FileError(`This video does not fit into ${o.targetMb} MB. Allow a little more, or cut it shorter.`);
  }
  return { ext, seconds: length };
}

/**
 * Does a job and gives { ext, seconds } of what is in `job.target`.
 * job.run(args, from, to, seconds) runs ffmpeg as the stretch from..to of the progress bar.
 */
export const make = (kind, options, job) => (kind.startsWith('video-') ? video : sound)(kind, options, job);

/** Recordings made in a browser don't say how long they are: read once, without decoding. */
export async function lengthOf(source, format, options) {
  let seconds = 0;
  await ffmpeg([...readUpload(source, format), '-map', '0:V:0?', '-map', '0:a:0?', '-c', 'copy', '-f', 'null', '-'], { ...options, onProgress: (p) => { seconds = Math.max(seconds, p.seconds); } });
  return seconds;
}
