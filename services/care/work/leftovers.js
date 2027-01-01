// What a process leaves on the disk that was killed in the middle: halves of uploads and films, which no row knows,
// and its folders for work in between. What it was working on begins anew and makes new ones.
//
// Nothing is removed here that could belong to somebody: only names that are given to halves, and only what nobody has
// written to since before this process began.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import logger from '../../../helpers/logger.js';

const DATA = ['combine-uploads', 'room-uploads', 'edit-library', 'realism-library', 'combined-videos', 'yt-downloads', 'open-pictures'];
const HALF = /\.tmp$|\.part\.mp4$/;
const WORK = /^(edit_[0-9a-f]{12}|room_[0-9a-f]{12}|sid-combine-\w{1,60}|cinema-(frame|mp4|cont)-\w{6})$/;
// The folder for work in between is shared with others, maybe with a second server on a developer's machine.
const OLD_MS = 6 * 3_600_000, LOOK_MS = 3_600_000;
const born = Date.now() - process.uptime() * 1000;

async function clean(folder, name, before) {
  let n = 0;
  for (const found of await fs.promises.readdir(folder).catch(() => [])) {
    if (!name.test(found)) continue;
    const at = path.join(folder, found);
    try {
      if ((await fs.promises.stat(at)).mtimeMs >= before) continue;
      await fs.promises.rm(at, { recursive: true, force: true });
      n += 1;
    } catch { /* somebody else removes it, or still has it open */ }
  }
  return n;
}

export async function removeLeftovers() {
  let n = await clean(os.tmpdir(), WORK, Math.min(born, Date.now() - OLD_MS));
  for (const name of DATA) n += await clean(path.join(process.cwd(), 'data', name), HALF, born);
  if (n) logger.info(`Removed what was left of work that was cut off: ${n}`);
  return n;
}
export function startCleaning() {
  const look = () => removeLeftovers().catch((err) => logger.warn(`Leftovers: ${err.message}`));
  look();
  setInterval(look, LOOK_MS).unref();
}
