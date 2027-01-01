// The thread that writes data/algo/algo.db, the only one. store.js gives it what has come together since the last time,
// it does all of that in one transaction, and everybody gets their answer when that is on the disk. So a hundred people
// who press at once wait for the disk once, and the API doesn't wait for it at all.

import { LIMITS, dayNo } from './config.js';
import { deeds } from './deeds.js';
import { openToWrite, ready } from './file.js';
import { questions } from './list.js';
import { WRITES } from './sql.js';

const LONG = 60;            // ms of work in one step. What is left over comes first in the next one
const SHORT = 40;           // the same for tidying, which nobody waits for
let db = null, q = null, does = null, one = null, all = null, full = false;

/** Opens the file, makes what is missing in it, and writes down new questions. */
export function open() {
  if (db) return true;
  const file = openToWrite();
  try {
    q = ready(file, WRITES);
    const there = new Set(q.questions.all().map((x) => x.slug)), missing = [...questions().keys()].filter((slug) => !there.has(slug));
    if (missing.length) file.transaction(() => { for (const slug of missing) q.addQuestion.run(slug); }).immediate();
  } catch (err) { file.close(); throw err; }
  db = file;
  does = deeds(q);
  one = db.transaction((deed, given) => does[deed](given));
  all = db.transaction((list) => {
    const answers = [], until = performance.now() + LONG;
    for (const [deed, given] of list) {
      // Each stands for itself: what goes wrong with one takes nothing from the others.
      try { answers.push({ ok: one(deed, given) }); } catch (err) {
        if (!db.inTransaction) throw err;                     // the disk is full, for instance: then all of it is undone
        answers.push({ no: err.name === 'AlgoError' ? { status: err.status, code: err.code, message: err.message, more: err.more } : { fault: err.code ?? err.message } });
      }
      if (performance.now() > until) break;
    }
    return answers;
  });
  return true;
}

/** list: [[deed, what it needs]]. Does as many of them as fit into one step. Gives { answers: [{ ok } or { no }], changed: numbers for everybody that are others now, wiped }. */
export function batch(list) {
  open();
  const answers = all.immediate(list);
  return { answers, ...does.after() };
}

/** Takes the write-ahead log into the file and empties it: what was deleted still stands in there. false: somebody was reading, so again later. */
export function cut() {
  open();
  return db.pragma('wal_checkpoint(TRUNCATE)')[0].busy === 0;
}

const pages = (name) => db.pragma(name, { simple: true });
const usedBytes = () => (pages('page_count') - pages('freelist_count')) * pages('page_size');
const inOne = (work) => db.transaction(work).immediate();

/**
 * Once an hour, a piece at a time, so that nobody waits long: what is over its time, and when the file is full the codes
 * and errors of who was away longest, guests before accounts. Never a run, a star or a solved question.
 * more: there is some left. tight: it is full and nobody is left to take from, so new runs come without their code.
 */
export function tidy(now) {
  open();
  const today = dayNo(now), done = { guests: 0, histories: 0, codes: 0, lines: 0 };
  // Somebody with a long history takes as long as a hundred stars, so a step ends after a while and not after a number.
  const each = (list, work) => inOne(() => { const until = performance.now() + SHORT; let n = 0; for (const p of list) { work(p); n += 1; if (performance.now() > until) break; } return n; });
  const less = (what) => (p) => { does[what](p); does.keepPerson(p); };
  done.histories = each(q.oldHistory.all(today - LIMITS.historyDays), less('forgetHistory'));
  done.guests = each(q.oldGuests.all({ day: today - LIMITS.guestDays }), does.forgetPerson);
  const bytes = usedBytes();
  if (bytes > LIMITS.fileBytes) full = true; else if (bytes < LIMITS.fileBytes * 0.9) full = false;
  // No guest who was here since yesterday, and no account that was here in the last months.
  if (full) {
    const guests = q.oldTexts.all(1, today - 1), list = guests.length ? guests : q.oldTexts.all(0, today - LIMITS.historyDays);
    done.codes = each(list, less('forgetTexts'));
  }
  done.lines = inOne(() => q.oldJudged.run(today - LIMITS.judgedDays).changes + q.oldUsed.run(today).changes + q.oldDays.run(today - LIMITS.countDays).changes + q.oldCounts.run(today - LIMITS.countDays).changes);
  const [{ id = 0 } = {}] = db.prepare('SELECT MAX(id) AS id FROM algo_newest').all();
  if (id > LIMITS.newest) done.lines += inOne(() => q.oldNewest.run({ id: id - LIMITS.newest }).changes);
  // Empty pages go back to the disk, 2 MB at a time. A few stay for what comes next.
  const spare = pages('freelist_count') > 4096;
  if (spare) db.pragma('incremental_vacuum(512)');
  return { ...done, tight: bytes > LIMITS.fileBytes && !done.codes, more: done.histories > 0 || done.guests > 0 || done.codes > 0 || done.lines > 1000 || spare, ...does.after() };
}
/** Is there room for more codes? Asked with every start and every hour. */
export const room = () => { open(); return { bytes: usedBytes(), most: LIMITS.fileBytes }; };

export function end() { const was = db; db = q = null; was?.close(); }
