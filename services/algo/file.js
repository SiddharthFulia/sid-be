// The tables of this section, in a file of their own: data/algo/algo.db. Why, how large they get and what is kept how
// long is in db/schema/algo.md.
//
// One thread writes (write.js), everybody reads. `synchronous = FULL`: what was answered is on the disk, also when the
// power goes. Whatever is deleted is overwritten.

import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { DATA_DIR, FILE } from './config.js';

const COUNT = (name) => `${name} INTEGER NOT NULL DEFAULT 0 CHECK (${name} >= 0)`;
// Apart from the words CREATE TABLE, because services/dbCopies reads the tables of sid.db out of the source, and looks
// for a copy of it from before each new one. These are in another file.
// Times are ms since 1970, days are days since 1970. Words have numbers: words.js.
export const TABLES = {
  // Somebody: 'a:' and the number of an account with the time it was made at, or 'k:' and a hash of the key of a browser.
  // day, today: how many runs on that day. runs, texts, bytes: what is kept now.
  algo_people: `id INTEGER PRIMARY KEY, who TEXT NOT NULL UNIQUE CHECK (length(who) BETWEEN 3 AND 42), born TEXT, guest INTEGER NOT NULL,
    seen INTEGER NOT NULL, day INTEGER NOT NULL DEFAULT 0, ${['today', 'runs', 'texts', 'bytes'].map(COUNT).join(', ')}`,
  // stars, solved: what everybody sees. tried: people with a run. done: those of them who solved it, wherever it was checked.
  algo_questions: `id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 120), ${['stars', 'solved', 'tried', 'done', 'runs', 'accepted'].map(COUNT).join(', ')}`,
  // One person and one question. star, solved: since when. lang, ms: of the last right one. langs: one bit for each language.
  // runs: how many ever, tried: the last one. counted: the day since which it stands in the number for everybody, or 0.
  algo_marks: `person INTEGER NOT NULL, question INTEGER NOT NULL, star INTEGER, solved INTEGER, lang INTEGER, langs INTEGER NOT NULL DEFAULT 0, ms INTEGER,
    tried INTEGER, runs INTEGER NOT NULL DEFAULT 0, counted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (person, question)) WITHOUT ROWID`,
  // at is the id of a run too: one person has no two with the same. code, error: where the texts are, NULL when they are not kept.
  algo_runs: `person INTEGER NOT NULL, at INTEGER NOT NULL, question INTEGER NOT NULL, kind INTEGER NOT NULL, lang INTEGER NOT NULL, version TEXT, verdict INTEGER NOT NULL,
    by INTEGER NOT NULL, passed INTEGER NOT NULL, total INTEGER NOT NULL, ms INTEGER, memory INTEGER, failed TEXT, failedIn INTEGER, code INTEGER, error INTEGER,
    PRIMARY KEY (person, at)) WITHOUT ROWID`,
  algo_texts: 'id INTEGER PRIMARY KEY, person INTEGER NOT NULL, print INTEGER NOT NULL, body BLOB NOT NULL',
  // Which runs of our own judge are written down already.
  algo_judged: 'run TEXT PRIMARY KEY NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL) WITHOUT ROWID',
  // The last runs of everybody, for the owner.
  algo_newest: 'id INTEGER PRIMARY KEY, person INTEGER NOT NULL, at INTEGER NOT NULL',
  // Numbers by day, nothing of anybody. stars, solved: those of that day that still stand.
  algo_days: `day INTEGER NOT NULL, question INTEGER NOT NULL, ${['runs', 'accepted', 'stars', 'solved'].map(COUNT).join(', ')}, PRIMARY KEY (day, question)) WITHOUT ROWID`,
  algo_counts: `day INTEGER NOT NULL, part TEXT NOT NULL, name TEXT NOT NULL, ${COUNT('n')}, PRIMARY KEY (day, part, name)) WITHOUT ROWID`,
  // How much came from one address today, under a hash of it.
  algo_used: `bucket TEXT NOT NULL, day INTEGER NOT NULL, ${COUNT('n')}, PRIMARY KEY (day, bucket)) WITHOUT ROWID`,
  algo_totals: `id INTEGER PRIMARY KEY CHECK (id = 1), ${['people', 'guests', 'marks', 'runs', 'texts', 'bytes'].map(COUNT).join(', ')}`,
};
export const INDEXES = {
  algo_people_history: 'algo_people(seen) WHERE guest = 1 AND runs > 0',
  algo_people_guests: 'algo_people(seen) WHERE guest = 1',
  algo_people_texts: 'algo_people(guest, seen) WHERE texts > 0',
  algo_texts_person: 'algo_texts(person, print)',
  algo_judged_day: 'algo_judged(day)',
  algo_newest_person: 'algo_newest(person, at)',
};

export function openToWrite() {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const db = new Database(FILE, { timeout: 500 });
  db.pragma('auto_vacuum = INCREMENTAL');                     // counts only before the first table
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  db.pragma('wal_autocheckpoint = 0');                        // settle.js does it, so that nobody waits for it
  db.pragma('secure_delete = ON');
  db.pragma('cache_size = -32768');
  db.transaction(() => make(db)).immediate();
  return db;
}
function make(db) {
  for (const [name, columns] of Object.entries(TABLES)) db.exec(`CREATE TABLE IF NOT EXISTS ${name} (${columns.endsWith('ROWID') ? columns : `${columns})`}`);
  for (const [name, on] of Object.entries(INDEXES)) db.exec(`CREATE INDEX IF NOT EXISTS ${name} ON ${on}`);
  db.exec('INSERT INTO algo_totals (id) VALUES (1) ON CONFLICT (id) DO NOTHING');
}
/**
 * A copy without the runs and what was written in them: who starred and solved what, and the numbers. It is a whole
 * algo.db, so putting it in the place of a broken one is all there is to do. Nobody waits for it: it only reads.
 */
export function copyTo(file) {
  const fresh = `${file}.new`;
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.rmSync(fresh, { force: true });
  const db = new Database(fresh);
  try {
    db.pragma('auto_vacuum = INCREMENTAL'); db.pragma('journal_mode = OFF'); db.pragma('synchronous = OFF');
    db.prepare('ATTACH ? AS live').run(FILE);
    db.transaction(() => {
      make(db);
      db.exec('DELETE FROM algo_totals');
      for (const name of ['algo_people', 'algo_questions', 'algo_marks', 'algo_days', 'algo_counts', 'algo_totals']) db.exec(`INSERT INTO main.${name} SELECT * FROM live.${name}`);
      db.exec('UPDATE algo_people SET runs = 0, texts = 0, bytes = 0');
      db.exec('UPDATE algo_totals SET runs = 0, texts = 0, bytes = 0');
    })();
    // Without `main` the live file would be read from end to end as well.
    if (db.pragma('main.quick_check(1)', { simple: true }) !== 'ok') throw Object.assign(new Error('the copy is not whole'), { code: 'NOT_WHOLE' });
  } catch (err) { db.close(); fs.rmSync(fresh, { force: true }); throw err; }
  db.close();
  const to = fs.openSync(fresh, 'r+'); try { fs.fsyncSync(to); } finally { fs.closeSync(to); }
  fs.renameSync(fresh, file);
}
export const openToRead = () => new Database(FILE, { readonly: true, fileMustExist: true });
/** Every question of a list, ready to be asked. */
export const ready = (db, sql) => Object.fromEntries(Object.entries(sql).map(([name, text]) => [name, db.prepare(text)]));
