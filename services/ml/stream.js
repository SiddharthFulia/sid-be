// Who listens to which run. What is written down in the diary of a run goes to them as well; what only counts
// at this moment (the place in the line, the pieces that are wanted) goes to them and is not written down.

import logger from '../../helpers/logger.js';
import { LIMITS, PIECES } from './config.js';
import { MlError } from './errors.js';
import { eventsAfter, kindOf } from './store.js';

const begun = Date.now();
const ears = new Map();                     // run → Set of functions
const left = new Map();                     // run → when the last one went

export function listen(id, hear) {
  if (!ears.has(id)) ears.set(id, new Set());
  ears.get(id).add(hear);
  left.delete(id);
  return () => {
    const all = ears.get(id);
    if (!all?.delete(hear) || all.size) return;
    ears.delete(id);
    wentNow(id);
  };
}
const wentNow = (id) => { left.delete(id); left.set(id, Date.now()); if (left.size > 5000) left.delete(left.keys().next().value); };
/** Somebody is there for this run, and is about to listen. */
export const isComing = (id) => { if (!ears.has(id)) wentNow(id); };
// No place for its page right now (openFor). Until that comes back, and half a minute longer, the run is asked for nothing: it is neither late nor away.
const sentAway = (id, ms) => { wentNow(id); left.set(id, Date.now() + ms + 30_000); };
/** For a while after a start: a run from before it, made at `at`. Its page has to find this server again, and may have been told to wait before it sends. That costs nobody the turn. */
export const isFromBefore = (at) => at < begun && Date.now() - begun < PIECES.backMs;
/** at: when the run was made. Nobody has listened to it since the start, or its page was told to come later. */
export const isSentAway = (id, at = Infinity) => !ears.has(id) && ((left.get(id) ?? 0) > Date.now() || (!left.has(id) && isFromBefore(at)));
/** How long nobody has listened to a run that somebody could listen to since `from`. */
export const quietFor = (id, from) => (ears.has(id) ? 0 : Date.now() - Math.max(left.get(id) ?? 0, from, begun));
const tell = (id, event) => { for (const hear of [...(ears.get(id) ?? [])]) hear(event); };

// Whoever shows how everything is going (live.js) wants to know that something changed, and looks at it then.
const touches = [];
export const onTouched = (hear) => { touches.push(hear); };
/** { id } of a run, { owner } of whom something changed, { owner, gone: [ids] } of runs that are deleted. */
export const touched = (what) => { for (const hear of touches) hear(what); };

/** Written down, and told to everybody who listens. */
export function note(diary, type, fields) {
  const line = diary.add(type, fields);
  if (line) tell(diary.id, line);
  touched({ id: diary.id });
  return line;
}
/** Only told. */
export const say = (id, type, fields) => { if (type === 'run.place') touched({ id }); if (ears.has(id)) tell(id, { seq: null, at: Date.now(), type, body: JSON.stringify(fields) }); };
/** Runs are somebody else's now, or gone: whoever listens to one for which others(id) is true has to ask again. */
export const hangUp = (others) => { for (const [id, all] of [...ears]) if (others(id)) for (const hear of [...all]) hear(null); };
export const openNow = () => { let n = 0; for (const all of ears.values()) n += all.size; return n; };

// ── How many streams are open ───────────────────────────────────

const open = new Map();                     // visitor or address → how many
let all = 0, tabs = 0, turnedAway = 0, said = 0, giveWay = () => false;
/** give(): one who only watches leaves, so that somebody can follow a run of their own. false when there is none. For live.js. */
export const onFull = (give) => { giveWay = give; };
/** For the owner's page. turnedAway: since the server began. */
export const watching = () => ({ open: all, tabs, most: LIMITS.allStreams, mostTabs: LIMITS.allTabs, turnedAway });
/** Everybody together have as many open as nginx can bear. Whoever comes now asks again in half a minute, not all in the same moment. Whoever wants to follow a run asks sooner: without its events no file comes. */
function full(run) {
  const least = run ? 5000 : 20_000, retryAfterMs = Math.round(least * (1 + Math.random()));
  if (run) sentAway(run, retryAfterMs);
  turnedAway += 1;
  if (Date.now() - said > 600_000) { said = Date.now(); logger.warn(`Machine learning: ${all} streams are open, ${tabs} of them for the state of everything. Whoever comes now is asked to come back`); }
  return new MlError(503, 'BUSY', 'Too many people are watching right now. This page tries again by itself.', { retryAfterMs });
}
/** One more for this person, or a refusal. Gives what has to be called when it is closed. owner: null for somebody without a key. tab: it is GET /live. run: the one that is to be followed. */
export function openFor({ owner, ip }, { tab = false, run = null } = {}) {
  const names = [...(owner ? [[owner, LIMITS.streams[kindOf(owner)], 'You have many tabs open here. Close one and try again.']] : []), [`ip:${ip}`, LIMITS.ip.streams, 'Very many people behind your internet connection are watching right now. Try again in a moment.']];
  for (const [name, most, say] of names) if ((open.get(name) ?? 0) >= most) throw new MlError(429, 'RATE_MINUTE', say, { retryAfterMs: 5000 });
  if (tab ? all >= LIMITS.allStreams || tabs >= LIMITS.allTabs : all >= LIMITS.allStreams && !giveWay()) throw full(run);
  for (const [name] of names) open.set(name, (open.get(name) ?? 0) + 1);
  all += 1; if (tab) tabs += 1;
  return () => { all -= 1; if (tab) tabs -= 1; for (const [name] of names) { const n = open.get(name) - 1; if (n > 0) open.set(name, n); else open.delete(name); } };
}

const ENDS = new Set(['run.done', 'run.failed', 'run.stopped']);
export const isEnd = (type) => ENDS.has(type);
/** One event as it goes over the line. */
export const frame = ({ seq, type, at, body }) => `${seq === null ? '' : `id: ${seq}\n`}event: ${type}\ndata: {${seq === null ? '' : `"seq":${seq},`}"type":"${type}","at":${at}${body.length > 2 ? `,${body.slice(1)}` : '}'}\n\n`;
export { eventsAfter };
