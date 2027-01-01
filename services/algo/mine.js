// What somebody sees of their own: stars, solved ones, runs. And how a run comes into the tables.

import logger from '../../helpers/logger.js';
import { BY, LANGS, groupNo, kindNo, langNo, langsIn, levelId, verdictNo } from './words.js';
import { DAY, LIMITS, dayName, dayNo } from './config.js';
import { AlgoError, invalid, noQuestion, notFound } from './errors.js';
import { questions } from './list.js';
import { unpack } from './pack.js';
import { idOf, shownRun as shown } from './shown.js';
import { daysOf, idFor, isTight, listOf, marksOf, personOf, ready, runOf, slugFor, slugs, textOf, write } from './store.js';
import { FLOOR, diskLeft } from '../diskRoom.js';

const atOf = (id) => { if (typeof id !== 'string' || !/^[0-9a-z]{8,9}$/.test(id)) throw notFound(); return parseInt(id, 36); };
const questionOf = (slug) => { const id = idFor(slug); if (id === null) throw noQuestion(); return id; };

// ── Stars ──
export async function star(who, slug, on) {
  await ready();
  return write('star', { who, ip: who.ip, question: questionOf(slug), on, now: Date.now() });
}

// ── A run comes in ──
const whole = (n, most) => (Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), most) : null);
const words = (text, most) => (typeof text === 'string' && text.trim() ? text.replaceAll('\0', '').slice(0, most) : null);
/** What was sent, as it goes into the tables. Both ways go through here: from a page, and from our own judge. */
export function readRun({ kind, lang, version, verdict, passed, total, ms, memory, failed, error, code }) {
  const run = { kind: kindNo(kind), lang: langNo(lang), verdict: verdictNo(verdict) };
  for (const [field, no] of Object.entries(run)) if (no === null) throw invalid(field, `This ${field} is not known.`);
  run.total = whole(total, 10_000); run.passed = whole(passed, 10_000);
  if (run.total === null || run.passed === null || run.passed > run.total) throw invalid('passed', 'So many tests can\'t have passed.');
  if (run.verdict === 0 && run.passed < run.total) throw invalid('verdict', 'Accepted means that every test has passed.');
  if (typeof code !== 'string' || !code.trim()) throw invalid('code', 'The code is missing.');
  if (code.length > LIMITS.codeChars) throw new AlgoError(413, 'TOO_LARGE', `That code is too long to be kept. ${LIMITS.codeChars.toLocaleString('en-US')} characters are the most.`);
  const where = failed && typeof failed === 'object' ? { name: words(failed.name, LIMITS.nameChars), group: groupNo(failed.group) } : null;
  return {
    ...run, version: /^[\w .+()-]{1,24}$/.test(version ?? '') ? String(version) : null,
    ms: whole(ms ?? NaN, 3_600_000), memory: whole(memory ?? NaN, 2 ** 40), failed: where?.name ?? null, failedIn: where?.name ? where.group : null,
    code, error: words(error, LIMITS.errorChars),
  };
}
/** by: 'browser' or 'judge'. Gives { id, solved } when it is on the disk. */
export async function keepRun(who, slug, run, { by, runId = null }) {
  await ready();
  return write('run', { who: { owner: who.owner, born: who.born }, ip: who.ip, question: questionOf(slug), by: BY.indexOf(by), runId, run, slim: isTight() || diskLeft() < FLOOR, now: Date.now() });
}

// ── What there is ──
/** The line of somebody who looks at their own, or undefined. That they were here is written down every second day. */
function visit(who) {
  const p = personOf(who), now = Date.now();
  if (p && p.seen < dayNo(now) - 1) write('seen', { who, now }).catch(() => {});
  return p;
}
export const shownRun = (r) => shown(r, slugs);
export async function mine(who) {
  await ready();
  const p = visit(who), out = { stars: [], solved: [], tried: [] };
  if (!p) return out;
  for (const m of marksOf(p.id)) {
    const slug = slugFor(m.question);
    if (m.star) out.stars.push({ slug, at: m.star });
    if (m.solved) out.solved.push({ slug, at: m.solved, lang: m.lang === null ? null : LANGS[m.lang], langs: langsIn(m.langs), ms: m.ms }); else if (m.tried) out.tried.push({ slug, at: m.tried, runs: m.runs });
  }
  for (const list of Object.values(out)) list.sort((a, b) => b.at - a.at);
  return out;
}

/** A filter as it stands in an address: words with commas between them. undefined: not asked for. */
function several(text, field, no) {
  if (text === undefined || text === '') return undefined;
  if (typeof text !== 'string' || text.length > 2000) throw invalid(field, `This ${field} is not known.`);
  return [...new Set(text.split(','))].map((word) => { const n = no(word); if (n === null) throw invalid(field, `This ${field} is not known.`); return n; });
}
/** The questions that fit to level, section and slug, or undefined when none of the three was asked for. */
function questionsFor({ slug, level, section }) {
  const levels = several(level, 'level', levelId), sections = several(section, 'section', (w) => (/^[a-z0-9-]{1,60}$/.test(w) ? w : null));
  if (slug === undefined && !levels && !sections) return undefined;
  if (slug !== undefined) questionOf(slug);
  return [...questions()].filter(([s, x]) => (slug === undefined || s === slug) && (!levels || levels.includes(x.level)) && (!sections || sections.some((t) => x.sections.includes(t)))).map(([s]) => idFor(s)).filter((id) => id !== null);
}
export async function runs(who, query) {
  await ready();
  const { after, limit } = query, filters = { verdict: several(query.verdict, 'verdict', verdictNo), lang: several(query.lang, 'lang', langNo), question: questionsFor(query) };
  const most = Math.min(LIMITS.pageMost, Math.max(1, parseInt(limit, 10) || LIMITS.page)), before = after === undefined || after === '' ? Number.MAX_SAFE_INTEGER : atOf(after);
  const p = visit(who);
  if (!p) return { runs: [], next: null, total: 0 };
  const { rows, total } = listOf(p.id, filters, before, most + 1), page = rows.slice(0, most);
  return { runs: page.map(shownRun), next: rows.length > most ? idOf(page.at(-1).at) : null, total };
}
export async function run(who, id) {
  await ready();
  const at = atOf(id), p = personOf(who), r = p && runOf(p.id, at);
  if (!r) throw notFound();
  return { run: { ...shownRun(r), code: unpack(textOf(p.id, r.code)), error: unpack(textOf(p.id, r.error)) } };
}
/** Runs by day, as the day is where somebody lives. offset: minutes east of UTC. */
export async function days(who, { weeks, offset }) {
  await ready();
  const back = Math.min(LIMITS.weeks, Math.max(1, parseInt(weeks, 10) || 16)) * 7, east = Math.max(-840, Math.min(840, parseInt(offset, 10) || 0)) * 60_000, p = personOf(who);
  if (!p) return { days: [] };
  const from = (Math.floor((Date.now() + east) / DAY) - back + 1) * DAY - east;
  return { days: daysOf(p.id, from, east).map(({ day, ...n }) => ({ day: dayName(day), ...n })) };
}

// ── From before, and away ──
export async function bring(who, list) {
  await ready();
  if (!Array.isArray(list) || list.length > LIMITS.brought) throw invalid('solved', `Send at most ${LIMITS.brought} solved questions at once.`);
  const now = Date.now(), solved = new Map();
  for (const { slug, at } of list.filter((x) => x && typeof x === 'object')) { const question = idFor(slug); if (question !== null) solved.set(question, { question, at: Number.isSafeInteger(at) && at > 0 ? Math.min(at, now) : now }); }
  await write('brought', { who, ip: who.ip, solved: [...solved.values()], now });
  return mine(who);
}
export async function dropRun({ owners, ...who }, id) {
  await ready();
  const at = atOf(id), there = await programs();
  for (const owner of owners) there?.forgetRun?.(owner, id);   // its result stays there for an hour otherwise
  return write('dropRun', { who, at });
}
const WHAT = ['runs', 'solved', 'stars'];
// The programs that somebody ran lately lie with services/judge until their hour is over. It asks in here as well (fromJudge.js),
// so it is fetched only when it is needed.
let judge;
const programs = () => { judge ??= import('../judge/index.js').catch((err) => { if (err.code !== 'ERR_MODULE_NOT_FOUND') logger.error('Algorithms: the judge is not there', err.code ?? err.message); return null; }); return judge; };
async function forgetPrograms(owners) {
  const at = await programs();
  for (const owner of owners) at?.forgetVisitor(owner);
  // From here on no run of theirs sets out for the tables. One that did a moment ago takes its place in the line first, and the deletion comes behind it.
  await new Promise(setImmediate);
}
export async function dropMine({ owners, ...who }, { sure, what = WHAT }) {
  if (sure !== true) throw invalid('sure', 'Say that you are sure.');
  if (!Array.isArray(what) || !what.length || what.some((w) => !WHAT.includes(w))) throw invalid('what', 'Runs, solved or stars.');
  await ready();
  if (what.includes('runs')) await forgetPrograms(owners);
  return write('dropMine', { who, what, now: Date.now() });
}
