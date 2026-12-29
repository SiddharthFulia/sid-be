// Sending one file for a signed link (links.js), also for services/toolbox.

import fs from 'fs';
import path from 'path';
import { notFound } from './errors.js';
import { shorten } from './media.js';

const TYPES = { '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska', '.webm': 'video/webm', '.gif': 'image/gif', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.jpg': 'image/jpeg', '.png': 'image/png', '.dat': 'application/json; charset=utf-8' };

/** Range requests work, and a canvas on the page's site may read it. &download=1 needs a name. */
export function sendMedia(req, res, { file, type, name }) {
  if (!fs.existsSync(file)) throw notFound('That file');
  res.set({
    'Content-Type': type || TYPES[path.extname(file)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'cross-origin',
    'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
    'Cache-Control': 'private, max-age=43200',
  });
  if (req.query.download === '1' && name) res.set('Content-Disposition', dispositionOf(name));
  res.sendFile(path.basename(file), { root: path.dirname(file), cacheControl: false }, (err) => {
    // The visitor moved on, or the file went away while it was being sent.
    if (err && !res.headersSent) res.status(err.status === 416 ? 416 : 404).end();
  });
}

/** A name for the download that every browser and file system accepts. */
export function downloadName(title, ext) {
  const base = shorten(title.normalize('NFKC').replace(/[^\p{L}\p{N} ._()-]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, ''), 80) || 'video';
  return `${base}.${ext}`;
}
export function dispositionOf(name) {
  const plain = name.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/["\\%;]/g, '').trim();
  const ascii = /^[^.].*\.[a-z0-9]+$/i.test(plain) ? plain : `video${/\.[a-z0-9]{1,5}$/i.exec(name)?.[0] || ''}`;
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}
