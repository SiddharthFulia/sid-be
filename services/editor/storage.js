// Files on disk. Every name comes from ids this server made, never from what the
// page sent.
//
//   data/editor/media/<mediaId>/source.<ext> proxy.* poster.* strip.jpg peaks.dat clean.m4a
//   data/editor/projects/<projectId>/<overlay file>.png
//   data/editor/renders/<renderId>/out.<ext> work/

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import logger from '../../helpers/logger.js';
import { DATA_DIR } from './config.js';

export const newId = () => crypto.randomBytes(12).toString('hex');
export const isId = (id) => typeof id === 'string' && /^[a-f0-9]{24}$/.test(id);

function dir(kind, id) {
  if (!isId(id)) throw new Error(`not an id: ${kind}`);
  return path.join(DATA_DIR, kind, id);
}
export const mediaDir = (id) => dir('media', id);
export const projectDir = (id) => dir('projects', id);
export const renderDir = (id) => dir('renders', id);
export const makeDir = (d) => { fs.mkdirSync(d, { recursive: true }); return d; };
makeDir(DATA_DIR);

export const sizeOf = (file) => { try { return fs.statSync(file).size; } catch { return 0; } };
export function dirBytes(d) {
  let sum = 0;
  try { for (const e of fs.readdirSync(d, { withFileTypes: true })) sum += e.isDirectory() ? dirBytes(path.join(d, e.name)) : sizeOf(path.join(d, e.name)); } catch { /* gone */ }
  return sum;
}

/** Removes a folder or file. What can't be removed now (open on Windows) goes with the next sweep. */
export async function remove(target) {
  try { await fs.promises.rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch (err) { logger.warn(`[editor] could not remove ${path.basename(target)}: ${err.code || err.message}`); }
}

/** Bytes free for this process on the disk that holds the files. */
export function freeBytes() {
  try { const s = fs.statfsSync(DATA_DIR); return s.bavail * s.bsize; } catch (err) { logger.warn(`[editor] free space unknown: ${err.message}`); return Infinity; }
}
