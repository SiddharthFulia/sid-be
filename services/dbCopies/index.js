// The server keeps copies of its own database: data/copies, beside data/sid.db.
//
//   sid-2026-12-31T22-35-00-000Z-night.db     every night (crons/databaseCopy.js)
//   sid-2027-01-02T09-12-40-511Z-deploy.db    before a version with new tables starts, or any version when
//                                             there is none from the last day: npm runs
//                                             scripts/copy-before-deploy.mjs after `npm install`, and at
//                                             that time the version before still runs
//   sid-2027-01-02T09-15-00-020Z-start.db     a minute after a start that found none from the last day
//
// The time is UTC. At most three, and the oldest goes only when the new one has passed its check.
// workers/databaseCopy.js makes them, one at a time, for this process and for the deploy.
// Beside them lies `notes`, a line for the beginning and the end of every try.
// /api/stats shows the last copy, /api/admin/db-stats (vault) all of them and the last error.
//
// They help against a mistake and against a damaged file. They do NOT help when the disk or the
// whole server is lost: they lie on the same disk. And what is deleted on the site stays in them
// until they have gone, usually three days.
//
// Only sid.db is copied here. These lie in files of their own, and no deploy waits for a copy of them:
//   data/algo/algo.db      stars, solved questions and runs of /algorithms: two copies of its own, db/schema/algo.md
//   data/ml/private.db     what belongs to trainings: no copy on purpose, db/schema/ml.md
//   data/judge/judge.db    programs that wait or run: no copy on purpose, all of it goes within the hour, db/schema/judge.md
//
// ── Going back to a copy ──
//
// Everything written since the copy is lost, so look first whether a few rows out of it will do:
//   sqlite3 data/copies/<copy>.db "SELECT …"
// Else, on the server, and while nobody deploys:
//
//   pm2 stop sid-be sid-be-consumer sid-be-editor sid-be-judge
//                                                     the first three have the database open. The rooms of
//                                                     /play belong to sid-be. face-service may run on
//   cd /home/ubuntu/sid-be/data
//   mkdir set-aside
//   mv sid.db sid.db-wal sid.db-shm set-aside/        all that there are of the three. An old -wal beside
//                                                     another sid.db would be written into it and ruin it
//   mv judge/judge.db* set-aside/                     the judge knows accounts by their number, and a copy
//                                                     gives the numbers after it out again. algo.db stays:
//                                                     it also knows when an account was made
//   cp copies/<copy>.db sid.db                        copied, not moved. There is no -wal or -shm to it
//   pm2 restart sid-be sid-be-consumer sid-be-editor sid-be-judge
//
// What was set aside can go when all is well. tests/dbCopies/back.test.mjs does exactly this.
//
// ── A new part of the server with tables of its own ──
//
//   its tables are there      → it runs, whatever the copies are doing
//   they are not              → it asks mayAddTables(). Yes: it makes them. No: it stays off, makes nothing,
//                               and asks again with the next request
//
// Yes means: the last try to make a copy went well, was checked, and is from the last 24 hours.
// Usually the deploy has made the copy already. If its copy failed, the answer is no, also with a good
// one from last night, until the next one is good: a minute after the start, or in the night, or, when
// there was no room for it, a quarter of an hour after there is some again.
// services/chess/owners.js does this for new columns.
// COPIES=off in .env: no copies at all, and nothing waits for one.

import { fork } from 'child_process';
import { fileURLToPath } from 'url';
import logger from '../../helpers/logger.js';
import { db } from '../aiVideo/db.js';
import { int } from '../editor/config.js';
import { freeBytes } from '../editor/storage.js';
import { FLOOR, diskLeft } from '../diskRoom.js';
import { LONGEST, copies, freshCopy, nameFor, note, tries } from './files.js';

const WORKER = fileURLToPath(new URL('../../workers/databaseCopy.js', import.meta.url));
// Only where the site runs, not on a developer's machine. COPIES=on or off decides otherwise.
const ON = process.env.COPIES ? process.env.COPIES === 'on' : process.env.NODE_ENV === 'production';
const SOON = int('COPIES_SOON_SECONDS', 60) * 1000;
const AGAIN = int('COPIES_AGAIN_SECONDS', 900) * 1000;
const KNOWN = 5000;                       // ms a look into the folder counts
const MB = 1024 * 1024;

let child = null, soon = null, again = null, stopping = false;
let seen = { until: 0 };
const now = () => { if (Date.now() > seen.until) { const all = tries(); seen = { all, list: copies(all), until: Date.now() + KNOWN }; } return seen; };
const mb = (bytes) => Math.round((bytes / MB) * 10) / 10;
/** null when the database can't even say that: /api/stats has to answer all the same. */
const databaseMb = () => { try { return mb(db.pragma('page_count', { simple: true }) * db.pragma('page_size', { simple: true })); } catch { return null; } };

/** May a new version change tables? The top of this file says when. Where no copies are made, there is nothing to wait for. Always looked up anew. */
export const mayAddTables = () => !ON || freshCopy() !== null;

/** For /api/stats, open to everybody. */
export function publicFigures() {
  const { list: [last, ...older] } = now();
  if (!last) return { copies: 0, lastCopyAt: null, lastCopyMb: null, lastCopyChecked: false, lastCopyWhy: null, databaseMb: databaseMb() };
  return { copies: older.length + 1, lastCopyAt: last.at, lastCopyMb: mb(last.bytes), lastCopyChecked: last.checked, lastCopyWhy: last.why, databaseMb: databaseMb() };
}
/**
 * For the owner, behind the vault. `lastError` is one of WORDS in files.js and stays when a later copy went
 * well: a deploy whose copy failed is to be seen afterwards too. Its time says which came last.
 */
export function ownerFigures() {
  seen.until = 0;
  const { list, all } = now(), failed = all.findLast((t) => t.error);
  return {
    ...publicFigures(),
    lastError: failed?.error ?? null, lastErrorAt: failed?.at ?? null, lastErrorWhy: failed?.why ?? null,
    running: child !== null || all.some((t) => t.running),
    list: list.map(({ at, why, bytes, checked, writeMs, checkMs }) => ({ at, mb: mb(bytes), why, checked, writeMs, checkMs })),
  };
}

/** Starts a copy and doesn't wait for it. The promise is for those who want to know: true when it is good. */
export function makeCopy(why) {
  if (!ON || stopping || child) return Promise.resolve(false);
  return new Promise((done) => {
    let said = null, late = false;
    const over = (words) => {
      child = null; seen.until = 0;
      if (said?.copy) logger.info(`database copied: ${mb(said.copy.bytes)} MB, written in ${said.copy.writeMs} ms, checked in ${said.copy.checkMs} ms, ${said.copy.count} copies`);
      else if (said?.busy) logger.info('database not copied: another process is at it');
      else if (!stopping) {
        if (!said) note(nameFor(Date.now(), why), { error: late ? 'too slow' : 'interrupted' });
        logger.error(`database NOT copied: ${said ? `${said.error}, ${said.detail}` : late ? 'too slow' : `interrupted, ${words}`}. The copies before it stay.`);
      }
      done(!!said?.copy);
    };
    let mine;
    try { mine = fork(WORKER, [why, String(freeBytes() - diskLeft())], { execArgv: process.execArgv.filter((a) => !a.startsWith('--inspect')), stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true }); } catch (err) { over(err.message); return; }
    const timer = setTimeout(() => { late = true; mine.kill('SIGKILL'); }, 2 * LONGEST).unref();       // it stops writing by itself after LONGEST
    child = mine;
    mine.on('message', (m) => { said = m; });
    mine.once('error', (err) => { if (!mine.pid) over(err.message); });
    // Not `exit`: that can come before the last message has been read.
    mine.once('close', (code, signal) => { clearTimeout(timer); over(signal || `code ${code}`); });
  });
}

/**
 * The disk was full, its owner has cleaned it, and new tables still wait for a copy: nobody should have
 * to restart the server for that, or wait for the night. Whatever else went wrong with a copy isn't
 * tried over and over.
 */
function whenThereIsRoom() {
  if (child || mayAddTables()) return;
  const last = tries().at(-1);
  if (last?.running || (last?.error && last.error !== 'no room')) return;
  if (diskLeft() - (databaseMb() ?? 0) * MB > FLOOR) makeCopy('start');
}

/** Once the server listens. */
export function startCopies() {
  const { copies: count, lastCopyAt } = publicFigures();
  logger.info(`database: ${databaseMb()} MB, ${count} good copies, the last from ${lastCopyAt ?? 'never'}${ON ? '' : ' (none are made here)'}`);
  if (!ON) return;
  soon = setTimeout(() => { if (!mayAddTables()) makeCopy('start'); }, SOON);
  soon.unref();
  again = setInterval(() => { try { whenThereIsRoom(); } catch (err) { logger.warn(`database copies: ${err.message}`); } }, AGAIN);
  again.unref();
}

/** What is unfinished stays unfinished: the next copy clears it away. Nobody waits for it. */
export function stopCopies() {
  stopping = true;
  clearTimeout(soon);
  clearInterval(again);
  child?.kill('SIGKILL');
}
