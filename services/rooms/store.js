// Characters and finished matches, kept by a thread of its own (storeThread.js). When
// that can't work, because the tables can't be made or the disk is full, the rooms
// run on, only nothing is saved, and the thread is started again after a minute.

import { createHash } from 'crypto';
import { Worker } from 'worker_threads';
import logger from '../../helpers/logger.js';

const LONGEST = 3000, WELCOME = 700;       // ms
const OFF = 'Characters can not be saved right now.';
let worker = null, id = 0, warned = 0, said = '', later = null;
const waiting = new Map();

export const keyHash = (key) => createHash('sha256').update(`rooms:${key}`).digest('hex');

export function openStore(again = 60_000) {
  const mine = new Worker(new URL('./storeThread.js', import.meta.url));
  worker = mine;
  const off = (why) => {
    if (worker !== mine) return;
    worker = null;
    if (why !== said) logger.error('[rooms] nothing can be saved, the rooms run on without and try again every minute:', why);
    said = why;
    for (const w of waiting.values()) w(new Error(OFF));
    later = setTimeout(openStore, again, again).unref();
  };
  mine.on('message', ({ id: which, value, error, ours }) => {
    if (said) logger.info('[rooms] characters and matches can be saved again');
    said = '';
    if (!which) logger.warn(`[rooms] ${error}`);
    waiting.get(which)?.(error ? Object.assign(new Error(ours ? error : OFF), { why: error }) : null, value);
  });
  mine.on('error', (err) => off([err.code, err.message].filter(Boolean).join(' ')));
  mine.on('exit', () => off('the thread ended'));
}

const ask = (what, key, more, ms = LONGEST) => new Promise((done, fail) => {
  if (!worker || waiting.size > 1000) { fail(new Error(OFF)); return; }
  const mine = ++id;
  const timer = setTimeout(() => answer(new Error(OFF)), ms);
  const answer = (err, value) => { clearTimeout(timer); waiting.delete(mine); if (err) fail(err); else done(value); };
  waiting.set(mine, answer);
  worker.postMessage({ id: mine, what, key, more });
});

/** Never keeps anybody waiting: without an answer they come in without their characters. */
export async function chars(key) {
  const list = await ask('chars', key, undefined, WELCOME).catch(() => []);
  if (list.length) ask('used', key).catch(() => {});
  return list;
}
export const saveChar = (key, char, from) => ask('saveChar', key, { char, from });
export const dropChar = (key, slot) => ask('dropChar', key, slot);
export const forgetChars = (key) => ask('forget', key);
const save = (what, name) => (row) => { ask(what, null, row).catch((err) => { if (Date.now() - warned > 60_000) { warned = Date.now(); logger.warn(`[rooms] ${name} was not saved: ${err.why || err.message}`); } }); };
export const saveMatch = save('saveMatch', 'a match');
export const saveLoad = save('saveLoad', 'the load of this hour');

/** What was asked before is still written. */
export async function closeStore() {
  clearTimeout(later);
  if (!worker) return;
  await ask('close', null, undefined, 1000).catch(() => {});
  const mine = worker;
  worker = null;
  await mine?.terminate();
}
