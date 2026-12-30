// The only place that starts ffmpeg and ffprobe.
//
// Uploaded files are hostile: the demuxer is always named (never guessed), only
// the decoders below may run, only local files may be opened, and every process
// has a time limit, a memory limit and an output limit. Arguments are arrays,
// there is no shell.

import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import { StringDecoder } from 'string_decoder';
import logger from '../../helpers/logger.js';
import { FFMPEG, FFPROBE, LIMITS, RUN } from './config.js';
import { FORMATS } from './sniff.js';
import { FileError, Interrupted } from './errors.js';

const DECODERS = [
  'h264', 'hevc', 'vp8', 'vp9', 'libvpx', 'libvpx-vp9', 'av1', 'libdav1d', 'libaom-av1', 'mpeg4', 'msmpeg4', 'msmpeg4v1', 'msmpeg4v2', 'mpeg1video', 'mpeg2video', 'mpegvideo', 'h263', 'mjpeg', 'prores', 'dnxhd', 'theora', 'ffv1', 'huffyuv', 'qtrle', 'rawvideo',
  'png', 'gif', 'webp',
  'aac', 'aac_fixed', 'aac_latm', 'mp3', 'mp3float', 'mp2', 'mp2float', 'opus', 'libopus', 'vorbis', 'libvorbis', 'flac', 'alac', 'ac3', 'eac3', 'dca', 'truehd', 'amrnb', 'amrwb', 'libopencore_amrnb', 'libopencore_amrwb', 'adpcm_ms', 'adpcm_ima_wav', 'adpcm_ima_qt',
  'pcm_s16le', 'pcm_s16be', 'pcm_s24le', 'pcm_s24be', 'pcm_s32le', 'pcm_s32be', 'pcm_u8', 'pcm_s8', 'pcm_f32le', 'pcm_f32be', 'pcm_f64le', 'pcm_alaw', 'pcm_mulaw',
  // Never used, but ffprobe gives up on a file with subtitles when it may not open them.
  'srt', 'subrip', 'ass', 'ssa', 'mov_text', 'webvtt', 'text', 'dvdsub', 'dvbsub', 'pgssub',
].join(',');
const DEMUXERS = [...new Set(Object.values(FORMATS).map((f) => f.demuxer))].join(',');

/** Input options for a file somebody uploaded. `format` is a FORMATS key. */
export function readUpload(file, format, before = []) {
  const { demuxer } = FORMATS[format];
  return ['-protocol_whitelist', 'file', '-format_whitelist', DEMUXERS, '-codec_whitelist', DECODERS, '-max_pixels', String(LIMITS.imagePixels), ...before, '-f', demuxer, '-i', `file:${file}`];
}
/** The same for files this server made itself. */
export const readOwn = (file, demuxer, before = []) => ['-protocol_whitelist', 'file', ...before, '-f', demuxer, '-i', `file:${file}`];

// ── Running ────────────────────────────────────────────────────

const running = new Set();
let closing = false;
/** Ends every ffmpeg at once, for a shutdown. The jobs go back to the queue. */
export function stopAll() { closing = true; for (const child of running) child.kill('SIGKILL'); }

// On Linux: low priority, and die together with the worker even if it is killed. Also for `du` (services/admin/diskUsage.js).
const wrappers = {};
export function wrap(nice) {
  if (wrappers[nice]) return wrappers[nice];
  const wrapper = wrappers[nice] = [];
  if (process.platform === 'linux') {
    const works = (cmd) => spawnSync(cmd[0], [...cmd.slice(1), 'true'], { stdio: 'ignore' }).status === 0;
    for (const cmd of [['setpriv', '--pdeathsig', 'KILL'], ['nice', '-n', String(nice)], ['ionice', '-c', '3'], ['prlimit', '--core=0', `--as=${RUN.memoryBytes * 4}`]]) if (works(cmd)) wrapper.push(...cmd);
  }
  return wrapper;
}

const memoryOf = (pid) => { try { return Number(fs.readFileSync(`/proc/${pid}/statm`, 'latin1').split(' ')[1]) * 4096; } catch { return 0; } };

/**
 * Runs one process to its end.
 *   onProgress({ frame, seconds, bytes })  from ffmpeg's -progress
 *   onData(buffer)                          stdout as it comes; may return a promise
 *   check()                                 called every second; throwing stops the process
 *   nice                                    0..19, how readily it gives way to others (Linux)
 * Rejects with Interrupted, with FileError when ffmpeg gives up, or with check()'s error.
 */
export function run(bin, args, { onProgress, onData, check, timeoutMs = RUN.renderMs, stallMs = RUN.stallMs, maxBytes = Infinity, quiet = false, nice = RUN.nice, cwd } = {}) {
  if (closing) return Promise.reject(new Interrupted('shutdown'));
  return new Promise((resolve, reject) => {
    const cmd = [...wrap(nice), bin, ...args];
    const child = spawn(cmd[0], cmd.slice(1), { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    running.add(child);
    if (process.platform !== 'linux' && child.pid) { try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* already over */ } }

    let reason = null; let errors = ''; let out = ''; let heard = Date.now(); let lastFrame = -1;
    const started = Date.now();
    const kill = (why) => { reason ||= why; child.kill('SIGKILL'); };
    const timer = setInterval(() => {
      const now = Date.now();
      if (now - started > timeoutMs) return kill(new FileError('That took too long, so it was stopped.', 'TIMEOUT'));
      if (now - heard > stallMs) return kill(new FileError('That got stuck, so it was stopped.', 'STALLED'));
      if (memoryOf(child.pid) > RUN.memoryBytes) return kill(new FileError('That needs more memory than the server has.', 'MEMORY'));
      try { check?.(); } catch (err) { kill(err); }
    }, 1000);

    child.stderr.on('data', (d) => { heard = Date.now(); errors = (errors + d).slice(-4000); });
    let last = Promise.resolve();
    if (onData) {
      child.stdout.on('data', (d) => {
        heard = Date.now();
        try {
          const wait = onData(d);
          if (wait) { child.stdout.pause(); last = wait.then(() => { heard = Date.now(); child.stdout.resume(); }, kill); }
        } catch (err) { kill(err); }
      });
    } else {
      const decoder = new StringDecoder('utf8');
      child.stdout.on('data', (d) => {
        out += decoder.write(d);
        if (!onProgress) { heard = Date.now(); if (out.length > 4e6) kill(new FileError('That file can not be read.')); return; }
        const cut = out.lastIndexOf('progress=');
        if (cut < 0) return;
        const pick = (key) => { const m = out.match(new RegExp(`${key}=\\s*(-?\\d+)`, 'g')); return m ? Number(m[m.length - 1].split('=')[1]) : 0; };
        const now = { frame: pick('frame'), seconds: pick('out_time_us') / 1e6, bytes: pick('total_size') };
        const mark = now.frame * 1e6 + now.seconds;
        if (mark !== lastFrame) { lastFrame = mark; heard = Date.now(); }
        if (now.bytes > maxBytes) kill(new FileError('The result got too large, so it was stopped.', 'TOO_LARGE'));
        out = out.slice(cut + 9);
        onProgress(now);
      });
    }
    const end = (fn) => { clearInterval(timer); running.delete(child); fn(); };
    child.on('error', (err) => end(() => reject(reason || err)));
    child.on('close', (code, signal) => last.finally(() => end(() => {
      // A deploy interrupts the whole process group; ffmpeg then exits with 255.
      if (closing || (!reason && (signal || code === 255))) return reject(new Interrupted('shutdown'));
      if (reason) return reject(reason);
      if (code !== 0) {
        if (!quiet) logger.warn(`[editor] ${bin} exit ${code}: ${errors.trim().split('\n').slice(-6).join(' | ').slice(0, 900)}`);
        return reject(Object.assign(new FileError('That file can not be read. It may be damaged.'), { detail: errors }));
      }
      resolve({ out, errors });
    })));
  });
}

export const ffmpeg = (args, options = {}) => run(FFMPEG, ['-hide_banner', '-nostdin', '-y', '-v', 'error', ...(options.onProgress ? ['-progress', 'pipe:1', '-stats_period', '0.5'] : []), ...args], options);

export async function probe(input, options = {}) {
  const { out } = await run(FFPROBE, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', ...input], { timeoutMs: 60_000, stallMs: 60_000, ...options }).catch((err) => {
    const codec = /Codec \(([a-z0-9_]{1,30})\) not on whitelist/.exec(err.detail || '')?.[1];
    throw codec ? new FileError(`This file uses "${codec}", which is not supported. Save it as an ordinary MP4 first.`, 'UNSUPPORTED') : err;
  });
  try { return JSON.parse(out); } catch { throw new FileError('That file can not be read. It may be damaged.'); }
}

let filters = null;
/** Whether this ffmpeg was built with a filter. */
export function hasFilter(name) {
  if (!filters) {
    const r = spawnSync(FFMPEG, ['-hide_banner', '-filters'], { encoding: 'utf8', windowsHide: true, maxBuffer: 4e6 });
    filters = new Set([...String(r.stdout).matchAll(/^\s*[A-Z.|]{2,3}\s+(\S+)\s/gm)].map((m) => m[1]));
  }
  return filters.has(name);
}
