// The folder with the copies of the database: its names, what lies in it, and what goes.
// This file doesn't open the database, so the program that npm runs on a deploy can use it
// before the new version has touched any table (services/aiVideo/db.js makes tables when it is loaded).

import fs from 'fs';
import path from 'path';
import { int } from '../editor/config.js';

export const DB = path.join(process.cwd(), 'data', 'sid.db');
export const FOLDER = path.join(process.cwd(), 'data', 'copies');
export const LOCK = path.join(FOLDER, 'lock');           // an empty SQLite file. Whoever makes a copy holds it, and the system lets go of it when they die
const NOTES = path.join(FOLDER, 'notes');                // see `note`. No .json: nodemon would restart a developer's server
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

const timeOf = (name) => {
  const [, day, h, m, s, ms, why] = GOOD.exec(`${name}.db`) || [];
  const at = `${day}T${h}:${m}:${s}.${ms}Z`;
  return day && !Number.isNaN(Date.parse(at)) ? { at, why } : null;
};

const names = () => { try { return fs.readdirSync(FOLDER); } catch { return []; } };
const plainFile = (name) => { try { const s = fs.lstatSync(path.join(FOLDER, name)); return s.isFile() ? s : null; } catch { return null; } };

/**
 * One line about a try to make a copy, `name` without an ending says when and why:
 *   { name, pid }                       it has begun
 *   { name, bytes, writeMs, checkMs }   it has passed its check
 *   { name, error }                     one of WORDS
 * Every line begins with the line break, so half a line from a crash spoils only itself.
 */
export function note(name, what) { try { fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 }); fs.appendFileSync(NOTES, `\n${JSON.stringify({ name, ...what })}`); } catch { /* a full disk: a copy without its line doesn't count as checked */ } }

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };
/** Every try there was, the oldest first: { name, at, why, bytes, writeMs, checkMs, error, running }. */
export function tries(now = Date.now()) {
  let text = '';
  try { text = fs.readFileSync(NOTES, 'utf8'); } catch { /* none yet */ }
  const all = new Map();
  for (const line of text.split('\n')) {
    let one = null;
    try { one = JSON.parse(line); } catch { /* half a line */ }
    const time = timeOf(one?.name);
    if (time) all.set(one.name, { ...all.get(one.name), ...one, ...time });
  }
  return [...all.values()].map(({ pid, ...one }) => {
    if (one.error || one.bytes) return { ...one, error: one.error && (WORDS.includes(one.error) ? one.error : 'failed') };
    // It said that it began, and nothing after that: it is still at it, or it was ended from outside.
    const running = now - Date.parse(one.at) < 3 * LONGEST && alive(pid);
    return { ...one, running, error: running ? undefined : 'interrupted' };
  });
}
/** Only the one who holds the lock. Some months of notes are enough. */
export function shortenNotes() {
  try {
    const lines = fs.readFileSync(NOTES, 'utf8').split('\n').filter(Boolean);
    if (lines.length < 400) return;
    fs.writeFileSync(`${NOTES}.new`, `\n${lines.slice(-200).join('\n')}`);
    fs.renameSync(`${NOTES}.new`, NOTES);
  } catch { /* then they stay long */ }
}

/** The copies, the newest first. A file only gets such a name after its check; `checked` says that the notes know of it too, and that the file has not changed its size since. */
export function copies(all = tries()) {
  const list = [];
  for (const file of names()) {
    const name = file.slice(0, -3), time = GOOD.test(file) && timeOf(name), bytes = time && plainFile(file)?.size;
    if (!bytes) continue;
    const { bytes: then, writeMs = null, checkMs = null } = all.find((t) => t.name === name) ?? {};
    list.push({ name: file, ...time, bytes, checked: then === bytes && checkMs !== null, writeMs, checkMs });
  }
  return list.sort((a, b) => (a.at < b.at ? 1 : -1));
}
export const isFresh = (copy, now = Date.now()) => { const age = now - Date.parse(copy?.at); return age > -60_000 && age < DAY; };

/**
 * The copy after which tables may change, or null: made by the last try there was, checked, and from
 * the last 24 hours. One that failed or still runs after a good one says no: a deploy whose own copy
 * failed must not change anything, however good the one from last night is.
 */
export function freshCopy() {
  const all = tries(), last = all.at(-1), copy = last && copies(all).find((c) => c.name === `${last.name}.db`);
  return copy?.checked && isFresh(copy) ? copy : null;
}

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
