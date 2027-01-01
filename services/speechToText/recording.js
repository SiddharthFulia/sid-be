// What somebody sent in becomes a small file with nothing but its sound: one kind for both services, whatever the
// browser recorded or the phone filmed, and its real length, which the limits need. An MP3, because that is what both
// show in their guides; Whisper hears 16,000 steps a second and one side anyway. Half an hour is 7 MB then.
// ffmpeg reads uploads only the way services/editor/ffmpeg.js lets it.

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ffmpeg, readUpload } from '../editor/ffmpeg.js';
import { sniff } from '../editor/sniff.js';
import { FileError } from '../editor/errors.js';
import { MOST_SECONDS } from './limits.js';
import { notSound, tooLong } from './errors.js';

const LONGEST_MS = 40_000;
const SMALL = ['-map', '0:a:0', '-map_metadata', '-1', '-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '32k', '-threads', '1', '-f', 'mp3'];

/** { bytes, type, name, seconds }, or a SpeechError. */
export async function shrink(sent, signal) {
  const format = sniff(sent.subarray(0, 4096));
  if (!format) throw notSound();
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'words-'));      // also in services/care/work/leftovers.js
  try {
    const from = path.join(folder, 'sent'), to = path.join(folder, 'small.mp3');
    await fs.writeFile(from, sent);
    let seconds = 0;
    await ffmpeg([...readUpload(from, format), ...SMALL, '-t', String(MOST_SECONDS + 1), to], {
      onProgress: (now) => { seconds = now.seconds; }, check: () => signal?.throwIfAborted(), timeoutMs: LONGEST_MS, quiet: true,
    }).catch((err) => { throw err instanceof FileError && err.code === 'BAD_FILE' ? notSound() : err; });
    if (seconds > MOST_SECONDS + 0.5) throw tooLong(MOST_SECONDS);
    if (!(seconds > 0)) throw notSound();
    return { bytes: await fs.readFile(to), type: 'audio/mpeg', name: 'recording.mp3', seconds };
  } finally { await fs.rm(folder, { recursive: true, force: true }); }
}
