// The last good answer of a slow or strict source, kept in data/feeds/, so a
// restart does not forget it. Each deploy starts the process anew, and a source
// with 15 calls an hour is quickly used up when every start asks again.
//
//   read(name)         { ts, value } or null
//   keep(name, value)  written to a draft first, so a half written file is never read

import fs from 'fs';
import path from 'path';
import logger from '../helpers/logger.js';

const file = (name) => path.join(process.cwd(), 'data', 'feeds', `${name.replace(/[^a-z0-9-]/gi, '-')}.json`);

export function read(name) {
  try {
    const kept = JSON.parse(fs.readFileSync(file(name), 'utf8'));
    return Number.isFinite(kept?.ts) && kept.value != null ? kept : null;
  } catch { return null; }
}

export function keep(name, value, ts = Date.now()) {
  const target = file(name);
  const draft = `${target}.${process.pid}`;
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(draft, JSON.stringify({ ts, value }));
    fs.renameSync(draft, target);
  } catch (err) {
    logger.warn(`answer of ${name} not kept: ${err.code || err.message}`);
    fs.rmSync(draft, { force: true });
  }
}
