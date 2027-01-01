// What a process leaves on the disk that was killed in the middle: halves of uploads and films, which no row knows,
// and its folders for work in between. What it was working on begins anew and makes new ones.
//
// This removes things without anybody pressing a button, so it is strict:
//   - of files only halves (helpers/half.js), a name that only our own code gives. Of folders only those below
//   - nothing that somebody may still be writing to. The consumer, the editor and an ffmpeg that outlived its API are
//     processes of their own, so being older than this process is not enough
//   - never a link, and nothing behind one

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isHalf } from '../../../helpers/half.js';
import logger from '../../../helpers/logger.js';

const DATA = ['combine-uploads', 'room-uploads', 'edit-library', 'realism-library', 'combined-videos', 'yt-downloads', 'open-pictures'];
// In the folder for work in between, which is shared with everybody on this computer:
// controllers/edit, aiVideo/roomPipeline.js, ffmpeg/combine.js, aiVideo/cinemaChain.js and cinematicContinuityDirector.js, speechToText/recording.js
const WORK = /^(edit_[0-9a-f]{12}|room_[0-9a-f]{12}|sid-combine-\d{1,15}|(cinema-(frame|mp4|cont)|words)-[A-Za-z0-9]{6})$/;
const MINUTE = 60_000, QUIET_MS = 15 * MINUTE, WORK_MS = 6 * 60 * MINUTE, LOOK_MS = 20 * MINUTE;
const born = Date.now() - process.uptime() * 1000;
const me = process.getuid?.();

const names = (folder) => fs.promises.readdir(folder).catch(() => []);
const look = (at) => fs.promises.lstat(at).catch(() => null);        // lstat: a link is a link, not what it leads to

async function halves(folder) {
  const found = [];
  for (const name of (await names(folder)).filter(isHalf)) {
    const at = path.join(folder, name), s = await look(at);
    if (s?.isFile() && s.mtimeMs < Math.min(born, Date.now() - QUIET_MS)) found.push({ at, bytes: s.size });
  }
  return found;
}
/** The time of a folder stands still while a file in it grows, so its files are asked too. */
async function folders(folder) {
  const found = [];
  for (const name of (await names(folder)).filter((n) => WORK.test(n))) {
    const at = path.join(folder, name), s = await look(at);
    if (!s?.isDirectory() || (me !== undefined && s.uid !== me)) continue;
    const inside = (await Promise.all((await names(at)).map((n) => look(path.join(at, n))))).filter(Boolean);
    const last = Math.max(s.mtimeMs, ...inside.map((f) => f.mtimeMs));
    if (last < Math.min(born, Date.now() - WORK_MS)) found.push({ at, bytes: inside.reduce((n, f) => n + (f.isFile() ? f.size : 0), 0) });
  }
  return found;
}

const sizeOf = (bytes) => (bytes < 1e6 ? `${Math.ceil(bytes / 1000)} kB` : `${(bytes / 1e6).toFixed(1)} MB`);
export async function removeLeftovers() {
  const places = [...DATA.map((name) => [`data/${name}`, () => halves(path.join(process.cwd(), 'data', name))]), ['the folder for work in between', () => folders(os.tmpdir())]];
  for (const [place, find] of places) {
    let n = 0, bytes = 0;
    for (const one of await find()) {
      // rm takes a link inside a folder away, not what it leads to.
      try { await fs.promises.rm(one.at, { recursive: true }); n += 1; bytes += one.bytes; } catch { /* somebody else has it open, or was faster */ }
    }
    if (n) logger.info(`Removed from ${place} what a process that was cut off had left: ${n}, ${sizeOf(bytes)}`);
  }
}
/** When the server starts and every 20 minutes: after a restart most halves are still too young for the first time. */
export function startCleaning() {
  const clean = () => removeLeftovers().catch((err) => logger.warn(`Leftovers: ${err.message}`));
  clean();
  setInterval(clean, LOOK_MS).unref();
}
