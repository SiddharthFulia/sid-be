// What runs on the PC with the graphics card, as it said last. Kept in memory: the PC says it again every
// 30 seconds, and at once after this server was away. Whatever it sends is read word by word against the lists
// in words.js, so a wrong or changed program there can't bring a text, a name or an address onto the page.

import { KINDS, LABELS, PROGRAMS, STATES, STEPS, WAITS, sentence } from './words.js';

const MOST_WORK = 2, MOST_LINES = 40, KEPT_LINES = 60;

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v, most) => (Array.isArray(v) ? v.slice(0, most).filter(isObject) : []);
const from = (words, v) => (typeof v === 'string' && words.includes(v) ? v : null);
const number = (v, low, high) => (typeof v === 'number' && v >= low && v <= high ? v : null);
const whole = (v, low, high) => (number(v, low, high) === null ? null : Math.round(v));
const isWhole = (v) => Number.isSafeInteger(v) && v >= 0;

/** A time of the PC in the time of this server. Its clock may be wrong, so only the distance to its own "now" counts. */
const here = (then, now, wall) => (number(then, 0, 1e11) === null || number(now, 0, 1e11) === null ? null : new Date(wall - Math.min(Math.max(0, now - then), 366 * 86400) * 1000).toISOString());

export function cleanState(body, wall = Date.now()) {
  const said = isObject(body) ? body : {}, now = said.now, byName = new Map();
  for (const p of list(said.programs, 20)) {
    const name = from(PROGRAMS, p.name), state = from(STATES, p.state);
    if (!name || !state) continue;
    byName.set(name, {
      name, state,
      since: here(p.since, now, wall),
      restarts: whole(p.restarts, 0, 1e6) ?? 0,
      memory: whole(p.memory, 0, 1e13),
      work: list(Array.isArray(p.work) ? p.work : [p.work], MOST_WORK).map((w) => ({ kind: from(Object.keys(KINDS), w.kind), progress: number(w.progress, 0, 1) })).filter((w) => w.kind),
      waitsFor: from(WAITS, p.waitsFor),
    });
  }
  const c = isObject(said.card) ? said.card : null;
  return {
    watcher: said.watcher === true,
    startsWithWindows: typeof said.startsWithWindows === 'boolean' ? said.startsWithWindows : null,
    programs: PROGRAMS.filter((name) => byName.has(name)).map((name) => byName.get(name)),
    card: c && { temperature: number(c.temperature, -50, 200), memoryUsed: whole(c.memoryUsed, 0, 1e13), memoryTotal: whole(c.memoryTotal, 0, 1e13), load: number(c.load, 0, 100) },
  };
}

/** The new lines of its log: a number of its own, what it is about, the step, and when by our clock. */
export const cleanLines = (body, wall = Date.now()) => list(body?.log, MOST_LINES)
  .map((l) => ({ i: l.i, n: isWhole(l.n) ? l.n : null, name: from(PROGRAMS, l.program), step: from(STEPS, l.step), at: here(l.at, body.now, wall) }))
  .filter((l) => isWhole(l.i) && l.step);

const NEVER = { watcher: false, startsWithWindows: null, programs: [], card: null };

export function createState({ wall = Date.now, onChange = () => {} } = {}) {
  let state = NEVER, log = [], lastLine = { id: null, i: 0 };
  let atWork = [], count = 0;                                // { id, program, kind, progress, startedAt }

  /** The PC only says kinds and how far they are. Which of them is the one from before: the nearest that had less done. So a piece of work keeps its id and its beginning. */
  function noteWork() {
    const before = [...atWork];
    atWork = state.programs.flatMap((p) => [...p.work].sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0)).map((w) => {
      const same = before.filter((o) => o.program === p.name && o.kind === w.kind && (w.progress === null || (o.progress ?? 0) <= w.progress)).sort((x, y) => (y.progress ?? 0) - (x.progress ?? 0))[0];
      if (same) before.splice(before.indexOf(same), 1);
      return { ...(same ?? { id: `pc:${p.name}:${count += 1}`, program: p.name, kind: w.kind, startedAt: new Date(wall()).toISOString() }), progress: w.progress };
    }));
  }

  return {
    /** Takes what the holder of the line said. The lines nobody has seen yet. */
    put(id, body) {
      const next = cleanState(body, wall());
      // The same beginning, counted again over a line that is a little quicker or slower, is no news.
      for (const p of next.programs) {
        const was = state.programs.find((o) => o.name === p.name && o.state === p.state);
        if (was?.since && p.since && Math.abs(Date.parse(was.since) - Date.parse(p.since)) < 5000) p.since = was.since;
      }
      const changed = JSON.stringify(next) !== JSON.stringify(state);
      state = next;
      noteWork();
      if (lastLine.id !== id) lastLine = { id, i: 0 };
      const fresh = cleanLines(body, wall()).filter((l) => l.i > lastLine.i && (lastLine.i = l.i));      // a request that was sent twice brings them twice
      log = [...log, ...fresh.filter((l) => l.step !== 'done').map((l) => ({ at: l.at ?? new Date(wall()).toISOString(), name: l.name, step: l.step, say: sentence(l.step, l.name) }))].slice(-KEPT_LINES);
      if (changed || fresh.length) onChange();
      return fresh;
    },
    get: () => state,
    log: () => log,
    of: (name) => state.programs.find((p) => p.name === name) ?? null,
    /** Every program is there, also those the PC said nothing about. */
    programs: () => PROGRAMS.map((name) => ({ name, label: LABELS[name], state: 'stopped', since: null, restarts: 0, memory: null, work: [], waitsFor: null, ...state.programs.find((p) => p.name === name) })),
    work: () => atWork,
  };
}
