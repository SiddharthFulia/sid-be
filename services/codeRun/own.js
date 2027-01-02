// Runs a program on our own judge (services/judge) and says what came of it in the form sandbox.js has. It stands in the line
// with everybody's presses and runs in the same closed room. When the judge isn't there, or its room has a wall missing, or
// it doesn't have the language, nothing runs here and the answer is null: then the sandbox is asked as before.

import { ask, offered } from '../judge/ask.js';
import { LIMITS as JUDGE, MB, PRESS } from '../judge/config.js';
import { JudgeError } from '../judge/errors.js';
import { findVersion } from '../judge/languages.js';
import { signalSaid } from '../judge/shared/code/mistakes.js';
import { LIMITS, TOLD } from './config.js';
import { withNote } from './runErrors.js';
import { RunError, shorten } from './sandbox.js';

const IDS = { c: 'c', cpp: 'cpp', python: 'python', java: 'java', rust: 'rust', go: 'go', javascript: 'js', typescript: 'ts' };
const TIME = TOLD.run_timeout_ms, MEMORY = PRESS.memoryMb.usual, SECONDS = TIME / 1000;

// What ended a program, in the words of a shell. Ours puts a trap where somebody divides by zero (judge/languages.js).
const SIGNALS = { SIGSEGV: 'Segmentation fault', SIGBUS: 'Bus error', SIGABRT: 'Aborted', SIGFPE: 'Division by zero', SIGTRAP: 'Division by zero', SIGILL: 'Illegal instruction' };
// The one that names no reason gets a sentence about it.
export const signOf = (lang, signal, code) => (signal === 'SIGSEGV' ? `${SIGNALS[signal]}. ${signalSaid(lang, signal, code)}` : SIGNALS[signal] ?? null);
// The words of the judge, in the kinds the lessons know.
const KINDS = { AT_ONCE: 'STILL_RUNNING', RATE_MINUTE: 'RATE_MINUTE', RATE_DAY: 'RATE_DAY', FULL: 'SITE_BUSY', FULL_DAY: 'SITE_DAY', NOT_READY: 'SANDBOX_OFFLINE', LATE: 'SANDBOX_SLOW' };
const asRunError = ({ code, message, more }) => { const kind = KINDS[code] ?? 'SANDBOX_BROKEN'; return new RunError(kind.startsWith('SANDBOX') ? 502 : 429, kind, message, more?.retryAfterMs); };

/** How a program ended that didn't come to its end by itself, and the sentence about it. */
function saysOf({ status, ms, fault = {} }) {
  if (status === 'loud') return { ended: 'loud', note: `The program was stopped because it printed more than ${PRESS.printBytes / 1024} KB. Print less and run it again.` };
  if (status === 'memory') return { ended: 'error', note: `The program was stopped because it needed more than ${MEMORY} MB of memory.` };
  if (status !== 'slow') return null;
  if (fault.fault === 'slow') return { ended: 'slow', note: `The program needed ${(ms / 1000).toFixed(1)} seconds, and ${SECONDS} are all the time it gets.` };
  return { ended: 'slow', note: fault.text ?? `The program was stopped because it was not done after ${SECONDS} seconds, which is all the time it gets.` };
}

/** who: { owner, ip }, whose run it is in the line. */
export async function askOwn({ language, code, stdin = '', who, signal }) {
  const lang = IDS[language], there = lang && offered(lang), from = Date.now();
  if (!there) return null;
  let r;
  try {
    r = await ask({ ...who, signedIn: false, owners: new Set([who.owner]) }, { lang, code, tests: [{ input: stdin }], time: TIME, memory: MEMORY }, { waitMs: LIMITS.waitMs, signal });
  } catch (err) {
    if (signal?.aborted) throw err;
    // It went away just before it was asked. Later there is no time left for the other way.
    if ((!(err instanceof JudgeError) || err.code === 'NOT_READY') && Date.now() - from < 2000) return null;
    throw err instanceof JudgeError ? asRunError(err) : new RunError(502, 'SANDBOX_BROKEN', 'The code could not be run just now. Try again in a minute.');
  }
  const [test = {}] = r.tests, compiled = r.verdict !== 'compile', halted = r.why === 'time' || r.why === 'memory', raw = compiled ? test.stderr ?? '' : halted ? '' : r.error ?? '', all = test.output ?? '';
  const says = compiled ? saysOf(test) : halted ? { ended: 'compile', note: r.error } : null, sign = signOf(lang, test.fault?.signal, code);
  // The judge keeps the beginning of a long output and puts a sign behind it.
  const cut = all.length > 5000 && all.endsWith('\n…'), stdout = cut ? shorten(all, all.length - 2) : all, version = there.versions.find((v) => v.id === r.version);
  return {
    compiled, sign, says, raw, stdout, ran: compiled && test.status === 'unknown', stderr: withNote(withNote(raw, sign ?? ''), says?.note ?? ''),
    version: /\d[\d.]*/.exec(version?.name)?.[0] ?? null, truncated: cut, ms: Math.round((compiled ? r.ms : r.compileMs) ?? 0),
    limits: {
      ...TOLD, compile_timeout_ms: findVersion(lang)?.lang.timeMs, memory_bytes: MEMORY * MB, output_chars: PRESS.result.first,
      runs_per_minute: JUDGE.perMinute.guest, runs_per_day: JUDGE.perDay.guest,
    },
  };
}
