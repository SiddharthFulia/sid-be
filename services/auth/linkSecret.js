// The secret for links that open one file without a login. It is its own random
// value: these links go to every visitor, so nothing about the vault's password
// or its session secret may be found out from one.
//
// FILE_LINK_SECRET, or data/link-secret, made on the first start. Deleting that
// file makes every link given out so far stop working.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import logger from '../../helpers/logger.js';

const FILE = path.join(process.cwd(), 'data', 'link-secret');
const read = () => { try { const s = fs.readFileSync(FILE, 'utf8').trim(); return s.length >= 64 ? s : null; } catch { return null; } };

function make() {
  const secret = crypto.randomBytes(48).toString('hex');
  const draft = `${FILE}.${process.pid}`;
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(draft, secret, { mode: 0o600 });
    // Several processes may start at once: the first whole file wins.
    try { fs.linkSync(draft, FILE); } catch (err) { if (err.code !== 'EEXIST') throw err; if (!read()) fs.renameSync(draft, FILE); }
    return read() || secret;
  } catch (err) {
    logger.warn(`[auth] no place to keep the link secret, links end with this process: ${err.code || err.message}`);
    return secret;
  } finally { fs.rmSync(draft, { force: true }); }
}

let secret = null;
export const linkSecret = () => { secret ||= process.env.FILE_LINK_SECRET || read() || make(); return secret; };
