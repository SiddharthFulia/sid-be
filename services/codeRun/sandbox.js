// Asks the public sandbox to run a program. Nothing is ever run on this server, and
// the address of the sandbox stays in this file. Used by the Run button of the
// lessons and by the agent chat.

import logger from '../../helpers/logger.js';
import { visitorRule } from '../limits/perVisitor.js';
import { take } from '../swarm/rateLimit.js';
import { LIMITS, PAUSE, TOLD } from './config.js';
import { withoutKeeper } from './runErrors.js';

const SANDBOX = 'https://emkc.org/api/v1/piston/execute';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Its message is for the visitor. */
export class RunError extends Error {
  constructor(status, code, message, retryAfterMs) {
    super(message);
    this.name = 'RunError';
    Object.assign(this, { status, code, retryAfterMs });
  }
}

// What happened, and what the visitor can do about it
const SAID = {
  SANDBOX_CLOSED:  ['The sandbox that runs the code does not take programs from this site right now, so nothing was run.', ''],
  SANDBOX_BUSY:    ['The sandbox that runs the code has too much to do right now, so nothing was run.', ''],
  SANDBOX_SLOW:    [`The sandbox gave no answer within ${LIMITS.waitMs / 1000} seconds.`, ' Try again with a smaller input.'],
  SANDBOX_BROKEN:  ['The sandbox did not answer properly, so there is no result.', ' Try again in a minute.'],
  SANDBOX_OFFLINE: ['The sandbox that runs the code cannot be reached right now, so nothing was run.', ''],
};

// ── Pauses ─────────────────────────────────────────────────────
// When the sandbox fails several times in a row we leave it alone for a while. A
// program can make it fail too, so the failures of one address pause only that one.

const ALL = 'everybody';
/** The agent chat, which has limits of its own per message. Only those of the whole site count for it here. */
export const AGENTS = 'agents';
const pauses = new Map();     // address or ALL → { until, code }
let failed = [];              // the addresses behind the last failures
let round = 0;

function pause(whom, ms, code) {
  const now = Date.now();
  for (const [key, p] of pauses) if (p.until <= now) pauses.delete(key);
  pauses.set(whom, { until: now + ms, code });
  logger.warn(`CODE RUN | sandbox left alone for ${Math.round(ms / 1000)} s | ${code} | ${whom === ALL ? 'for everybody' : 'for one address'}`);
}

function assertNotPaused(who) {
  for (const whom of [ALL, who]) {
    const p = pauses.get(whom);
    const left = p ? p.until - Date.now() : 0;
    if (left <= 0) continue;
    const minutes = Math.ceil(left / MINUTE);
    throw new RunError(503, 'SANDBOX_PAUSED', `${SAID[p.code][0]} The next try is possible in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}.`, left);
  }
}

function noteFailure(who, { code, waitMs }) {
  if (code === 'SANDBOX_CLOSED') return pause(ALL, PAUSE.refusedMs, code);
  if (code === 'SANDBOX_BUSY') return pause(ALL, Math.min(Math.max(waitMs || MINUTE, 10_000), 60 * MINUTE), code);
  failed = [...failed, who].slice(-PAUSE.after);
  if (failed.length < PAUSE.after) return;
  if (new Set(failed).size === 1) return pause(who, PAUSE.firstMs, code);
  pause(ALL, Math.min(PAUSE.firstMs * 2 ** round++, PAUSE.longestMs), code);
}

function noteAnswer() { failed = []; round = 0; pauses.delete(ALL); }

// ── Limits ─────────────────────────────────────────────────────

const underway = new Map();   // address → how many
let total = 0;

function takeRun(who) {
  if (who !== AGENTS && (underway.get(who) || 0) >= LIMITS.atOnce) throw new RunError(429, 'STILL_RUNNING', 'Your last runs are not finished yet. Wait for one of them, then try again.', 3_000);
  if (total >= LIMITS.siteAtOnce) throw new RunError(429, 'SITE_BUSY', 'Several people are running code right now. Try again in a few seconds.', 5_000);
  // The agents of the chat run programs too, in a program of their own: so the table counts (shared).
  const r = take([
    ...(who === AGENTS ? [] : [
      visitorRule('code', who, LIMITS.perMinute, MINUTE, 'RATE_MINUTE'),
      visitorRule('code', who, LIMITS.perDay, DAY, 'RATE_DAY'),
    ]),
    { name: 'code:site', ms: MINUTE, limit: LIMITS.sitePerMinute, say: 'SITE_BUSY', shared: true },
    { name: 'code:site', ms: DAY, limit: LIMITS.sitePerDay, say: 'SITE_DAY', shared: true },
  ]);
  if (r.ok) return;
  const words = {
    RATE_MINUTE: `That was ${LIMITS.perMinute} runs in a minute, which is the limit. Try again in a minute.`,
    RATE_DAY: `That was the last of your ${LIMITS.perDay} runs for today. They start again at midnight UTC.`,
    SITE_BUSY: 'Many people are running code right now. Try again in a minute.',
    SITE_DAY: 'All runs of this site for today are used up. They start again at midnight UTC.',
  };
  throw new RunError(429, r.rule.say, words[r.rule.say], r.retryAfterMs);
}

// ── The question ───────────────────────────────────────────────

const trouble = (code, detail, waitMs) => Object.assign(new Error(detail), { code, waitMs });

/** The text of an answer, or null when it is longer than `most`. Leaving the loop closes the connection. */
async function readUpTo(body, most) {
  const parts = [];
  let size = 0;
  for await (const part of body ?? []) {
    size += part.length;
    if (size > most) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

async function ask(program, signal) {
  const res = await fetch(SANDBOX, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(program), signal, redirect: 'error',
  });
  if (!res.ok) {
    res.body?.cancel().catch(() => {});
    const seconds = Number(res.headers.get('retry-after'));
    throw trouble([401, 403].includes(res.status) ? 'SANDBOX_CLOSED' : res.status === 429 ? 'SANDBOX_BUSY' : 'SANDBOX_BROKEN', `status ${res.status}`, seconds > 0 ? seconds * 1000 : 0);
  }
  const text = await readUpTo(res.body, LIMITS.answerBytes);
  if (text === null) return { ran: true, stdout: '', stderr: 'The program printed far too much, so its output was not kept. Print less and run it again.', truncated: true, flooded: true };
  let said;
  try { said = JSON.parse(text); } catch { throw trouble('SANDBOX_BROKEN', 'not JSON'); }
  if (typeof said?.ran !== 'boolean' && typeof said?.stdout !== 'string') throw trouble('SANDBOX_BROKEN', 'JSON without a result');
  return said;
}

const text = (v) => (typeof v === 'string' ? v : '');
export const shorten = (s, most) => (s.length <= most ? s : `${s.slice(0, most).replace(/[\uD800-\uDBFF]$/, '')}\n[Shortened here. Only the first ${most.toLocaleString('en-US')} characters are kept.]`);

/**
 * Runs a program: { ran, stdout, stderr, version, truncated, ms }, and for readRun `raw`, all of
 * stderr as it came, and `flooded` when nothing was kept. Everything that keeps it from running is
 * a RunError. `who` is the address the limits count for, or AGENTS; `signal` stops the waiting.
 */
export async function askSandbox({ language, code, stdin = '', who, signal }) {
  assertNotPaused(who);
  takeRun(who);
  underway.set(who, (underway.get(who) || 0) + 1);
  total += 1;
  const started = Date.now();
  const late = AbortSignal.timeout(LIMITS.waitMs);
  try {
    const said = await ask({ language, source: code, stdin }, signal ? AbortSignal.any([signal, late]) : late);
    noteAnswer();
    const raw = text(said.stderr);
    // Its own words for more output than it lets through. A compiler with a long message is
    // stopped in the same way: what it said so far is the reason, so that stays.
    const { text: before, keepers } = said.ran === false ? withoutKeeper(raw) : {};
    if (keepers) {
      const letters = TOLD.output_chars.toLocaleString('en-US');
      said.stderr = before.trim() ? `${before.trimEnd()}\n[Cut off here: the service that runs the code lets about ${letters} letters through in all.]`
        : `The program was stopped because it printed too much. The service that runs it lets about ${letters} letters through in all, so print less and run it again.`;
      said.truncated = true;
    }
    const stdout = shorten(text(said.stdout), LIMITS.stdoutChars), stderr = shorten(text(said.stderr), LIMITS.stderrChars);
    return {
      raw, flooded: !!said.flooded, ran: said.ran !== false, stdout, stderr, version: text(said.version).slice(0, 40) || null,
      truncated: !!said.truncated || stdout !== text(said.stdout) || stderr !== text(said.stderr), ms: Date.now() - started,
    };
  } catch (err) {
    if (signal?.aborted) throw err;          // the asker went away, which says nothing about the sandbox
    const known = err.code in SAID ? err : trouble(late.aborted ? 'SANDBOX_SLOW' : 'SANDBOX_OFFLINE', err.cause?.code || err.name);
    logger.warn(`CODE RUN | ${language} | ${known.code} | ${known.message}`);
    noteFailure(who, known);
    throw new RunError(502, known.code, SAID[known.code].join(''));
  } finally {
    total -= 1;
    const left = underway.get(who) - 1;
    if (left > 0) underway.set(who, left); else underway.delete(who);
  }
}
