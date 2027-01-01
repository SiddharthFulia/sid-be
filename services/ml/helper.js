// Short work on somebody's numbers that the API itself doesn't do, because nobody would be answered meanwhile: a
// saved table goes through its recipe, a sample set is made for the PC. The same process as for a training
// (workers/mlRun.js), with the same walls, for a few seconds. One at a time; the others wait, and their numbers are
// only read when it is their turn.

import { CARD, HELPER, LIMITS, SERVER } from './config.js';
import { MlError } from './errors.js';
import { pathToFileURL } from 'url';
import { startChild, whenOver } from './child.js';
import { fileOf } from './models.js';

const busy = () => new MlError(503, 'BUSY', 'Many people are starting a run right now. Try again in a moment.', { retryAfterMs: 3000 });
const tooBig = () => new MlError(413, 'TOO_BIG', 'This table gets too large with its recipe. Fewer columns or rows will fit.', { data: { rows: 0, where: null } });
const waiting = [];
let works = false;

const turn = () => new Promise((resolve, reject) => {
  if (!works) { works = true; resolve(); return; }
  if (waiting.length >= HELPER.line) { reject(busy()); return; }
  const one = { go: () => { clearTimeout(one.timer); resolve(); } };
  one.timer = setTimeout(() => { waiting.splice(waiting.indexOf(one), 1); reject(busy()); }, HELPER.waitMs);
  waiting.push(one);
});
/** order: { type: 'plan' | 'make', data, slug? }, or a function that gives it when it is its turn → what the child answers; for 'make' { body }, a pack. Throws an MlError with a sentence for the visitor. */
export async function helper(order) {
  await turn();
  try { return await ask(typeof order === 'function' ? await order() : order); } finally { const next = waiting.shift(); if (next) next.go(); else works = false; }
}
const ask = (order) => new Promise((resolve, reject) => {
  const child = startChild(HELPER.heapMb);
  const end = (act) => { clearTimeout(timer); child.removeAllListeners(); child.on('error', () => {}); child.kill('SIGKILL'); act(); };
  const fail = (code) => end(() => reject(code === 'MEMORY' ? tooBig() : new MlError(500, 'FAILED', 'These data could not be prepared. Try it again, or another recipe.')));
  const timer = setTimeout(() => fail('TIMEOUT'), order.type === 'make' ? CARD.makeMs : SERVER.startMs);
  let said = '', body = null, at = 0;
  const add = (bytes) => { if (at + bytes.length > body.length) return fail('FAILED'); body.set(bytes, at); at += bytes.length; return undefined; };
  const hear = {
    answer: (message) => end(() => resolve(message)),
    // A pack comes in parts, so it is never there twice.
    begin: ({ bytes, start }) => { if (!(bytes <= CARD.packBytes + LIMITS.headBytes)) return fail('MEMORY'); body = Buffer.allocUnsafeSlow(bytes); return add(start); },
    part: (message) => add(message.bytes),
    end: () => (at === body?.length ? end(() => resolve({ body })) : fail('FAILED')),
    failed: ({ code, words }) => (code === 'UNFIT' ? end(() => reject(new MlError(400, 'UNFIT', String(words).slice(0, 300)))) : fail(code)),
  };
  child.stderr.on('data', (text) => { if (said.length < 20_000) said += text; });
  child.on('error', () => fail('FAILED'));
  whenOver(child, () => fail(/ML:MEMORY|heap out of memory|allocation failed/i.test(said) ? 'MEMORY' : 'FAILED'));
  child.on('message', (message) => hear[message.type]?.(message));
  child.send({ type: 'start', job: { ...order, ...(order.slug && { file: pathToFileURL(fileOf(order.slug)).href }), memoryBytes: HELPER.memoryBytes, partBytes: HELPER.partBytes, lifeMs: CARD.makeMs + SERVER.startMs, test: process.env.NODE_ENV === 'test' } }, () => {});
});
