// Stars, solved ones and runs of the algorithms section, for the API. Writing is done by a thread (write.js), everything
// that comes while it is at work goes together in the next step. Reading is done here, on a connection that can only
// read: every question is about one person and takes less than a few ms.

import fs from 'fs';
import zlib from 'zlib';
import { Side } from '../../helpers/side.js';
import { etagOf } from '../../helpers/asBytes.js';
import logger from '../../helpers/logger.js';
import { NoRoom } from '../diskRoom.js';
import { FILE, LIMITS } from './config.js';
import { AlgoError, busy, notYet } from './errors.js';
import { openToRead, ready as prepared } from './file.js';
import { questions } from './list.js';
import { READS, runsSql } from './sql.js';

const side = new Side('../services/algo/write.js', { idle: 600_000, heap: 96 });
const log = new Side('../services/algo/settle.js', { idle: 60_000, heap: 32, nice: 5 });
const sizeOf = (file) => { try { return fs.statSync(file).size; } catch { return 0; } };
const AGAIN = 60_000, FRESH = 60_000, CUT = 250;
const say = (what, err) => logger.error(`Algorithms: ${what}`, err.code ?? err.message);

// ── Opening ─────────────────────────────────────────────────────

let db = null, q = null, opening = null, failed = 0;
const numbers = new Map();            // id -> { slug, stars, solved }
const ids = new Map();
export const slugs = new Map();         // id -> slug
let loadedAt = 0;

function load() {
  for (const { id, slug, stars, solved } of q.questions.all()) { numbers.set(id, { slug, stars, solved }); ids.set(slug, id); slugs.set(id, slug); }
  loadedAt = Date.now(); shown = null;
}
/** Waits until the tables can be used, or says 503. The first one who asks opens them. */
export async function ready() {
  if (db) return;
  if (Date.now() - failed < AGAIN && failed <= Date.now()) throw notYet();
  opening ??= (async () => {
    try {
      await side.run('open');
      const file = openToRead();
      q = prepared(file, READS); db = file;
      load();
    } catch (err) { failed = Date.now(); say('the tables could not be opened, stars and history stay off', err); throw notYet(); } finally { opening = null; }
  })();
  await opening;
}
export const isOpen = () => db !== null;
/** The number of a question that can be starred and solved now, or null. */
export const idFor = (slug) => (typeof slug === 'string' && questions().has(slug) ? ids.get(slug) ?? null : null);
export const slugFor = (id) => slugs.get(id) ?? null;

// ── Writing ─────────────────────────────────────────────────────

let line = [], going = false, cutting = null, since = 0, settling = null, rest = null;
const SETTLE = 300, REST = 1500;      // writes, or ms without one: then the log is taken into the file (settle.js)
const LONGEST = 64 * 1024 * 1024;     // with more in it the log is emptied, and who writes waits for that
/** Does one deed of deeds.js. The promise is kept when it is on the disk. */
export async function write(deed, given) {
  await ready();
  if (line.length >= LIMITS.line) throw busy();
  return new Promise((done, fail) => { line.push({ deed, given, done, fail }); go(); });
}
function hear({ changed = [], wiped }) {
  for (const { id, stars, solved } of changed) { const n = numbers.get(id); if (n) Object.assign(n, { stars, solved }); }
  if (changed.length) shown = null;
  if (wiped) cutSoon();
}
/** What comes while this is under way stays in the log until the next time, so after a busy hour it is done once more. */
function settle() {
  since = 0;
  settling = log.run('settle').catch((err) => { say('the log could not be taken into the file', err); }).finally(() => { settling = null; });
}
function restSoon() {
  clearTimeout(rest);
  rest = since ? setTimeout(() => { if (settling) restSoon(); else if (!going && since) settle(); }, REST).unref() : null;
}
async function go() {
  if (going) return;
  going = true;
  while (line.length) {
    const some = line.splice(0, LIMITS.batch);
    try {
      const { answers, ...more } = await side.run('batch', [some.map(({ deed, given }) => [deed, given])]);
      hear(more);
      line.unshift(...some.splice(answers.length));
      since += answers.length;
      some.forEach(({ deed, done, fail }, i) => {
        const { ok, no } = answers[i];
        if (!no) done(ok);
        else if (no.fault) { say(`${deed} did not work`, { code: no.fault }); fail(new AlgoError(500, 'FAILED', 'That did not work. Try again in a minute.')); } else fail(new AlgoError(no.status, no.code, no.message, no.more));
      });
    } catch (err) {
      // All of it was undone, and nobody was told anything else.
      say(`${some.length} changes could not be written`, err);
      const why = /^SQLITE_FULL/.test(err.code) ? new NoRoom('The server is short of room and can\'t keep anything new right now.') : busy();
      for (const { fail } of some) fail(why);
    }
    if (since >= SETTLE && !settling) {
      settle();
      if (sizeOf(`${FILE}-wal`) > LONGEST) await side.run('cut').catch((err) => { say('the log could not be emptied', err); });
    }
  }
  going = false;
  restSoon();
}
/** What was deleted is out of the log a moment later. Nobody waits for it. */
function cutSoon(after = CUT) {
  cutting ??= setTimeout(async () => {
    cutting = null;
    try { if (!await side.run('cut')) cutSoon(Math.min(after * 4, 30_000)); } catch (err) { say('the log could not be emptied', err); }
  }, after).unref();
}
let tight = false;
/** Is the file so full that new runs come without their code? */
export const isTight = () => tight;
/** See write.js. */
export async function tidy(now = Date.now()) {
  await ready();
  const sum = { guests: 0, histories: 0, codes: 0, lines: 0 };
  for (let round = 0, more = true; more && round < 20_000; round++) {
    const from = performance.now(), done = await side.run('tidy', [now]);
    hear(done);
    for (const k of Object.keys(sum)) sum[k] += done[k];
    ({ more, tight } = done);
    // At least half of the time belongs to who writes.
    if (more) await new Promise((r) => { setTimeout(r, Math.max(30, performance.now() - from)); });
  }
  return sum;
}
/** Waits for what was begun, and closes the file. */
export async function close() {
  while (going) await new Promise((r) => { setTimeout(r, 5); });
  clearTimeout(cutting); cutting = null;
  clearTimeout(rest); rest = null;
  if (!db) return;
  db.close(); db = null; q = null;
  await settling; log.end();
  await side.run('end').catch(() => {});
  side.end();
}

// ── Numbers for everybody ───────────────────────────────────────

let shown = null;
/** { plain, zipped, etag }: the answer to GET /counts, from memory. It is made when somebody asks and a number has changed. */
export function counts() {
  if (Date.now() - loadedAt > FRESH) load();                // whoever changed the file from outside is heard within a minute
  if (shown) return shown;
  const stars = {}, solved = {}, all = questions();
  for (const n of numbers.values()) { if (!all.has(n.slug)) continue; if (n.stars) stars[n.slug] = n.stars; if (n.solved) solved[n.slug] = n.solved; }
  const plain = Buffer.from(JSON.stringify({ status: true, message: 'ok', data: { stars, solved } }));
  shown = { plain, zipped: plain.length > 1024 ? zlib.gzipSync(plain, { level: 5 }) : null, etag: etagOf(plain) };
  return shown;
}

// ── Reading for one person ──────────────────────────────────────

/** The line of somebody, or undefined. */
export function personOf({ owner, born = null }) {
  const p = q.person.get(owner);
  return p && (p.guest || p.born === born) ? p : undefined;
}
export const marksOf = (person) => q.marks.all({ person });
export const runOf = (person, at) => q.run.get({ person, at });
export const textOf = (person, id) => (id === null ? null : q.body.get(id, person)?.body ?? null);
export const runsOf = (person) => q.all.all({ person });
export const daysOf = (person, from, offset) => q.days.all({ person, from, offset });
export const accountsAfter = (after) => q.accounts.all({ after });

const lists = new Map();
/** filters: { verdict, lang, question }, each a list of numbers or missing. before: only older ones. */
export function listOf(person, filters, before, limit) {
  const names = Object.keys(filters).filter((k) => filters[k]).sort(), key = names.join();
  if (!lists.has(key) || lists.get(key).db !== db) { const sql = runsSql(names); lists.set(key, { db, page: db.prepare(sql.page), count: db.prepare(sql.count).pluck() }); }
  const { page, count } = lists.get(key), given = { person, ...Object.fromEntries(names.map((k) => [k, JSON.stringify(filters[k])])) };
  return { rows: page.all({ ...given, before, limit }), total: count.get(given) };
}
