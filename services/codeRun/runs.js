// Runs for the lessons: the same program is asked for once and its answer kept for
// a while, so that reading a lesson twice costs the sandbox nothing.

import crypto from 'crypto';
import { LIMITS, TOLD } from './config.js';
import { askSandbox } from './sandbox.js';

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
  const weight = 2 * (answer.stdout.length + answer.stderr.length) + 1_000;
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

// The sandbox gives no exit code. A program that ran and wrote to stderr may have
// failed or only warned, so nothing is claimed about it.
const shape = ({ ran, stdout, stderr, version, truncated, ms }, language) => ({
  stdout, stderr, exit_code: !ran ? 1 : stderr.trim() ? null : 0, compile_output: ran ? '' : stderr,
  runtime_ms: ms, language, version, truncated, limits: TOLD,
});

export async function runProgram({ language, code, stdin, who }) {
  const key = keyOf([language, code, stdin]);
  const known = lookUp(key);
  if (known) return { ...known, cached: true };
  if (!underway.has(key)) {
    underway.set(key, askSandbox({ language, code, stdin, who })
      .then((r) => { const answer = shape(r, language); keep(key, answer); return answer; })
      .finally(() => underway.delete(key)));
  }
  return { ...await underway.get(key), cached: false };
}

export const cacheSize = () => ({ entries: kept.size, bytes });
