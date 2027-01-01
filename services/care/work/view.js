// What the server works on, as the owner sees it. Put together only when somebody asks, and once a
// second while somebody watches; then all who watch share one look.

import logger from '../../../helpers/logger.js';
import { PROCESS as JUDGE, atWork as programs } from '../../judge/atWork.js';
import { roomsFigures } from '../../rooms/handover.js';
import { atWork, ending, idOf } from './atwork.js';
import { getLater } from './files.js';
import { HOME, KINDS, inTables, onThePc, shape, waiting } from './kinds.js';
import { longRequests, requests } from './requests.js';

// The PC tells what runs there by itself, in a version that has that part. Without it, or while it is silent, the tables know something.
let pc = null;
import('../../pc/index.js').then((m) => { pc = m.pc ?? null; }, () => {});
/** The PC always has a request open here, which waits for an order. */
export const closePc = () => pc?.close?.();

const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
function rooms() {
  const now = roomsFigures();
  if (!now?.rooms) return [];
  const live = now.live ? `, ${many(now.live, 'live match', 'live matches')}` : '';
  return [shape({ id: idOf('match', 'now'), kind: 'match', label: `Matches of /play: ${many(now.rooms, 'room', 'rooms')}, ${many(now.players, 'player', 'players')}${live}`, at: null, progress: null })];
}

/** Everything at work on this server. */
const everything = () => [...atWork(), ...longRequests(), ...inTables()];
/** What is at work in the API itself and in its children, with its ref: for the restart. */
export const inApi = () => [...everything(), ...rooms()].filter((i) => HOME[KINDS[i.kind].where] === 'sid-be');
const items = () => {
  const there = pc?.work() ?? [];
  return [...everything().map(shape), ...rooms(), ...(there.length ? there : onThePc().map(shape))];
};

/** null, or { since, until } while one of our processes is about to end. This one knows it about itself, the others wrote it down. */
async function whichEnds() {
  if (ending()) return ending();
  for (const name of new Set([...Object.values(HOME), JUDGE])) {
    const file = await getLater(`process-${name}.json`);
    if (file?.ending && Date.parse(file.until) > Date.now() - 60_000) return { since: file.endingSince ?? file.since, until: file.until };
  }
  return null;
}
export async function look() {
  const end = await whichEnds(), { running, waiting: wait } = programs();
  return {
    items: [...items(), ...running.map(({ ref, ...more }) => shape({ id: idOf('program', ref), kind: 'program', ...more }))],
    waiting: [...waiting(), ...(wait ? [{ queue: 'Programs of visitors', count: wait }] : [])], ...requests(), ending: end,
  };
}

// ── While somebody watches ──────────────────────────────────────

const EVERY = 1000;
const watchers = new Set();
let timer = null, last = null, busy = false;
const json = JSON.stringify;

/** What is new in `now`, or null. */
export function changes(before, now) {
  const was = new Map(before.items.map((i) => [i.id, json(i)])), is = new Set(now.items.map((i) => i.id)), more = {};
  const changed = now.items.filter((i) => was.get(i.id) !== json(i)), gone = before.items.filter((i) => !is.has(i.id)).map((i) => i.id);
  for (const key of ['waiting', 'requests', 'streams', 'ending']) if (json(before[key]) !== json(now[key])) more[key] = now[key];
  return changed.length || gone.length || Object.keys(more).length ? { items: changed, gone, ...more } : null;
}
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const now = await look(), news = last && changes(last, now);
    last = now;
    if (news) for (const fn of [...watchers]) fn(news);
  } catch (err) { logger.warn(`What is at work could not be read: ${err.message}`); } finally { busy = false; }
}
/** fn gets { whole: true, ... } first and then only what changed. Gives back how to stop that. */
export async function watch(fn) {
  const first = await look();
  // Somebody else may watch already, and what was seen last there is what the next change is counted from.
  if (!watchers.size) { last = first; timer = setInterval(tick, EVERY); }
  fn({ whole: true, ...last });
  watchers.add(fn);
  return () => { watchers.delete(fn); if (!watchers.size) { clearInterval(timer); timer = null; last = null; } };
}
export const watched = () => watchers.size;
