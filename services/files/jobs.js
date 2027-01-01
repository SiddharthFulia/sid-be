// Long rounds through folders, in a thread (thread.js). One file is read or removed without waiting where it is needed
// (fs.promises); a folder of thousands is not.

import fs from 'node:fs';
import path from 'node:path';

export * from '../sentinel/uploads.js';

/** What the .json files beside the videos of a library say, newest first. */
export function library(dir) {
  const all = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    try { all.push(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))); } catch { /* being written, or none of ours */ }
  }
  return all.filter(Boolean).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
