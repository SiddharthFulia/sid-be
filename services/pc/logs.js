// The lines the programs on the PC print, while the owner looks at them.
//
//   The PC keeps the last 400 lines of each program in its memory and sends nothing by itself. When a page opens, the
//   answer to its long request says so (`watch`), and it sends what it has and then whatever comes. When no page is
//   open any more, the answer to its next lines says that, and it stops. Without an answer it stops after 20 seconds.
//
//   Here the lines only pass through, in memory. They never go into a file, into our own log or into the database.
//   Everything has an end: three pages, so many lines at once, so much for a page that reads slowly. What doesn't fit
//   is left out and counted.
//
//   Every page that opens makes a new `watch`: the PC then begins again after the line that page had last, and the
//   pages that are open already leave out what they have. So nothing has to be kept here for later.
//
// Two send: the script and the small starter. Their lines are put into one row by number; a number is made on the PC
// out of the time and only goes up. What is a secret there has been taken out on the PC already (logs.py).

import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { ROLES } from './line.js';
import { ALL, LEVELS, NAMES, SCRIPT } from './words.js';

export const LIMITS = { pages: 3, text: 500, lines: 1500, inOne: 300, late: 256 * 1024, perSecond: 8 };
const MORE_MS = 20_000, QUIET_MS = 15_000, BEAT_MS = 15_000, LOOK_MS = 1000, TOGETHER_MS = 3000, DAY = 86_400_000;

const isWhole = (v) => Number.isSafeInteger(v) && v > 0;
const list = (v) => (Array.isArray(v) ? v : []);
// eslint-disable-next-line no-control-regex
const plain = (text) => text.slice(0, LIMITS.text).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ');

export function cleanLines(body) {
  return list(body?.lines).slice(0, LIMITS.lines)
    .filter((l) => l && isWhole(l.n) && typeof l.at === 'number' && l.at >= 0 && l.at < 1e11 && NAMES.includes(l.program) && LEVELS.includes(l.level) && typeof l.text === 'string')
    .map((l) => ({ n: l.n, at: new Date(l.at * 1000).toISOString(), program: l.program, level: l.level, text: plain(l.text) }));
}
/** How many lines of each program the PC had to leave out. */
function cleanSkipped(body) {
  const said = body?.skipped && typeof body.skipped === 'object' ? body.skipped : {};
  return NAMES.filter((name) => isWhole(said[name])).map((name) => [name, Math.min(said[name], 1e9)]);
}

const NAMED = Object.fromEntries(NAMES.map((name) => [name, new RegExp(`\\b${name}\\b`, 'i')]));
/** Does a line belong to what the page looks at? For one program also what the script says about it. */
const about = (program, line) => program === ALL || line.program === program || (line.program === SCRIPT && NAMED[program].test(line.text));

/**
 * `here(role)`: { on, can, quiet } of one of the two on the PC. `startedAt()`, `seenAt()`: what is known of the script.
 * `wake()`: the PC should be told now.
 */
export function createLogs({ here, startedAt, seenAt, wake = () => {}, mono = () => performance.now(), wall = Date.now } = {}) {
  const pages = new Set();      // { program, last, counts, skipped, said, write, size, end }
  let watch = null;             // { id, after, began, held, parts: role -> { of, i, upto, more, times }, skipped, last }
  let timer = null, beatAt = 0, closed = false;

  // ── For the PC ──
  const current = () => (watch && { id: watch.id, programs: NAMES, after: watch.after, until: Math.round(wall() + MORE_MS) });

  function look(page) {
    const after = Math.min(page.last, ...[...pages].map((p) => p.last));
    watch = { id: crypto.randomBytes(8).toString('hex'), after, began: mono(), held: [], parts: new Map(), skipped: new Map(), last: 0 };
    for (const p of pages) p.counts = p.last <= after;       // what the PC leaves out from there on, the others may have had
    page.counts = page.last <= after;
    wake();
  }

  /** Lines of two programs in one row: nothing goes out as long as the other one may still have something older. */
  function pass() {
    const late = mono() - watch.began > TOGETHER_MS;
    const upto = Math.min(...ROLES.map((role) => {
      const part = watch.parts.get(role), { on, can } = here(role);
      return late || !on || !can || (part && !part.more) ? Infinity : part?.upto ?? 0;
    }));
    const ready = watch.held.filter((l) => l.n <= upto).sort((a, b) => a.n - b.n);
    if (!ready.length && !(upto === Infinity && watch.skipped.size)) return;
    watch.held = watch.held.filter((l) => l.n > upto);
    for (const l of ready) { l.given = Math.max(l.n, watch.last + 1); watch.last = l.given; }       // never back, whatever the clock there does
    const skipped = [...watch.skipped];
    watch.skipped.clear();
    for (const page of pages) {
      const left = page.counts ? skipped.reduce((sum, [name, many]) => sum + (page.program === ALL || page.program === name ? many : 0), 0) : 0;
      const mine = ready.filter((l) => l.given > page.last && about(page.program, l)).map(({ given, ...l }) => ({ ...l, n: given }));
      page.skipped += left;
      if (ready.length) page.last = Math.max(page.last, ready.at(-1).given);
      if (page.size() > LIMITS.late) { page.skipped += mine.length; continue; }
      for (let from = 0; from < mine.length || (from === 0 && page.skipped); from += LIMITS.inOne) send(page, mine.slice(from, from + LIMITS.inOne));
    }
    if (upto === Infinity) for (const page of pages) page.counts = true;
  }
  function send(page, lines) {
    page.write('lines', { lines, skipped: page.skipped });
    page.skipped = 0;
  }

  // ── For the pages ──
  const fresh = (role) => { const { on, quiet } = here(role); return on && quiet < (watch?.parts.has(role) ? QUIET_MS : Infinity); };
  /** Says how it stands when that is not what the page knows. */
  function tell(page) {
    const listens = ROLES.find(fresh) ?? null, since = seenAt();
    const now = {
      online: !!listens, ...(!listens && { since }), program: page.program,
      watching: !!listens && !!watch?.parts.has(listens), can: listens && here(listens).can, listens,
      startedAt: listens === 'script' ? startedAt() : null,
    };
    const said = JSON.stringify(now);
    if (said === page.said) return;
    const was = page.said && JSON.parse(page.said).online;
    page.said = said;
    if (was && !now.online) page.write('gone', { since }); else if (now.online || was === null) page.write('state', now);
  }
  const tellAll = () => { for (const page of pages) tell(page); };
  function everySecond() {
    if (watch?.held.length || watch?.skipped.size) pass();
    tellAll();
    for (const page of pages) if (page.skipped && page.size() < LIMITS.late / 4) send(page, []);
    if (mono() - beatAt >= BEAT_MS) { beatAt = mono(); for (const page of pages) page.beat(); }
  }
  function drop(page) {
    if (!pages.delete(page) || pages.size) return;
    watch = null;
    clearInterval(timer);
  }

  return {
    current,
    /** Should the PC hear something that it doesn't know yet? `knows`: the id of the watch it has. */
    wants: (knows) => !!watch && watch.id !== knows,

    /** Lines from the PC. What it should do next: `current()`, or null for stop. false: far too often. */
    put(role, id, body) {
      if (!watch || body?.watch !== watch.id) return current();      // they belong to a page that is gone
      const old = watch.parts.get(role), part = old?.of === id ? old : { of: id, i: 0, upto: 0, more: true, times: [] }, now = mono();
      part.times = part.times.filter((t) => now - t < 1000);
      if (part.times.length >= LIMITS.perSecond) return false;
      part.times.push(now);
      watch.parts.set(role, part);
      if (isWhole(body.i) && body.i > part.i) {                      // sent twice, when the answer got lost
        const lines = cleanLines(body);
        part.i = body.i;
        part.more = body.more === true;
        part.upto = Math.max(part.upto, lines.at(-1)?.n ?? 0);
        watch.held.push(...lines);
        for (const [name, many] of cleanSkipped(body)) watch.skipped.set(name, (watch.skipped.get(name) ?? 0) + many);
        pass();
      }
      tellAll();
      return current();
    },

    /** A page looks. `to`: { write(event, data), beat(), size(), end() }. How to stop that, or null when there are three already. */
    open({ program, after }, to) {
      if (pages.size >= LIMITS.pages || closed) return null;
      const page = { program, last: after <= (wall() + DAY) * 2 ? after : 0, counts: false, skipped: 0, said: null, ...to };
      look(page);
      pages.add(page);
      tell(page);
      if (pages.size === 1) { beatAt = mono(); timer = setInterval(everySecond, LOOK_MS); timer.unref?.(); }
      return () => drop(page);
    },
    /** Something is different on the PC. */
    changed() { if (pages.size) tellAll(); },
    pages: () => pages.size,
    /** This server ends. The pages come again. */
    close() { closed = true; for (const page of [...pages]) { page.end(); drop(page); } },
  };
}
