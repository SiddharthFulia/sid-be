// Who listens to which run. What is written down in the diary of a run goes to them as well; what only counts
// at this moment (the place in the line, the pieces that are wanted) goes to them and is not written down.

import { LIMITS } from './config.js';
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
/** One more for this person, or a refusal. Gives what has to be called when it is closed. owner: null for somebody without a key. */
export function openFor({ owner, ip }) {
  const names = [...(owner ? [[owner, LIMITS.streams[kindOf(owner)], 'You have many tabs open here. Close one and try again.']] : []), [`ip:${ip}`, LIMITS.ip.streams, 'Very many people behind your internet connection are watching right now. Try again in a moment.']];
  for (const [name, most, say] of names) if ((open.get(name) ?? 0) >= most) throw new MlError(429, 'RATE_MINUTE', say, { retryAfterMs: 5000 });
  for (const [name] of names) open.set(name, (open.get(name) ?? 0) + 1);
  return () => { for (const [name] of names) { const n = open.get(name) - 1; if (n > 0) open.set(name, n); else open.delete(name); } };
}

const ENDS = new Set(['run.done', 'run.failed', 'run.stopped']);
export const isEnd = (type) => ENDS.has(type);
/** One event as it goes over the line. */
export const frame = ({ seq, type, at, body }) => `${seq === null ? '' : `id: ${seq}\n`}event: ${type}\ndata: {${seq === null ? '' : `"seq":${seq},`}"type":"${type}","at":${at}${body.length > 2 ? `,${body.slice(1)}` : '}'}\n\n`;
export { eventsAfter };
