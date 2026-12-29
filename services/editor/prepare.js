// Getting an upload ready: find out what it is, refuse what would hurt, then make
// the files the page works with (preview copy, poster, thumbnails, peaks).

import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { LIMITS, RUN } from './config.js';
import { FileError } from './errors.js';
import { FORMATS, pictureInfo } from './sniff.js';
import { ffmpeg, probe, readUpload, readOwn, hasFilter } from './ffmpeg.js';
import { mediaDir, dirBytes, sizeOf } from './storage.js';
import { sourcePath, madePath } from './media.js';
import { PEAK_RATE } from './spec.js';
import { BT709, AAC } from './encode.js';

export const SCALE = 'flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp';
export const TAGS = 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';
// JPEG files have their own idea of colour, whatever the video had.
const JPEG = 'out_color_matrix=bt601:out_range=pc,format=yuvj420p';
const ratio = (text) => { const m = /^(\d+)[/:](\d+)$/.exec(text || ''); return m && Number(m[2]) ? Number(m[1]) / Number(m[2]) : 0; };
export const even = (v) => Math.max(2, Math.round(v / 2) * 2);

/** Filters that turn a stored picture upright. ffmpeg's own turning is off, it differs between versions. */
export const TURN = { 0: '', 90: 'transpose=clock', 180: 'hflip,vflip', 270: 'transpose=cclock' };
const EXIF = { 1: '', 2: 'hflip', 3: 'hflip,vflip', 4: 'vflip', 5: 'transpose=cclock_flip', 6: 'transpose=clock', 7: 'transpose=clock_flip', 8: 'transpose=cclock' };

/**
 * Scale filter options that read a source's colours the way players do and give
 * bt709. Untagged files count as bt601 when small, bt709 from 720p up.
 */
export function colorsIn(info) {
  const matrix = /^bt2020/.test(info.space) ? 'bt2020' : /^(smpte170m|bt470bg|smpte240m|fcc)$/.test(info.space) ? 'bt601' : info.space === 'bt709' ? 'bt709' : info.codedHeight > 576 || info.codedWidth >= 1280 ? 'bt709' : 'bt601';
  return `in_color_matrix=${matrix}:in_range=${info.range === 'pc' ? 'pc' : 'tv'}`;
}
/** HDR (HLG or PQ) to ordinary colours, when this ffmpeg can do it. '' otherwise. */
export function toSdr(info) {
  if (!['smpte2084', 'arib-std-b67'].includes(info.transfer) || !hasFilter('zscale') || !hasFilter('tonemap')) return '';
  return `zscale=tin=${info.transfer}:pin=bt2020:min=bt2020nc:rin=tv:t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,${TAGS}`;
}

// ── What is it? ────────────────────────────────────────────────

function readVideo(v, seconds) {
  const turn = Number(v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? -(v.tags?.rotate ?? 0)) || 0;
  const rotation = (((Math.round(-turn / 90) * 90) % 360) + 360) % 360;
  // What a browser records doesn't say how fast it is. ffprobe then gives the clock
  // of the file, 1000 a second, which is taken for 30.
  const guess = ratio(v.r_frame_rate) > LIMITS.videoFps ? '30/1' : v.r_frame_rate;
  const rate = ratio(v.avg_frame_rate) ? v.avg_frame_rate : guess;
  const fps = ratio(rate);
  const guessed = rate !== v.avg_frame_rate && rate !== v.r_frame_rate;
  const codedWidth = v.width; const codedHeight = v.height;
  if (!(codedWidth > 0 && codedHeight > 0)) throw new FileError('This video has no readable picture.');
  if (Math.max(codedWidth, codedHeight) > LIMITS.videoSide || codedWidth * codedHeight > LIMITS.videoPixels) throw new FileError(`This video is ${codedWidth} x ${codedHeight}. The largest size is 4K.`, 'TOO_LARGE');
  if (!(fps > 0)) throw new FileError('This video has no frame rate, so it can not be cut.');
  if (fps > LIMITS.videoFps + 0.5) throw new FileError(`This video has ${Math.round(fps)} frames per second. The limit is ${LIMITS.videoFps}.`, 'TOO_LARGE');
  if (codedWidth * codedHeight * fps * seconds > LIMITS.videoWork) throw new FileError('This video is too heavy for the server. Use a shorter part, or save it at 1080p first.', 'TOO_LARGE');
  // Anamorphic video: pixels that are not square.
  const sar = ratio(v.sample_aspect_ratio) || 1;
  const wide = sar > 0.2 && sar < 5 ? Math.round(codedWidth * sar) : codedWidth;
  const [width, height] = rotation % 180 ? [codedHeight, wide] : [wide, codedHeight];
  const range = v.color_range === 'pc' || /^yuvj/.test(v.pix_fmt || '') ? 'pc' : 'tv';
  return { width, height, fps, rotation, info: { index: v.index, codec: v.codec_name, codedWidth, codedHeight, sar: wide / codedWidth, space: v.color_space || '', transfer: v.color_transfer || '', range, veil: /^(yuva|gbrap|rgba|bgra|argb|abgr|pal8|ya)/.test(v.pix_fmt || ''), rate, guessed, pixels: v.pix_fmt } };
}

/** Everything about a source, or a FileError with a plain reason. */
export async function inspect(file, format, options, maxSec = LIMITS.maxMediaSec) {
  if (FORMATS[format].image) {
    const head = Buffer.alloc(Math.min(sizeOf(file), 1024 * 1024));
    const handle = await fs.promises.open(file, 'r');
    try { await handle.read(head, 0, head.length, 0); } finally { await handle.close(); }
    const p = pictureInfo(format, head);
    if (!p || !p.width || !p.height) throw new FileError('This picture can not be read. It may be damaged.');
    if (Math.max(p.width, p.height) > LIMITS.imageSide || p.width * p.height > LIMITS.imagePixels) throw new FileError(`This picture is ${p.width} x ${p.height}. The limit is ${LIMITS.imagePixels / 1e6} megapixels.`, 'TOO_LARGE');
    if (format !== 'gif') {
      if (p.animated) throw new FileError('Animated PNG and WebP pictures are not supported. Use a GIF or a video.', 'UNSUPPORTED');
      const turned = p.orientation > 4;
      return { kind: 'image', width: turned ? p.height : p.width, height: turned ? p.width : p.height, fps: null, durationSec: null, hasAudio: false, alpha: p.alpha, rotation: 0, info: { orientation: p.orientation } };
    }
  }
  const { streams = [], format: box = {} } = await probe(readUpload(file, format), options);
  const video = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = streams.find((s) => s.codec_type === 'audio' && s.codec_name && Number(s.channels) > 0);
  if (!video && !audio) throw new FileError('There is no picture and no sound in this file.');
  const seconds = Number(box.duration) || Number(video?.duration) || Number(audio?.duration) || 0;
  if (seconds > maxSec + 1) throw new FileError(`This file is ${Math.round(seconds / 60)} minutes long. The limit is ${maxSec / 60} minutes.`, 'TOO_LONG');
  if (audio && (Number(audio.channels) > 16 || Number(audio.sample_rate) > 384_000)) throw new FileError('The sound of this file has an unusual format.');
  const sound = audio ? { audioIndex: audio.index, mono: Number(audio.channels) === 1, hz: Number(audio.sample_rate) } : {};
  if (!video) return { kind: 'audio', width: null, height: null, fps: null, durationSec: seconds, hasAudio: true, alpha: false, rotation: 0, info: sound };
  const v = readVideo(video, Math.max(seconds, 0.1));
  return { kind: 'video', ...v, durationSec: seconds, hasAudio: !!audio, alpha: false, info: { ...v.info, ...sound } };
}

// ── Preview files ──────────────────────────────────────────────

/** Work on a new name, then take the place of the old one, so a half-made file is never served. */
async function make(target, fn) {
  const part = path.join(path.dirname(target), `part-${process.pid}-${path.basename(target)}`);
  try { await fn(part); fs.renameSync(part, target); } finally { fs.rmSync(part, { force: true }); }
}

async function readSeconds(file, demuxer, options) {
  const { streams, format } = await probe(readOwn(file, demuxer), options);
  return Number(streams.find((s) => s.codec_type === 'video')?.duration) || Number(format.duration) || 0;
}

async function preparePicture(m, src, facts, options) {
  const max = 3840; const k = Math.min(1, max / Math.max(facts.width, facts.height));
  const w = even(facts.width * k); const h = even(facts.height * k);
  const turn = EXIF[facts.info.orientation];
  const pix = facts.alpha ? 'rgba' : 'yuvj444p';
  await make(madePath({ ...m, ...facts }, 'proxy'), (out) => ffmpeg([...readUpload(src, m.format, ['-noautorotate', '-threads', '1']), '-map', '0:v:0', '-frames:v', '1',
    '-vf', [turn, `scale=${w}:${h}:${SCALE}`, `format=${pix}`].filter(Boolean).join(','), '-map_metadata', '-1', ...(facts.alpha ? ['-c:v', 'png'] : ['-c:v', 'mjpeg', '-q:v', '2']), '-f', 'image2', '-update', '1', out], options));
  return { width: w, height: h };
}

/**
 * Clears the "turn me" flag of an MP4 we made. ffmpeg copies it from the source
 * onto the picture that is upright already, and players would turn it once more.
 */
function markUpright(file) {
  const fd = fs.openSync(file, 'r+');
  try {
    const box = (at) => { const b = Buffer.alloc(16); fs.readSync(fd, b, 0, 16, at); const size = b.readUInt32BE(0); return { at, type: b.toString('latin1', 4, 8), head: size === 1 ? 16 : 8, end: at + (size === 1 ? Number(b.readBigUInt64BE(8)) : size || Infinity) }; };
    const inside = (from, to, type) => { const found = []; for (let b = box(from); b.at < to && b.end > b.at; b = box(b.end)) if (b.type === type) found.push(b); return found; };
    for (const moov of inside(0, fs.fstatSync(fd).size, 'moov')) for (const trak of inside(moov.at + moov.head, moov.end, 'trak')) for (const tkhd of inside(trak.at + trak.head, trak.end, 'tkhd')) {
      const flat = Buffer.alloc(36); flat.writeUInt32BE(0x10000, 0); flat.writeUInt32BE(0x10000, 16); flat.writeUInt32BE(0x40000000, 32);
      fs.writeSync(fd, flat, 0, 36, tkhd.end - 44);      // the last fields are the matrix, the width and the height
    }
  } finally { fs.closeSync(fd); }
}

async function prepareVideo(m, src, facts, options) {
  const { info } = facts;
  const short = Math.min(facts.width, facts.height); const k = Math.min(1, 540 / short);
  const w = even(facts.width * k); const h = even(facts.height * k);
  const [sw, sh] = facts.rotation % 180 ? [h, w] : [w, h];
  const slow = facts.fps <= 60.5;
  const rate = slow ? info.rate : '60';
  const fps = slow ? facts.fps : 60;
  const hdr = toSdr(info);
  // round=up with a millisecond of slack: a preview frame shows the newest source
  // frame at its own time, which is the rule of the renderer (spec.js, sourceTime).
  const chain = ['settb=1/1000000', 'setpts=PTS-1000', `fps=fps=${rate}:round=up:start_time=0`,
    hdr ? `scale=${sw}:${sh}:flags=bicubic,format=yuv420p10le,${hdr}` : `scale=${sw}:${sh}:${SCALE}:${colorsIn(info)}:out_color_matrix=bt709:out_range=tv`,
    TURN[facts.rotation], 'setsar=1', 'format=yuv420p', TAGS].filter(Boolean).join(',');
  const gop = Math.max(6, Math.round(fps / 2));
  const total = Math.max(1, facts.durationSec * fps);
  await make(madePath(m, 'proxy'), async (out) => {
    await ffmpeg([...readUpload(src, m.format, ['-noautorotate', '-threads', String(RUN.threads)]),
      '-map', `0:${info.index}`, ...(facts.hasAudio ? ['-map', `0:${info.audioIndex}`] : []), '-t', String(LIMITS.maxMediaSec), '-vf', chain,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '25', '-maxrate', '4M', '-bufsize', '8M', '-g', String(gop), '-keyint_min', String(gop), '-sc_threshold', '0', '-bf', '0', '-pix_fmt', 'yuv420p', ...BT709, '-threads', String(RUN.threads),
      ...(facts.hasAudio ? soundArgs(info) : []), '-map_metadata', '-1', '-map_chapters', '-1', '-sn', '-dn', '-movflags', '+faststart', '-f', 'mp4', out],
    { ...options, onProgress: (p) => options.progress(0.05 + 0.8 * Math.min(1, p.frame / total)), maxBytes: 3 * 1024 ** 3 });
    if (facts.rotation) markUpright(out);
  });
  const durationSec = await readSeconds(madePath(m, 'proxy'), 'mov', options);
  if (!(durationSec > 0)) throw new FileError('This video has no readable picture.');

  await poster(m, ['-ss', String(Math.min(1, durationSec / 10))], 'mov', options);
  // One picture with up to 200 small ones, in rows of 10.
  const count = Math.max(1, Math.min(200, Math.ceil(durationSec))); const everySec = durationSec / count;
  const th = 72; const tw = even((th * w) / h); const rows = Math.ceil(count / 10);
  await make(madePath(m, 'strip'), (out) => ffmpeg([...readOwn(madePath(m, 'proxy'), 'mov', ['-threads', '1']), '-an', '-vf', `fps=fps=${(1 / everySec).toFixed(6)}:round=up:start_time=0,scale=${tw}:${th}:flags=area:${JPEG},tile=10x${rows}`, '-frames:v', '1', '-q:v', '5', '-f', 'image2', '-update', '1', out], options));
  return { durationSec, width: facts.width, height: facts.height, strip: { cols: 10, rows, count, everySec, w: tw, h: th } };
}
// Exports use this sound too.
// One channel is copied to both sides. Left to itself ffmpeg makes it 3 dB quieter.
const soundArgs = ({ mono }) => ['-af', `aresample=48000:async=1:first_pts=0${mono ? ',pan=stereo|c0=c0|c1=c0' : ''}`, ...AAC, '-b:a', '192k', '-ac', '2', '-ar', '48000'];

const poster = (m, before, demuxer, options) => make(madePath(m, 'poster'), (out) => ffmpeg([...readOwn(madePath(m, 'proxy'), demuxer, before), '-map', '0:v:0', '-frames:v', '1', '-vf', `scale='min(480,iw)':-2:flags=area${m.alpha ? '' : `:${JPEG}`}`, ...(m.alpha ? ['-c:v', 'png'] : ['-q:v', '4']), '-f', 'image2', '-update', '1', out], options));

/** Loudest sample of every 20 ms, 0..255, from both channels. */
async function peaks(m, options) {
  const step = (48000 / PEAK_RATE) * 2; const list = [];
  let top = 0; let n = 0; let odd = null;
  await ffmpeg([...readOwn(madePath(m, 'proxy'), 'mov'), '-vn', '-map', '0:a:0', '-f', 's16le', '-ac', '2', '-ar', '48000', 'pipe:1'], {
    ...options,
    onData(d) {
      const b = odd ? Buffer.concat([odd, d]) : d;
      const whole = b.length & ~1; odd = whole < b.length ? b.subarray(whole) : null;
      for (let i = 0; i < whole; i += 2) {
        const v = Math.abs((b[i] | (b[i + 1] << 24 >> 16)));
        if (v > top) top = v;
        if (++n === step) { list.push(Math.min(255, Math.round(top / 128.5))); top = 0; n = 0; }
      }
    },
  });
  if (n) list.push(Math.min(255, Math.round(top / 128.5)));
  await make(madePath(m, 'peaks'), async (out) => fs.writeFileSync(out, JSON.stringify({ rate: PEAK_RATE, peaks: list })));
  return list.length / PEAK_RATE;
}
export const readPeaks = (m) => { try { return JSON.parse(fs.readFileSync(madePath(m, 'peaks'), 'utf8')).peaks; } catch { return []; } };

/** The whole job for one upload. `options.check` throws when the row is gone. */
export async function prepareMedia(m, options) {
  const src = sourcePath(m);
  if (!fs.existsSync(src)) throw new FileError('The uploaded file is missing. Please upload it again.');
  const facts = await inspect(src, m.format, options);
  const row = { ...m, ...facts };
  const info = { ...facts.info };
  options.progress(0.05);
  if (facts.kind === 'image') {
    Object.assign(facts, await preparePicture(m, src, facts, options));
    await poster(row, [], facts.alpha ? 'png_pipe' : 'jpeg_pipe', options);
  } else if (facts.kind === 'video') {
    const made = await prepareVideo(row, src, facts, options);
    info.strip = made.strip;
    facts.durationSec = made.durationSec;
    options.progress(0.9);
    if (facts.hasAudio) await peaks(row, options);
  } else {
    const total = Math.max(0.1, facts.durationSec);
    await make(madePath(row, 'proxy'), (out) => ffmpeg([...readUpload(src, m.format), '-vn', '-map', `0:${info.audioIndex}`, '-t', String(LIMITS.maxMediaSec), ...soundArgs(info), '-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', '-f', 'mp4', out],
      { ...options, onProgress: (p) => options.progress(0.05 + 0.8 * Math.min(1, p.seconds / total)), maxBytes: 1024 ** 3 }));
    facts.durationSec = await readSeconds(madePath(row, 'proxy'), 'mov', options);
    if (!(facts.durationSec > 0)) throw new FileError('There is no sound in this file.');
    await peaks(row, options);
  }
  db.prepare(`UPDATE editor_media SET status = 'ready', progress = 1, error = NULL, kind = @kind, width = @width, height = @height, fps = @fps, durationSec = @durationSec, hasAudio = @hasAudio,
    alpha = @alpha, rotation = @rotation, info = @info, storedBytes = @storedBytes, updatedAt = @now WHERE mediaId = @mediaId`).run({
    mediaId: m.mediaId, kind: facts.kind, width: facts.width, height: facts.height, fps: facts.fps, durationSec: facts.durationSec, hasAudio: +facts.hasAudio, alpha: +facts.alpha, rotation: facts.rotation,
    info: JSON.stringify(info), storedBytes: Math.max(0, dirBytes(mediaDir(m.mediaId)) - sizeOf(src)), now: Date.now(),
  });
}

/**
 * A copy of the sound with hum and hiss taken down. The page plays it and exports
 * use it. How loud the noise is comes from the quietest tenth of the file; the
 * filter's own guess (tn=1) takes away next to nothing.
 */
export async function cleanSound(m, options) {
  const quiet = readPeaks(m).filter((v) => v > 0).sort((a, b) => a - b);
  const rms = 20 * Math.log10((quiet[Math.floor(quiet.length / 10)] || 1) / 255) - 10;      // noise peaks about 10 dB above its level
  const floor = Math.round(Math.min(-26, Math.max(-60, rms + 7)));
  await make(madePath(m, 'clean'), (out) => ffmpeg([...readOwn(madePath(m, 'proxy'), 'mov'), '-vn', '-map', '0:a:0', '-af', `highpass=f=70,afftdn=nr=20:nf=${floor}`, ...AAC, '-b:a', '192k', '-ac', '2', '-ar', '48000', '-movflags', '+faststart', '-f', 'mp4', out], { ...options, onProgress: () => {}, maxBytes: 1024 ** 3 }));
  db.prepare("UPDATE editor_media SET cleanStatus = 'ready', storedBytes = ? WHERE mediaId = ?").run(Math.max(0, dirBytes(mediaDir(m.mediaId)) - sizeOf(sourcePath(m))), m.mediaId);
}
