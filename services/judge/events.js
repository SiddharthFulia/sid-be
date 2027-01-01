// What a listener hears of a press. An event is made into the bytes of the stream once, and everybody gets the same bytes.
// What is in a test or a result is made into text in the judge (short.js), and the API never looks into it.
//
//   queued { position, estimateMs, again? }      without a number: only the newest one counts
//   compiling { total, again? } · test { n, status, … } · done { the result } · failed { code, message }
//   saved { id }       behind `done`, when the history of the visitor has it. id is null when it couldn't be kept
//
// Every turn has a thousand numbers of its own: 1 is `compiling`, 2 and up are the tests, 999 is the end. So whoever comes
// back says the last number they saw. `done` has everything in it, so of a run that is over nothing else is told.

import { QUESTION } from './errors.js';

const TURN = 1000, END = Buffer.from('\n\n');
export const seqOf = (turn, { type, n }) => turn * TURN + (type === 'compiling' ? 1 : type === 'test' ? 2 + n : 999);

/** parts: the JSON of the event, in one or more pieces of bytes. */
const framed = (seq, type, ...parts) => ({ seq, type, bytes: Buffer.concat([Buffer.from(`${seq === null ? '' : `id: ${seq}\n`}event: ${type}\ndata: `), ...parts, END]) });
/** One that came over the wire as text. */
export const passedOn = ({ seq, is }, text) => framed(seq, is, text);
/** A small one that the API says by itself. */
export const said = (seq, type, data) => framed(seq, type, Buffer.from(JSON.stringify({ type, at: Date.now(), ...data })));

/** Why nothing came of a run, in words. */
export const FAILED = {
  BROKEN: 'Our server could not finish this run, and it was not your code. Please press again.',
  WAITED: 'This run waited too long for its turn, so it was taken out of the line. Please press again.',
  LEFT: 'Nobody was listening to this run any more, so it was taken out of the line.',
  AWAY: 'The server that runs code is not there right now. Please try again in a few minutes.',
  QUESTION,
};

/** What is known of a run that its visitor stopped. */
export const stoppedResult = ({ kind, slug, lang, version }, tests = [], total = 0) => ({
  kind, slug, lang, version, verdict: 'stopped', passed: tests.filter((t) => t.status === 'right').length, total, ms: null, memory: null, compileMs: null, tests, stopped: true,
});

/** The end of a run, from its row and the text of its result. same: another run made it. */
export function ending({ status, code, turn }, text, same = false) {
  const type = status === 'failed' ? 'failed' : 'done', seq = seqOf(turn, { type });
  if (code in FAILED || !text) return said(seq, 'failed', { code: code ?? 'BROKEN', message: FAILED[code] ?? FAILED.BROKEN });
  // The text is an object that has something in it, so what the API adds stands before its first field.
  return framed(seq, type, Buffer.from(`{"type":"${type}",${same ? '"same":true,' : ''}`), text.subarray(1));
}
