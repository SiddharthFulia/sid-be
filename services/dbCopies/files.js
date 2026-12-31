// The folder with the copies of the database: its names, what lies in it, and what goes.
// This file doesn't open the database, so the program that npm runs on a deploy can use it
// before the new version has touched any table (services/aiVideo/db.js makes tables when it is loaded).

import fs from 'fs';
import path from 'path';
import { int } from '../editor/config.js';

export const DB = path.join(process.cwd(), 'data', 'sid.db');
export const FOLDER = path.join(process.cwd(), 'data', 'copies');
export const LOCK = path.join(FOLDER, 'lock');           // an empty SQLite file. Whoever makes a copy holds it, and the system lets go of it when they die
const ERROR = path.join(FOLDER, 'last-error');           // one of WORDS, or nothing. No .json: nodemon would restart a developer's server
export const KEEP = 3;
export const DAY = 86_400_000;
export const LONGEST = int('COPIES_MAX_MINUTES', 30) * 60_000;     // writing one. While it is written, the write-ahead log of the database only grows

// night: every night. deploy: before a new version with new tables starts. start: the server found none from the last day.
export const WHY = ['night', 'deploy', 'start'];
// What the figures may say about the last one that failed. Never the words of an error: there are paths in them.
export const WORDS = ['no room', 'damaged', 'much smaller', 'too slow', 'interrupted', 'failed'];

const STAMP = `sid-(\\d{4}-\\d\\d-\\d\\d)T(\\d\\d)-(\\d\\d)-(\\d\\d)-(\\d{3})Z-(${WHY.join('|')})`;
const GOOD = new RegExp(`^${STAMP}\\.db$`);
const UNFINISHED = new RegExp(`^${STAMP}\\.part(-journal|-wal|-shm)?$`);
/** 'sid-2026-12-31T22-35-00-000Z-night', without an ending. The time is UTC. */
export const nameFor = (at, why) => `sid-${new Date(at).toISOString().replace(/[:.]/g, '-')}-${why}`;

const names = () => { try { return fs.readdirSync(FOLDER); } catch { return []; } };
const plainFile = (name) => { try { const s = fs.lstatSync(path.join(FOLDER, name)); return s.isFile() ? s : null; } catch { return null; } };

/** The good copies, the newest first. A file only gets such a name after its check. */
export function copies() {
  const list = [];
  for (const name of names()) {
    const [, day, h, m, s, ms, why] = GOOD.exec(name) || [];
    const at = `${day}T${h}:${m}:${s}.${ms}Z`, bytes = day && !Number.isNaN(Date.parse(at)) && plainFile(name)?.size;
    if (bytes) list.push({ name, at, why, bytes });
  }
  return list.sort((a, b) => (a.at < b.at ? 1 : -1));
}
export const isFresh = (copy, now = Date.now()) => { const age = now - Date.parse(copy?.at); return age > -60_000 && age < DAY; };

// The two that remove something. Only plain files with a name from above, only in this folder,
// and only called by the one who holds the lock.

/** What a copy left that was interrupted. */
export function clearUnfinished() {
  for (const name of names()) if (UNFINISHED.test(name) && plainFile(name)) fs.rmSync(path.join(FOLDER, name), { force: true });
}
/** The oldest go until KEEP are left. Never the one that was just made, even if the clock was wrong. What can't go now goes next time. */
export function dropOldest(made) {
  for (const { name } of copies().filter((c) => c.name !== made).slice(KEEP - 1)) try { fs.rmSync(path.join(FOLDER, name), { force: true }); } catch { /* somebody has it open on Windows */ }
}

export function noteError(word = '') { try { fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 }); fs.writeFileSync(ERROR, word); } catch { /* a full disk: the time of the last good copy says enough */ } }
export function lastError() { try { const word = fs.readFileSync(ERROR, 'utf8').trim(); return WORDS.includes(word) ? word : null; } catch { return null; } }
