// ffmpeg combine — concatenates N video URLs/paths into one mp4.
//
// Two strategies:
//   1. concat demuxer with -c copy  (fast — no re-encode)
//      Requires every input to share the same codec / resolution / fps.
//   2. concat filter_complex        (slower — full re-encode)
//      Works regardless of input differences. Used as fallback if (1) fails.
//
// All AI-generated videos coming out of /ai-video typically share the
// same encoder + resolution, so (1) succeeds most of the time. yt-dl
// outputs occasionally differ; (2) catches those.

import fs from 'fs';
import path from 'path';
import os from 'os';
import { halfOf } from '../../helpers/half.js';
import { NoRoom, holdRoom } from '../diskRoom.js';
import { sizeOf } from '../editor/storage.js';
import { downloadPublic } from '../swarm/safeFetch.js';
import { program } from '../care/work/programs.js';
import { endWhenStuck, inTurn, isFree } from './turn.js';

export const NO_ROOM = 'The server has no room for new videos right now. Your film was not joined.';

const ROOT = process.cwd();
const COMBINED_DIR = path.join(ROOT, 'data', 'combined-videos');
fs.mkdirSync(COMBINED_DIR, { recursive: true });

// Download a remote URL to a temp file. Returns the local path.
// Used to pull Cloudinary-hosted videos onto disk so ffmpeg can read
// them (ffmpeg can stream from HTTP too, but that's flaky on Oracle's
// shared bandwidth and re-buffers during the concat). Disk-local first.
const downloadTo = (url, dest) => downloadPublic(url, dest, { kind: 'video', maxBytes: 500 * 1024 * 1024, timeoutMs: 300_000, noRoom: NO_ROOM });

// Run ffmpeg + collect stderr (where it writes progress lines). Resolves
// on exit 0 with the stderr text, rejects with the same text on non-zero.
function runFfmpeg(args, { onProgress, room, signal }) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const proc = program('ffmpeg', args), is = endWhenStuck(proc), end = () => proc.kill('SIGKILL');
    room.watch(proc);
    signal?.addEventListener('abort', end, { once: true });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      const text = String(chunk);
      stderr += text;
      // ffmpeg progress lines look like:  frame=  120 fps=24 q=28.0 size=1024kB time=00:00:05.00 ...
      // Surface the time component for any caller that wants to thread it
      // into a job-progress percent.
      const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text);
      if (m && onProgress) {
        const seconds = (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
        onProgress(seconds);
      }
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      signal?.removeEventListener('abort', end);
      if (signal?.aborted) reject(signal.reason);
      else if (room.low) reject(room.low);
      else if (is.stuck) reject(is.stuck);
      else if (code === 0) resolve(stderr);
      else reject(new Error(stderr.slice(-1200) || `ffmpeg exit ${code}`));
    });
  });
}

// Probe a file's duration in seconds via ffprobe. Used to size the
// progress bar — we sum source durations to know the total output
// length and report (currentTime / totalSeconds) % during the concat.
async function probeDuration(filePath) {
  return new Promise((resolve) => {
    const proc = program('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    let out = '';
    proc.stdout.on('data', (c) => { out += String(c); });
    proc.on('close', () => {
      const d = parseFloat(out.trim());
      resolve(Number.isFinite(d) ? d : 0);
    });
    proc.on('error', () => resolve(0));
  });
}

// Public entry point. `sources` is an ordered array of either
// remote URLs or local paths. Returns { outputPath, sizeBytes,
// strategy: 'copy' | 'reencode' }.
//
// onLog(line)       — emits high-level progress messages
// onProgress(pct)   — emits 0..100 as the concat advances
// who               — whose film it is, for sharing the two places (turn.js)
// signal            — ends it: the film was deleted
export async function combineVideos(jobId, sources, { onLog, onProgress, who = `film:${jobId}`, signal } = {}) {
  if (!Array.isArray(sources) || sources.length < 2) {
    throw new Error('combineVideos needs at least 2 sources');
  }
  const tmpDir = path.join(os.tmpdir(), `sid-combine-${jobId}`);
  // Under another name until it is whole: the file that a row names is always a whole film.
  const outputPath = path.join(COMBINED_DIR, `${jobId}.mp4`), partPath = halfOf(outputPath);
  fs.mkdirSync(tmpDir, { recursive: true });
  let room;
  try {
    const localPaths = await fetchSources(sources, { tmpDir, onLog, signal });
    room = holdRoom(localPaths.reduce((n, p) => n + sizeOf(p), 0), { message: NO_ROOM });   // the film is about as large as its parts
    const made = await join(localPaths, { tmpDir, outputPath: partPath, room, onLog, onProgress, who, signal });
    await fs.promises.rename(partPath, outputPath);
    if (signal?.aborted) { fs.rmSync(outputPath, { force: true }); throw signal.reason; }
    return { ...made, outputPath };
  } catch (err) {
    try { fs.rmSync(partPath, { force: true }); } catch {}   // half a video
    throw err;
  } finally {
    room?.release();
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

// ── Step 1: download remote sources to disk ────────────────────────
async function fetchSources(sources, { tmpDir, onLog, signal }) {
  onLog?.('Resolving sources…');
  const localPaths = [];
  for (let i = 0; i < sources.length; i++) {
    signal?.throwIfAborted();
    const src = sources[i];
    const isUrl = /^https?:\/\//i.test(src);
    if (isUrl) {
      const dest = path.join(tmpDir, `src-${i}.mp4`);
      onLog?.(`Downloading [${i + 1}/${sources.length}] ${src.slice(0, 80)}…`);
      await downloadTo(src, dest);
      localPaths.push(dest);
    } else {
      if (!fs.existsSync(src)) throw new Error(`source not found: ${src}`);
      localPaths.push(src);
    }
  }
  return localPaths;
}

async function join(localPaths, { tmpDir, outputPath, room, onLog, onProgress, who, signal }) {
  // ── Step 2: measure total duration for progress ────────────────────
  onLog?.('Probing durations…');
  const durations = [];
  for (const p of localPaths) durations.push(await probeDuration(p));
  const totalSeconds = durations.reduce((a, b) => a + b, 0);
  onLog?.(`Total output: ${totalSeconds.toFixed(1)}s across ${localPaths.length} clips`);

  // ── Step 3: write the concat-demuxer playlist ──────────────────────
  const listPath = path.join(tmpDir, 'list.txt');
  fs.writeFileSync(listPath,
    localPaths.map(p => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'\n`).join(''),
    'utf8',
  );

  // ── Step 4a: try fast path (no re-encode) ──────────────────────────
  try {
    onLog?.('Trying fast concat (no re-encode)…');
    await runFfmpeg([
      '-y',
      '-f', 'concat', '-safe', '0',
      '-i', listPath,
      '-c', 'copy',
      outputPath,
    ], {
      room, signal,
      onProgress: (seconds) => {
        if (totalSeconds > 0) onProgress?.(Math.min(100, Math.floor((seconds / totalSeconds) * 100)));
      },
    });
    const size = fs.statSync(outputPath).size;
    onLog?.(`Done · ${(size / 1024 / 1024).toFixed(1)} MB · fast path`);
    return { outputPath, sizeBytes: size, strategy: 'copy' };
  } catch (err) {
    if (err instanceof NoRoom || signal?.aborted) throw err;
    onLog?.(`Fast path failed (${err.message.split('\n')[0].slice(0, 120)}) — falling back to re-encode`);
  }

  // ── Step 4b: fallback — full re-encode with concat filter ──────────
  // Build the filter_complex: [0:v][0:a][1:v][1:a]...concat=n=N:v=1:a=1[v][a]
  const inputs = [];
  const filterParts = [];
  for (let i = 0; i < localPaths.length; i++) {
    inputs.push('-i', localPaths[i]);
    filterParts.push(`[${i}:v][${i}:a]`);
  }
  const filter = `${filterParts.join('')}concat=n=${localPaths.length}:v=1:a=1[v][a]`;
  if (!isFree()) onLog?.('Other films are being made right now. This one waits for its turn');
  await inTurn(who, () => runFfmpeg([
    '-y',
    ...inputs,
    '-filter_complex', filter,
    '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart',
    outputPath,
  ], {
    room, signal,
    onProgress: (seconds) => {
      if (totalSeconds > 0) onProgress?.(Math.min(100, Math.floor((seconds / totalSeconds) * 100)));
    },
  }), signal);
  const size = fs.statSync(outputPath).size;
  onLog?.(`Done · ${(size / 1024 / 1024).toFixed(1)} MB · re-encode path`);
  return { outputPath, sizeBytes: size, strategy: 'reencode' };
}
