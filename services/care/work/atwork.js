// What this process is working on right now, beside answering. Whatever takes longer signs in here
// when it begins and out when it ends; that costs nothing but a place in a Map. Who wants to see it
// asks: view.js for the owner's page, stop.js to know whether the process may end.

import { createHash } from 'node:crypto';

/** The same before and after a restart. It says nothing about the work itself. */
export const idOf = (kind, ref) => createHash('sha256').update(`work:${kind}:${ref}`).digest('hex').slice(0, 12);

const items = new Map();

/** kind: a key of KINDS in kinds.js. ref: what the work calls itself, a row in its table for instance. */
export function signIn(kind, ref) {
  const id = idOf(kind, ref), item = { id, kind, ref: String(ref), at: Date.now(), progress: null };
  items.set(id, item);
  return {
    id,
    progress(part) { item.progress = Math.min(1, Math.max(0, part)); },
    signOut() { if (items.get(id) === item) items.delete(id); },
  };
}
export const atWork = () => [...items.values()];
export const isAtWork = (kind, ref) => items.has(idOf(kind, ref));

// ── The end is coming ───────────────────────────────────────────
//
// 1. ending(): somebody wants to restart this process in order. What is at work may end, nothing long begins.
// 2. closing(): it ends now. Whoever is cut off from here on writes nothing down about it: no "failed" for a
//    program that only we stopped. Its line stays, and the next process begins it again.

let end = null, now = false;
export const ending = () => end;
export const closing = () => now;
export function beginEnd(until) { end = { since: new Date().toISOString(), until: until ? new Date(until).toISOString() : null }; }
export function callOffEnd() { if (!now) end = null; }
export function beginClosing() { end ??= { since: new Date().toISOString(), until: null }; now = true; }
