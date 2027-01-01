// The owner's questions (look.js), asked in a thread that ends two minutes after the last one. It comes after everything
// else when the processor is busy.

import fs from 'fs';
import path from 'path';
import { Side } from '../../helpers/side.js';
import { FLOOR, diskLeft } from '../diskRoom.js';
import { DATA_DIR, LIMITS } from './config.js';
import { ready } from './store.js';

const side = new Side('../services/algo/look.js', { idle: 120_000, heap: 128, nice: 5 });
const HOUR = 3_600_000;
let measured = null;

export async function overview(days) { await ready(); return side.run('overview', [days, Date.now()]); }
export async function questions(days) { await ready(); return { days, questions: await side.run('questions', [days, Date.now()]) }; }
export async function runs(before, limit, filters) { await ready(); return side.run('runs', [before, limit, filters]); }
/** With `sizes` the whole file is read, at most once an hour. */
export async function tables(sizes) {
  await ready();
  const out = await side.run('tables');
  if (sizes && !(measured && Date.now() - measured.at < HOUR)) measured = { at: Date.now(), bytes: await side.run('sizes') };
  return { ...out, disk: diskLeft(), measuredAt: measured?.at ?? null, tables: out.tables.map((t) => ({ ...t, bytes: measured?.bytes[t.name] ?? null })) };
}
/** Once a day, from the clean-up: a copy of who starred and solved what (file.js). LIMITS.copies of them stay. true: one was made. */
export async function copyOnceADay(now = Date.now()) {
  const folder = path.join(DATA_DIR, 'copies'), name = `algo-${new Date(now).toISOString().slice(0, 10)}.db`;
  const there = () => { try { return fs.readdirSync(folder).filter((f) => /^algo-\d{4}-\d\d-\d\d\.db$/.test(f)).sort(); } catch { return []; } };
  if (there().includes(name) || diskLeft() < FLOOR) return false;
  await ready();
  await side.run('copy', [path.join(folder, name)]);
  for (const old of there().slice(0, -LIMITS.copies)) fs.rmSync(path.join(folder, old), { force: true });
  return true;
}
export const endLooking = () => side.end();
