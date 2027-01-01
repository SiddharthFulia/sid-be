// Who listens to which run. What is written down in the diary of a run goes to them as well; what only counts
// at this moment (the place in the line, the pieces that are wanted) goes to them and is not written down.

import { eventsAfter } from './store.js';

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
    left.set(id, Date.now());
    if (left.size > 1000) left.delete(left.keys().next().value);
  };
}
/** How long nobody has listened to a run that somebody could listen to since `from`. */
export const quietFor = (id, from) => (ears.has(id) ? 0 : Date.now() - Math.max(left.get(id) ?? 0, from, begun));
const tell = (id, event) => { for (const hear of [...(ears.get(id) ?? [])]) hear(event); };

/** Written down, and told to everybody who listens. */
export function note(diary, type, fields) {
  const line = diary.add(type, fields);
  if (line) tell(diary.id, line);
  return line;
}
/** Only told. */
export const say = (id, type, fields) => { if (ears.has(id)) tell(id, { seq: null, at: Date.now(), type, body: JSON.stringify(fields) }); };
/** Runs are somebody else's now, or gone: whoever listens to one for which others(id) is true has to ask again. */
export const hangUp = (others) => { for (const [id, all] of [...ears]) if (others(id)) for (const hear of [...all]) hear(null); };
export const openNow = () => { let n = 0; for (const all of ears.values()) n += all.size; return n; };

const ENDS = new Set(['run.done', 'run.failed', 'run.stopped']);
export const isEnd = (type) => ENDS.has(type);
/** One event as it goes over the line. */
export const frame = ({ seq, type, at, body }) => `${seq === null ? '' : `id: ${seq}\n`}event: ${type}\ndata: {${seq === null ? '' : `"seq":${seq},`}"type":"${type}","at":${at}${body.length > 2 ? `,${body.slice(1)}` : '}'}\n\n`;
export { eventsAfter };
