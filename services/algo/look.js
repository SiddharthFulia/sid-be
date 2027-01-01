// What the owner sees of the algorithms section. A thread of its own asks (owner.js), because adding up months takes
// longer than a visitor should wait. Counts and sizes, and runs without who and without what was written.

import fs from 'fs';
import { FILE, LIMITS, dayName, dayNo } from './config.js';
import { INDEXES, TABLES, copyTo, openToRead, ready } from './file.js';
import { questions as list } from './list.js';
import { shownRun } from './shown.js';
import { RUN } from './sql.js';
import { LEVELS } from './words.js';

const SUMS = ['runs', 'accepted', 'stars', 'solved'].map((n) => `SUM(${n}) AS ${n}`).join(', ');
export const LOOKS = {
  questions: 'SELECT * FROM algo_questions',                                          // as many lines as there are questions
  byDay: `SELECT day, ${SUMS} FROM algo_days WHERE day >= ? GROUP BY day ORDER BY day`,
  byQuestion: `SELECT question, ${SUMS} FROM algo_days WHERE day >= ? GROUP BY question`,
  counts: 'SELECT day, part, name, n FROM algo_counts WHERE day >= ?',
  totals: 'SELECT people, guests, marks, runs, texts, bytes FROM algo_totals WHERE id = 1',
  newest: `SELECT n.id, p.guest, ${RUN.split(', ').map((c) => `r.${c}`).join(', ')} FROM algo_newest n JOIN algo_runs r ON r.person = n.person AND r.at = n.at JOIN algo_people p ON p.id = n.person WHERE n.id < ? ORDER BY n.id DESC LIMIT ?`,
};
/** Rows of the smaller tables are counted, those of the large ones are in algo_totals. */
const COUNTED = ['algo_questions', 'algo_judged', 'algo_newest', 'algo_days', 'algo_counts', 'algo_used'];

let db = null, q = null, slugs = null;
function open() {
  if (db) return;
  db = openToRead();
  q = { ...ready(db, LOOKS), ...Object.fromEntries(COUNTED.map((name) => [name, db.prepare(`SELECT COUNT(*) FROM ${name}`).pluck()])) };
}
/** All at one moment: one reading for everything in an answer. */
const together = (work) => (...given) => { open(); return db.transaction(work)(...given); };
const nothing = { runs: 0, accepted: 0, stars: 0, solved: 0 };
const addTo = (sum, more) => { for (const k of Object.keys(nothing)) sum[k] += more[k] ?? 0; return sum; };
const sumsOf = (rows, nameOf) => { const out = new Map(); for (const r of rows) for (const name of nameOf(r)) out.set(name, addTo(out.get(name) ?? { name, questions: 0, used: 0, ...nothing }, r)); return [...out.values()]; };

/** Each question with its numbers of the last days and of all time. */
function each(from) {
  const late = new Map(q.byQuestion.all(from).map((r) => [r.question, r]));
  return q.questions.all().filter((x) => list().has(x.slug)).map(({ id, slug, ...ever }) => {
    const { section, level, sections } = list().get(slug), { runs, accepted, stars, solved } = late.get(id) ?? nothing;
    return { slug, section, sections, level, runs, accepted, stars, solved, ever };
  });
}
export const overview = together((days, now) => {
  const today = dayNo(now), from = today - days + 1, all = each(from), counts = q.counts.all(from), perDay = new Map(q.byDay.all(from).map((r) => [r.day, r]));
  const part = (name) => { const out = {}; for (const c of counts) if (c.part === name) out[c.name] = (out[c.name] ?? 0) + c.n; return Object.entries(out).map(([k, n]) => ({ name: k, n })).sort((a, b) => b.n - a.n); };
  const people = new Map(); for (const { day, part: p, name, n } of counts) if (p === 'people') people.set(day, { ...people.get(day), [name]: n });
  const some = (name) => all.reduce((n, x) => n + x.ever[name], 0);
  const levels = new Map(sumsOf(all.map((x) => ({ ...x })), (x) => [x.level]).map((l) => [l.name, l])), count = (rows, key) => rows.map((r) => ({ ...r, questions: all.filter((x) => key(x, r.name)).length, used: all.filter((x) => key(x, r.name) && x.runs).length }));
  return {
    days, from: dayName(from), to: dayName(today),
    now: { ...q.totals.get(), questions: all.length, stars: some('stars'), solved: some('solved') },
    period: { ...all.reduce(addTo, { ...nothing }), newPeople: part('new'), peopleDays: part('people'), used: all.filter((x) => x.runs).length },
    byDay: Array.from({ length: days }, (_, i) => { const { day: _day, ...n } = perDay.get(from + i) ?? { ...nothing }; return { day: dayName(from + i), ...n, guests: people.get(from + i)?.guest ?? 0, accounts: people.get(from + i)?.account ?? 0 }; }),
    byTopic: count(sumsOf(all, (x) => [x.section]), (x, name) => x.section === name).sort((a, b) => b.runs - a.runs || b.stars - a.stars),
    byLevel: count(LEVELS.filter((l) => levels.has(l)).map((l) => levels.get(l)), (x, name) => x.level === name),
    byLang: part('lang'), byVerdict: part('verdict'), by: part('by'), byKind: part('kind'),
  };
});
export const questions = together((days, now) => each(dayNo(now) - days + 1).map(({ sections, ...x }) => x));

/** The newest runs of everybody. Who it was and what they wrote isn't read at all. */
export const runs = together((before, limit, filters) => {
  slugs ??= new Map(q.questions.all().map((x) => [x.id, x.slug]));
  const out = [], most = before ?? Number.MAX_SAFE_INTEGER;
  // At most LIMITS.newest lines, so a filter may simply look at each.
  let at = most, more = true;
  while (out.length <= limit && more) {
    const some = q.newest.all(at, 200);
    more = some.length === 200;
    for (const r of some) { at = r.id; if (Object.entries(filters).every(([k, v]) => !v || v.includes(r[k]))) out.push(r); if (out.length > limit) break; }
  }
  const page = out.slice(0, limit);
  return {
    runs: page.map(({ id, guest, ...r }) => {
      const { id: _id, slug, failed, hasCode, hasError, ...run } = shownRun(r, slugs);
      // What a page calls a test somebody may have written, so only the names of our own are shown.
      return { no: id, slug, ...run, failed: failed && { name: run.by === 'judge' && failed.group !== 'own' ? failed.name : null, group: failed.group }, who: guest ? 'guest' : 'account' };
    }),
    next: out.length > limit ? page.at(-1).id : null, most: LIMITS.newest,
  };
});

const sizeOf = (file) => { try { return fs.statSync(file).size; } catch { return 0; } };
export const tables = together(() => {
  const totals = q.totals.get(), rows = { algo_people: totals.people, algo_marks: totals.marks, algo_runs: totals.runs, algo_texts: totals.texts, algo_totals: 1, ...Object.fromEntries(COUNTED.map((name) => [name, q[name].get()])) };
  return { file: sizeOf(FILE), log: sizeOf(`${FILE}-wal`), most: LIMITS.fileBytes, texts: totals.bytes, tables: Object.keys(TABLES).map((name) => ({ name, rows: rows[name], indexes: Object.entries(INDEXES).filter(([, on]) => on.startsWith(`${name}(`)).map(([i]) => i) })) };
});
/** Bytes of each table with its indexes. This reads the whole file, so it is only done when it is asked for. */
export function sizes() {
  open();
  const out = {};
  for (const { name, bytes } of db.prepare("SELECT name, SUM(pgsize) AS bytes FROM dbstat WHERE aggregate = TRUE GROUP BY name").all()) {
    const table = TABLES[name] ? name : (INDEXES[name] ?? name.replace(/^sqlite_autoindex_(.*)_\d+$/, '$1')).split('(')[0];
    if (TABLES[table]) out[table] = (out[table] ?? 0) + bytes;
  }
  return out;
}
export const copy = copyTo;
export function end() { const was = db; db = q = slugs = null; was?.close(); }
