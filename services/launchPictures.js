// Pictures of the rockets in the launch list. Launch Library keeps them on a host
// that does not answer everywhere, and some are 20 MB. The same files are also on
// its CDN, which does. From there the server makes two small copies of each, so a
// page never loads the originals.
//
//   reachable(url)        the same picture on the CDN
//   copiesOf(url)         { small, large } on our own address, or null
//   refreshPictures(urls) makes the missing copies, deletes those nobody needs
//
// Only addresses out of the launch list come here, never one a visitor sends.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { downloadPublic } from './swarm/safeFetch.js';
import { ffmpeg, readUpload } from './editor/ffmpeg.js';
import { sniff } from './editor/sniff.js';
import logger from '../helpers/logger.js';

export const FOLDER = path.join(process.cwd(), 'data', 'launch-pictures');
const HOSTS = { 'thespacedevs-prod.nyc3.digitaloceanspaces.com': 'thespacedevs-prod.nyc3.cdn.digitaloceanspaces.com' };
const WIDTHS = { small: 320, large: 1200 };
const MOST = 200;                      // pictures kept, about 100 KB each
const MAX_BYTES = 30 * 1024 * 1024;    // of one original
const AGAIN = 6 * 3_600_000;           // before one that failed is tried again

export const FILE = /^[0-9a-f]{16}-(?:320|1200)\.webp$/;
const idOf = (url) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
const fileOf = (id, size) => `${id}-${WIDTHS[size]}.webp`;

const known = (url) => { try { return !!HOSTS[new URL(url).hostname]; } catch { return false; } };

export function reachable(url) {
  if (!known(url)) return url;
  const u = new URL(url);
  u.protocol = 'https:';
  u.hostname = HOSTS[u.hostname];
  return u.href;
}

let there = null;                      // names in the folder, read once
const names = () => {
  if (!there) { try { there = new Set(fs.readdirSync(FOLDER).filter((f) => FILE.test(f))); } catch { there = new Set(); } }
  return there;
};
const complete = (id) => Object.keys(WIDTHS).every((size) => names().has(fileOf(id, size)));

export function copiesOf(url) {
  if (typeof url !== 'string') return null;
  const id = idOf(url);
  return complete(id) ? Object.fromEntries(Object.keys(WIDTHS).map((size) => [size, `/api/launch-pictures/${fileOf(id, size)}`])) : null;
}

async function make(url, id, download) {
  const original = path.join(FOLDER, `${id}.original`);
  const drafts = [];
  try {
    await download(reachable(url), original, { kind: 'image', maxBytes: MAX_BYTES, timeoutMs: 60_000 });
    const head = Buffer.alloc(4096);
    const fd = fs.openSync(original, 'r');
    try { fs.readSync(fd, head, 0, head.length, 0); } finally { fs.closeSync(fd); }
    const format = sniff(head);
    if (!['png', 'jpg', 'webp', 'gif'].includes(format)) throw new Error('not a picture this server reads');
    for (const [size, width] of Object.entries(WIDTHS)) {
      const draft = path.join(FOLDER, `${id}-${width}.draft`);
      drafts.push([draft, fileOf(id, size)]);
      await ffmpeg([...readUpload(original, format), '-frames:v', '1', '-vf', `scale='min(${width},iw)':-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '74', '-threads', '1', '-f', 'webp', draft], { timeoutMs: 60_000 });
    }
    for (const [draft, name] of drafts) { fs.renameSync(draft, path.join(FOLDER, name)); names().add(name); }
  } finally {
    for (const file of [original, ...drafts.map(([draft]) => draft)]) fs.rmSync(file, { force: true });
  }
}

const failed = new Map();              // id → when
let running = false;

/** One picture after the other, in the background. Resolves when done, never rejects. */
export async function refreshPictures(urls, { download = downloadPublic } = {}) {
  if (running) return;
  running = true;
  try {
    const wanted = new Map([...new Set(urls.filter((u) => typeof u === 'string' && known(u)))].slice(0, MOST).map((u) => [idOf(u), u]));
    if (!wanted.size) return;          // an empty list says nothing about what is needed
    fs.mkdirSync(FOLDER, { recursive: true });
    for (const name of fs.readdirSync(FOLDER)) {
      if (FILE.test(name) && wanted.has(name.slice(0, 16))) continue;
      fs.rmSync(path.join(FOLDER, name), { force: true });
      names().delete(name);
    }
    let made = 0;
    for (const [id, url] of wanted) {
      if (complete(id) || Date.now() - (failed.get(id) ?? -Infinity) < AGAIN) continue;
      try { await make(url, id, download); failed.delete(id); made += 1; } catch (err) {
        failed.set(id, Date.now());
        logger.warn(`picture ${path.basename(url)} not copied: ${err.message}`);
      }
    }
    if (made) logger.info(`launch pictures: ${made} new, ${wanted.size} in use`);
  } catch (err) {
    logger.warn(`launch pictures: ${err.message}`);
  } finally { running = false; }
}
