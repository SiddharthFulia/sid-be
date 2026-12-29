// One export from beginning to end: sound, picture in pieces, join, check.
//
// Everything finished stays in work/ until the export is done, so after a restart
// or deploy the next worker goes on where this one stopped.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db } from './schema.js';
import { RUN, LIMITS } from './config.js';
import { FileError } from './errors.js';
import { GIF, VERSION, compile, outputSize } from './spec.js';
import { planExport } from './plan.js';
import { buildPiece } from './graph.js';
import { mixSound, RATE } from './sound.js';
import { ffmpeg, probe, readOwn } from './ffmpeg.js';
import { videoArgs, audioArgs, pieceExt, bitrateOf } from './encode.js';
import { renderDir, makeDir, sizeOf, freeBytes, remove } from './storage.js';
import { mediaIdsOf } from './projects.js';
import { mediaFacts, outPath } from './renders.js';

// Raise this when a change makes old half-finished pieces unusable.
const REVISION = 1;

async function piece(p, k, job, options) {
  const { work, r, tl, size, files } = job;
  const target = path.join(work, `piece-${String(k).padStart(5, '0')}.${pieceExt(r.format)}`);
  if (fs.existsSync(target)) return target;
  for (const item of p.items) if (item.overlayKey) {
    if (!files[item.overlayKey]) throw new FileError('A text or shape of this project is missing. Open the project, save it and export again.');
    item.file = path.join(work, files[item.overlayKey]);
  }
  const name = `p${k}-${crypto.randomBytes(3).toString('hex')}`;
  const { inputs, script, out, files: made } = buildPiece({ piece: p, W: size.width, H: size.height, fps: tl.fps, background: tl.background, dir: work, name, threads: RUN.threads });
  const scriptFile = path.join(work, `${name}.txt`); const part = path.join(work, `${name}.${pieceExt(r.format)}`);
  fs.writeFileSync(scriptFile, script);
  try {
    let frames = 0;
    await ffmpeg([...inputs, '-filter_complex_threads', String(RUN.threads), '-filter_complex_script', path.basename(scriptFile), '-map', out, '-frames:v', String(p.n), '-r', String(tl.fps), '-an', ...videoArgs(r.format, r.quality, size, tl.fps, RUN.threads), '-map_metadata', '-1', path.basename(part)],
      { ...options, cwd: work, timeoutMs: job.left(), maxBytes: job.maxBytes, onProgress: (x) => { frames = x.frame; options.progress(job.share(p.from - job.from + Math.min(p.n, x.frame))); } });
    if (frames !== p.n) throw new Error(`piece ${k} has ${frames} of ${p.n} frames`);
    fs.renameSync(part, target);
  } finally { for (const file of [...made, scriptFile, part]) fs.rmSync(file, { force: true }); }
  return target;
}

/** The finished pieces as one input, without decoding them. */
function joined(work, pieces, plan, fps) {
  const list = path.join(work, 'list.txt');
  fs.writeFileSync(list, `ffconcat version 1.0\n${pieces.map((file, i) => `file ${path.basename(file)}\nduration ${(plan[i].n / fps).toFixed(6)}`).join('\n')}\n`);
  return ['-protocol_whitelist', 'file', '-f', 'concat', '-safe', '1', '-i', path.basename(list)];
}

/** Nothing counts as done before ffprobe has found what should be in it. */
async function check(file, r, { frames, seconds, sound, size }, options) {
  const demuxer = { mp4: 'mov', webm: 'matroska', gif: 'gif', mp3: 'mp3' }[r.format];
  const { streams, format } = await probe(readOwn(file, demuxer, ['-count_packets']), { ...options, timeoutMs: 120_000 }).catch((err) => { throw new Error(`check: ${err.detail || err.message}`); });
  const video = streams.find((s) => s.codec_type === 'video'); const audio = streams.find((s) => s.codec_type === 'audio');
  // ffprobe doesn't say how long a GIF is, and equal frames are stored once.
  const length = r.format === 'gif' ? seconds : Number(format.duration) || 0;
  const wrong = (what) => { throw new Error(`the finished export is wrong: ${what}`); };
  if (sound && !audio) wrong('no sound');
  if (r.format !== 'mp3') {
    const packets = Number(video?.nb_read_packets) || 0;
    if (!packets) wrong('no picture');
    if (video.width !== size.width || video.height !== size.height) wrong(`${video.width} x ${video.height}`);
    if (frames && packets !== frames) wrong(`${packets} of ${frames} frames`);
  }
  if (Math.abs(length - seconds) > Math.max(0.25, seconds * 0.01)) wrong(`${length} s instead of ${seconds} s`);
}

export async function renderProject(r, options) {
  const doc = JSON.parse(r.doc); const files = JSON.parse(r.drawings || '{}');
  const media = mediaFacts(r.workspaceId, mediaIdsOf(doc));
  const tl = compile(doc, Object.fromEntries(Object.entries(media).filter(([, m]) => m.status === 'ready')));
  const [from, to] = [Math.round(r.fromSec * tl.fps), Math.round(r.toSec * tl.fps)];
  // A file may have been deleted while the export was waiting.
  for (const t of tl.tracks) for (const c of t.clips) if (c.clip.mediaId && !c.media && c.s < to && c.e > from) throw new FileError('A file used in this project was deleted, so it can not be exported.', 'MEDIA_MISSING');

  const gif = r.format === 'gif';
  const size = outputSize(doc, r.height);
  const seconds = (to - from) / tl.fps;
  const maxBytes = Math.round((bitrateOf(r.format, r.quality, size, tl.fps) / 8) * seconds * 1.6 + 60e6);
  if (freeBytes() < LIMITS.minFreeBytes / 4 + maxBytes) throw new FileError('The server is short of space right now. Please try again later.', 'DISK_FULL');
  const work = makeDir(path.join(renderDir(r.renderId), 'work'));
  const started = Date.now();
  const left = () => { const ms = RUN.renderMs - r.workMs - (Date.now() - started); if (ms <= 0) throw new FileError('This export takes too long for the server. Try a lower height, fewer layers or a shorter part.', 'TIMEOUT'); return ms; };

  // Pieces of an earlier attempt are kept only if they were cut the same way.
  const plan = r.format === 'mp3' ? [] : planExport(tl, from, to, size.width, size.height);
  const mark = crypto.createHash('sha256').update(JSON.stringify([REVISION, VERSION, r.doc, size, r.format, r.quality, plan.map((p) => [p.from, p.to])])).digest('hex');
  const markFile = path.join(work, 'plan');
  if (!fs.existsSync(markFile) || fs.readFileSync(markFile, 'utf8') !== mark) {
    for (const file of fs.readdirSync(work)) if (/^(piece-|mix|list|p\d)/.test(file)) fs.rmSync(path.join(work, file), { force: true });
    fs.writeFileSync(markFile, mark);
  }

  const frames = to - from;
  const job = { work, r, tl, size, files, from, left, maxBytes, share: (done) => 0.06 + 0.88 * (done / frames) };
  const mix = path.join(work, 'mix.raw');
  let sound = sizeOf(mix) > 0;
  if (!sound && !gif) sound = await mixSound(tl, r.fromSec, r.toSec, mix, { ...options, timeoutMs: left(), progress: (p) => options.progress(p * (plan.length ? 0.06 : 0.9)) }) > 0;
  const mixed = sound ? ['-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', 'mix.raw'] : [];
  const done = path.join(work, `done.${r.format}`);
  const outOptions = { ...options, cwd: work, timeoutMs: left(), maxBytes, onProgress: () => {} };

  if (r.format === 'mp3') {
    if (!sound) throw new FileError('There is no sound to export.');
    await ffmpeg([...mixed, ...audioArgs('mp3', r.quality), '-map_metadata', '-1', path.basename(done)], outOptions);
  } else {
    const pieces = [];
    for (let k = 0; k < plan.length; k += 1) { options.check(); pieces.push(await piece(plan[k], k, job, options)); }
    options.progress(0.95);
    const video = joined(work, pieces, plan, tl.fps);
    if (gif) {
      const rate = Math.min(GIF.fps, tl.fps);
      await ffmpeg([...video, '-vf', `fps=${rate},palettegen=max_colors=256:stats_mode=diff`, '-frames:v', '1', '-update', '1', 'palette.png'], outOptions);
      await ffmpeg([...video, '-i', 'palette.png', '-lavfi', `[0:v]fps=${rate}[v];[v][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', path.basename(done)], outOptions);
    } else {
      await ffmpeg([...video, ...mixed, '-map', '0:v:0', ...(sound ? ['-map', '1:a:0', ...audioArgs(r.format, r.quality)] : []), '-c:v', 'copy', '-map_metadata', '-1', '-fflags', '+bitexact', ...(r.format === 'mp4' ? ['-movflags', '+faststart'] : []), path.basename(done)], outOptions);
    }
  }
  await check(done, r, { frames: gif || r.format === 'mp3' ? 0 : frames, seconds, sound, size }, options);
  options.check();

  const bytes = sizeOf(done);
  fs.renameSync(done, outPath(r));
  const saved = db.prepare(`UPDATE editor_renders SET status = 'done', progress = 1, bytes = ?, outWidth = ?, outHeight = ?, outSec = ?, doc = NULL, drawings = NULL, ipHash = NULL, workMs = workMs + ?, finishedAt = ? WHERE renderId = ?`)
    .run(bytes, r.format === 'mp3' ? null : size.width, r.format === 'mp3' ? null : size.height, seconds, Date.now() - started, Date.now(), r.renderId).changes;
  await remove(saved ? work : renderDir(r.renderId));
}
