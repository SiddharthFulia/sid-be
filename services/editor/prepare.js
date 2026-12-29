// Getting an upload ready: find out what it is, refuse what would hurt, then make
// the files the page works with (preview copy, poster, thumbnails, peaks).

import fs from 'fs';
import path from 'path';
import { LIMITS } from './config.js';
import { FileError } from './errors.js';
import { FORMATS, pictureInfo } from './sniff.js';
import { ffmpeg, probe, readUpload, readOwn } from './ffmpeg.js';
import { sizeOf } from './storage.js';
import { madePath } from './media.js';

const SCALE = 'flags=bicubic+accurate_rnd+full_chroma_int+full_chroma_inp';
const ratio = (text) => { const m = /^(\d+)[/:](\d+)$/.exec(text || ''); return m && Number(m[2]) ? Number(m[1]) / Number(m[2]) : 0; };
const even = (v) => Math.max(2, Math.round(v / 2) * 2);
const EXIF = { 1: '', 2: 'hflip', 3: 'hflip,vflip', 4: 'vflip', 5: 'transpose=cclock_flip', 6: 'transpose=clock', 7: 'transpose=clock_flip', 8: 'transpose=cclock' };

// ── What is it? ────────────────────────────────────────────────

const LONG = `The limit is ${LIMITS.maxMediaSec / 60} minutes.`;

function readVideo(v, seconds) {
  const turn = Number(v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? -(v.tags?.rotate ?? 0)) || 0;
  const rotation = (((Math.round(-turn / 90) * 90) % 360) + 360) % 360;
  const fps = ratio(v.avg_frame_rate) || ratio(v.r_frame_rate);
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
  return { width, height, fps, rotation, info: { index: v.index, codec: v.codec_name, codedWidth, codedHeight, sar: wide / codedWidth, space: v.color_space || '', transfer: v.color_transfer || '', range, veil: /^(yuva|gbrap|rgba|bgra|argb|abgr|pal8|ya)/.test(v.pix_fmt || ''), rate: /^\d+\/\d+$/.test(v.avg_frame_rate) && ratio(v.avg_frame_rate) ? v.avg_frame_rate : v.r_frame_rate } };
}

/** Everything about a source, or a FileError with a plain reason. */
export async function inspect(file, format, options) {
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
  if (seconds > LIMITS.maxMediaSec + 1) throw new FileError(`This file is ${Math.round(seconds / 60)} minutes long. ${LONG}`, 'TOO_LONG');
  if (audio && (Number(audio.channels) > 16 || Number(audio.sample_rate) > 384_000)) throw new FileError('The sound of this file has an unusual format.');
  const sound = audio ? { audioIndex: audio.index, mono: Number(audio.channels) === 1 } : {};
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

async function preparePicture(m, src, facts, options) {
  const max = 3840; const k = Math.min(1, max / Math.max(facts.width, facts.height));
  const w = even(facts.width * k); const h = even(facts.height * k);
  const turn = EXIF[facts.info.orientation];
  const pix = facts.alpha ? 'rgba' : 'yuvj444p';
  await make(madePath({ ...m, ...facts }, 'proxy'), (out) => ffmpeg([...readUpload(src, m.format, ['-noautorotate', '-threads', '1']), '-map', '0:v:0', '-frames:v', '1',
    '-vf', [turn, `scale=${w}:${h}:${SCALE}`, `format=${pix}`].filter(Boolean).join(','), '-map_metadata', '-1', ...(facts.alpha ? ['-c:v', 'png'] : ['-c:v', 'mjpeg', '-q:v', '2']), '-f', 'image2', '-update', '1', out], options));
  return { width: w, height: h };
}

const poster = (m, before, demuxer, options) => make(madePath(m, 'poster'), (out) => ffmpeg([...readOwn(madePath(m, 'proxy'), demuxer, before), '-map', '0:v:0', '-frames:v', '1', '-vf', "scale='min(480,iw)':-2:flags=area", ...(m.alpha ? ['-c:v', 'png'] : ['-q:v', '4']), '-f', 'image2', '-update', '1', out], options));
