// Runs for the lessons: on our own judge, or in the sandbox while that isn't there. The same
// program is asked for once and its answer kept for a while, so that reading a lesson twice
// costs nobody anything.

import crypto from 'crypto';
import { LIMITS, TOLD } from './config.js';
import { askOwn } from './own.js';
import { readRun, withNote } from './runErrors.js';
import { askSandbox, shorten } from './sandbox.js';

const kept = new Map();        // key → { at, weight, answer }, oldest first
const underway = new Map();    // key → promise
let bytes = 0;

const keyOf = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');

function drop(key) {
  bytes -= kept.get(key)?.weight ?? 0;
  kept.delete(key);
}

function keep(key, answer) {
  drop(key);
  const weight = 2 * (answer.stdout.length + answer.stderr.length + answer.compile_output.length + JSON.stringify(answer.problems).length) + 1_000;
  kept.set(key, { at: Date.now(), weight, answer });
  bytes += weight;
  for (const [oldest, row] of kept) {
    if (bytes <= LIMITS.cacheBytes && kept.size <= LIMITS.cacheEntries && Date.now() - row.at <= LIMITS.cacheMs) break;
    drop(oldest);
  }
}

function lookUp(key) {
  const row = kept.get(key);
  if (row && Date.now() - row.at > LIMITS.cacheMs) { drop(key); return null; }
  return row?.answer ?? null;
}

const MOST_READ = 20_000;      // letters of stderr, more than ever comes from a compiler

// The sandbox gives no exit code. A program that ran and wrote to stderr may have
// failed or only warned, so nothing is claimed about it.
// Our own judge knows more: whether it was compiled at all, which signal ended it (sign), and
// that it was too slow or too large (says). Of one that was slow or loud no mistake is known.
function shape({ ran, flooded, stdout: all, stderr, raw, version, truncated, ms, limits = TOLD, compiled, sign, says }, { language, code, own }) {
  const { stdout, text, note, ended, problems } = flooded ? { stdout: all, text: '', note: stderr, ended: 'loud', problems: [] } : {
    ...readRun({ language, ran: ran || /^(?:slow|loud)$/.test(says?.ended), stdout: all, stderr: raw.slice(0, MOST_READ), ms, code, own, limits: { seconds: TOLD.run_timeout_ms / 1000, letters: TOLD.output_chars }, compiled, signal: sign }),
    ...says,
  };
  const words = withNote(shorten(text, LIMITS.stderrChars), note), compiler = ended === 'compile';
  return {
    stdout, stderr: compiler ? '' : words, exit_code: !ran ? 1 : words.trim() ? null : 0, compile_output: compiler ? words : '',
    problems, ended, note, runtime_ms: ms, language, version, truncated, limits,
  };
}

/** who: { owner, ip }. signal: whoever asked is gone, so our own line needs no place for it any more. */
export async function runProgram({ language, code, stdin, own, who, signal }) {
  const key = keyOf([language, code, stdin, own ?? null]);
  const known = lookUp(key);
  if (known) return { ...known, cached: true };
  const ours = await askOwn({ language, code, stdin, who, signal });
  if (ours) {
    const answer = shape(ours, { language, code, own });
    if (answer.ended !== 'slow') keep(key, answer);            // how long it takes depends on the moment, too
    return { ...answer, cached: false };
  }
  if (!underway.has(key)) {
    underway.set(key, askSandbox({ language, code, stdin, who: who.ip })
      .then((r) => { const answer = shape(r, { language, code, own }); keep(key, answer); return answer; })
      .finally(() => underway.delete(key)));
  }
  return { ...await underway.get(key), cached: false };
}

export const cacheSize = () => ({ entries: kept.size, bytes });
