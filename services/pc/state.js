// What runs on the PC with the graphics card, as it said last. Kept in memory: the PC says it again every
// 30 seconds, and at once after this server was away. Whatever it sends is read word by word against the lists
// in words.js, so a wrong or changed program there can't bring a text, a name or an address onto the page.

import { KINDS, LABELS, NAMES, PROGRAMS, STATES, STEPS, WAITS, sentence } from './words.js';

/** What the small starter says about the window with the programs. hangs: it is there, but gave no sign for a minute. */
const WINDOWS = ['none', 'open', 'hangs'];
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
    began: here(said.began, now, wall),
    startsWithWindows: typeof said.startsWithWindows === 'boolean' ? said.startsWithWindows : null,
    programs: PROGRAMS.filter((name) => byName.has(name)).map((name) => byName.get(name)),
    card: c && { temperature: number(c.temperature, -50, 200), memoryUsed: whole(c.memoryUsed, 0, 1e13), memoryTotal: whole(c.memoryTotal, 0, 1e13), load: number(c.load, 0, 100) },
  };
}

/** The new lines of its log: a number of its own, what it is about, the step, and when by our clock. */
export const cleanLines = (body, wall = Date.now()) => list(body?.log, MOST_LINES)
  .map((l) => ({ i: l.i, n: isWhole(l.n) ? l.n : null, name: from(NAMES, l.program), step: from(STEPS, l.step), at: here(l.at, body.now, wall) }))
  .filter((l) => isWhole(l.i) && l.step);

const NEVER = { watcher: false, began: null, startsWithWindows: null, programs: [], card: null };
/** The same moment, counted again over a line that is a little quicker or slower, is no news. */
const steady = (was, is) => (was && is && Math.abs(Date.parse(was) - Date.parse(is)) < 5000 ? was : is);

export function createState({ wall = Date.now, onChange = () => {} } = {}) {
  let state = NEVER, log = [], window = null, late = false;   // late: the starter saw the end, but it looks at the window once a second
  const lastLine = { script: { id: null, i: 0 }, starter: { id: null, i: 0 } };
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
    /**
     * Takes what one of the two on the PC said. The lines nobody has seen yet. The starter sees no programs: what it says
     * about them (none) only counts when there is no window, and as long as the script speaks itself, `alive`, never.
     */
    put(id, role, body, alive = true) {
      const next = cleanState(body, wall()), before = JSON.stringify([state, window]);
      if (role === 'script') {
        const same = lastLine.script.id === id;             // another script has times of its own, however quickly it came
        if (same) for (const p of next.programs) {
          const was = state.programs.find((o) => o.name === p.name && o.state === p.state);
          if (was) p.since = steady(was.since, p.since);
        }
        state = { ...next, began: same ? steady(state.began, next.began) : next.began };
      } else {
        const seen = from(WINDOWS, body?.window);
        if (seen === 'none') late = false;
        window = late ? 'none' : seen;
        const gone = !alive && (window === 'none' || window === null);
        state = { ...(gone ? NEVER : state), startsWithWindows: next.startsWithWindows };
      }
      const changed = JSON.stringify([state, window]) !== before;
      noteWork();
      if (lastLine[role].id !== id) lastLine[role] = { id, i: 0 };
      const seen = lastLine[role], fresh = cleanLines(body, wall()).filter((l) => l.i > seen.i && (seen.i = l.i));      // a request that was sent twice brings them twice
      log = [...log, ...fresh.filter((l) => l.step !== 'done').map((l) => ({ at: l.at ?? new Date(wall()).toISOString(), name: l.name, step: l.step, say: sentence(l.step, l.name) }))].slice(-KEPT_LINES);
      if (changed || fresh.length) onChange();
      return fresh;
    },
    window: () => window,
    /** A script speaks, so there is a window, also when the starter has not seen it yet. */
    opened() { late = false; if (window === 'none') window = 'open'; },
    /** The script has ended without a word of its own, and its programs with it. */
    ended() {
      state = { ...NEVER, startsWithWindows: state.startsWithWindows };
      window = 'none';
      late = true;
      noteWork();
    },
    /** Which script said it. */
    saidBy: () => lastLine.script.id,
    get: () => state,
    log: () => log,
    of: (name) => state.programs.find((p) => p.name === name) ?? null,
    /** Every program is there, also those the PC said nothing about. */
    programs: () => PROGRAMS.map((name) => ({ name, label: LABELS[name], state: 'stopped', since: null, restarts: 0, memory: null, work: [], waitsFor: null, ...state.programs.find((p) => p.name === name) })),
    work: () => atWork,
  };
}
