// Working files that a job of this site left behind, because it failed or because
// the server restarted in the middle of it. Every job removes its own when it
// ends; this looks for the others once an hour. Only the names below count: made
// by this code, never shown to anybody, and of no use after the job.

import fs from 'fs';
import os from 'os';
import path from 'path';

const HOUR = 3_600_000;
const data = (name) => path.join(process.cwd(), 'data', name);

export const PLACES = [
  // Joining, cutting, room analysis and film shots, in the temporary folder of the system
  { folder: () => os.tmpdir(), name: /^(sid-combine-\d+|edit_[0-9a-f]{12}|room_[0-9a-f]{12}|cinema-(frame|mp4|cont)-\w{6})$/, dir: true },
  // Half a YouTube download
  { folder: () => data('yt-downloads'), name: /^\d+-.+\.tmp$/ },
  // A room video that was being looked at
  { folder: () => data('room-uploads'), name: /^room_[0-9a-f]{12}\.\w+$/ },
];

/** When anything in there was last written. */
function touched(target) {
  const s = fs.lstatSync(target);
  return s.isDirectory() ? Math.max(s.mtimeMs, ...fs.readdirSync(target).map((n) => touched(path.join(target, n)))) : s.mtimeMs;
}

/** Removes what nobody has written to for a day. No job runs that long. */
export function sweepLeftFiles({ places = PLACES, olderThan = 24 * HOUR, now = Date.now() } = {}) {
  let removed = 0;
  for (const place of places) {
    let entries = []; try { entries = fs.readdirSync(place.folder(), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!place.name.test(e.name) || !(place.dir ? e.isDirectory() : e.isFile())) continue;
      const target = path.join(place.folder(), e.name);
      try { if (now - touched(target) < olderThan) continue; fs.rmSync(target, { recursive: true, force: true }); removed += 1; } catch { /* in use, or somebody else's: next time */ }
    }
  }
  return removed;
}
