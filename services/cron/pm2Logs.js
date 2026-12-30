// PM2 writes a log for each process and never shortens it; it has no setting for
// that, only an extra module. So once an hour every log of this site that has
// grown over MOST_MB is cut to its last KEEP_MB.
//
// PM2 opens its logs for appending, so each new line goes to the end of the file,
// wherever that is. The end is copied to the front, then what came in meanwhile,
// and the file is cut in the same breath. Only the oldest lines are lost.

import fs from 'fs';
import os from 'os';
import path from 'path';

const MB = 1024 * 1024;
export const MOST_MB = 50;
export const KEEP_MB = 20;

// The processes of ecosystem.config.cjs and the Python service, nobody else's.
const OURS = /^(sid-be|sid-be-consumer|sid-be-editor|face-service)-(out|error)(-\d+)?\.log$/;
export const logFolder = () => path.join(process.env.PM2_HOME || path.join(os.homedir(), '.pm2'), 'logs');

/** Cuts one file to its last `keep` bytes, from the start of a line. Returns the bytes it lost. */
export function keepEnd(file, keep) {
  const fd = fs.openSync(file, 'r+');
  try {
    const { size } = fs.fstatSync(fd);
    const block = Buffer.alloc(MB);
    let from = Math.max(0, size - keep);
    if (from) {
      const got = fs.readSync(fd, block, 0, MB, from);
      from += block.subarray(0, got).indexOf(10) + 1;
    }
    let to = 0;
    for (let got; (got = fs.readSync(fd, block, 0, MB, from + to)) > 0; to += got) fs.writeSync(fd, block, 0, got, to);
    fs.ftruncateSync(fd, to);
    return from;
  } finally { fs.closeSync(fd); }
}

export function trimLogs({ folder = logFolder(), most = MOST_MB * MB, keep = KEEP_MB * MB } = {}) {
  const cut = [];
  let names = []; try { names = fs.readdirSync(folder); } catch { return cut; }
  for (const name of names) {
    if (!OURS.test(name)) continue;
    const file = path.join(folder, name);
    const s = fs.lstatSync(file, { throwIfNoEntry: false });
    if (s?.isFile() && s.size > most) cut.push({ name, bytes: keepEnd(file, keep) });
  }
  return cut;
}
