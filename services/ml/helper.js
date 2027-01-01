// Short work on somebody's numbers that the API itself doesn't do, because nobody would be answered meanwhile: a
// saved table goes through its recipe, a sample set is made for the PC. The same process as for a training
// (workers/mlRun.js), with the same walls, for a few seconds.

import { CARD, SERVER } from './config.js';
import { MlError } from './errors.js';
import { pathToFileURL } from 'url';
import { startChild, whenOver } from './child.js';
import { fileOf } from './models.js';

const AT_ONCE = 2;
const busy = () => new MlError(503, 'BUSY', 'Many people are starting a run right now. Try again in a moment.', { retryAfterMs: 3000 });
let now = 0;

/** order: { type: 'plan' | 'make', data, slug? } → what the child answers. Throws an MlError with a sentence for the visitor. */
export async function helper(order) {
  if (now >= AT_ONCE) throw busy();
  now += 1;
  try { return await ask(order); } finally { now -= 1; }
}
const ask = (order) => new Promise((resolve, reject) => {
  const child = startChild();
  const end = (act) => { clearTimeout(timer); child.removeAllListeners(); child.on('error', () => {}); child.kill('SIGKILL'); act(); };
  const fail = (code) => end(() => reject(code === 'MEMORY' ? new MlError(413, 'TOO_BIG', 'This table gets too large with its recipe. Fewer columns or rows will fit.', { data: { rows: 0, where: null } }) : new MlError(500, 'FAILED', 'These data could not be prepared. Try it again, or another recipe.')));
  const timer = setTimeout(() => fail('TIMEOUT'), order.type === 'make' ? CARD.makeMs : SERVER.startMs);
  let said = '';
  child.stderr.on('data', (text) => { if (said.length < 20_000) said += text; });
  child.on('error', () => fail('FAILED'));
  whenOver(child, () => fail(/ML:MEMORY|heap out of memory|allocation failed/i.test(said) ? 'MEMORY' : 'FAILED'));
  child.on('message', (message) => {
    if (message.type === 'failed') { if (message.code === 'UNFIT') end(() => reject(new MlError(400, 'UNFIT', String(message.words).slice(0, 300)))); else fail(message.code); } else if (message.type === 'answer') end(() => resolve(message));
  });
  child.send({ type: 'start', job: { ...order, ...(order.slug && { file: pathToFileURL(fileOf(order.slug)).href }), memoryBytes: SERVER.memoryBytes, lifeMs: CARD.makeMs + SERVER.startMs, test: process.env.NODE_ENV === 'test' } }, () => {});
});
