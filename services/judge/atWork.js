// What the judge has to do right now, for the owner's page about the server (services/care/work). Only what kind of work,
// since when and how far: never a name, a language or a line of a program.

import { counts, line } from './store.js';

export const KIND = { where: 'judge', label: 'A program of a visitor', normal: 'finishes', force: 'goes-back' };
export const PROCESS = 'sid-be-judge';
/** [{ ref, at, progress }] of those that run, and how many wait. Without the file there is nothing. */
export function atWork() {
  try { return { running: line().running.filter((r) => r.startedAt).map(({ id, startedAt, guess }) => ({ ref: id, at: startedAt, progress: Math.min(0.95, (Date.now() - startedAt) / guess) })), waiting: counts().waiting }; } catch { return { running: [], waiting: 0 }; }
}
