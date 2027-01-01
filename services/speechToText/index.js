// Words out of a recording: Groq first, Cloudflare when that one is used up, busy or out of order. Each has a share
// for this site (limits.js), counted in the database before anything is sent, so that many at once can't go over it.

import logger from '../../helpers/logger.js';
import { giveBack, take } from '../swarm/rateLimit.js';
import { Interrupted } from '../editor/errors.js';
import { HostError, MODEL, cloudflare, groq } from './hosts.js';
import { VISITOR_SECONDS, cloudflareShare, groqShare, visitorShare } from './limits.js';
import { busy, noWords, off, usedUp, yourShare } from './errors.js';
import { shrink } from './recording.js';

export { SpeechError } from './errors.js';

const MINUTE = 60_000;
const WAYS = [
  { name: 'groq', ...groq, share: groqShare },
  { name: 'cloudflare', ...cloudflare, share: cloudflareShare },
];
const ALL = 95_000, ONE = 45_000, LEAST = 3_000;       // ms. The pages give up after 120 s, and sending the file is part of that

// For how long a service is left alone after an answer like that.
const REST = { key: 10 * MINUTE, model: 60 * MINUTE, allowance: 60 * MINUTE, busy: 30_000 };
const resting = new Map();                              // name -> { kind, until }
function remember(name, { kind, retryAfterMs }) {
  // The free day of both begins at midnight UTC.
  const until = Math.min(Date.now() + (retryAfterMs || REST[kind] || 0), kind === 'allowance' ? new Date(Date.now()).setUTCHours(24, 0, 0, 0) : Infinity);
  if (REST[kind]) resting.set(name, { kind, until });
  return { kind, until };
}

function asHostError(err) {
  if (err instanceof HostError) return err;
  const lost = ['TimeoutError', 'AbortError'].includes(err?.name) || ['fetch failed', 'terminated'].includes(err?.message);
  return new HostError({ kind: lost ? 'busy' : 'unknown', detail: `${err?.name}: ${err?.message}${err?.cause?.code ? ` (${err.cause.code})` : ''}` });
}

/** Of what went wrong, the sentence that helps most: waiting a moment, waiting longer, or not waiting. */
function why(troubles) {
  if (troubles.some((t) => t.kind === 'busy')) return busy();
  const used = troubles.filter((t) => t.kind === 'allowance');
  if (used.length) return usedUp(Math.max(1000, Math.min(...used.map((t) => t.until)) - Date.now()));
  return troubles.some((t) => t.kind === 'refused' || t.kind === 'unknown') ? noWords() : off();
}

/**
 * bytes: any sound or film. language: 'hi', or nothing when the service should find out. who: what the address of the
 * visitor is counted under, or nothing for the owner. Gives { text, chunks, seconds, model, provider, fellBack, languageHonored }.
 */
export async function writeDown(bytes, { language = '', who, signal } = {}) {
  const end = Date.now() + ALL, ways = WAYS.filter((w) => w.configured());
  if (!ways.length) throw off();
  const recording = await shrink(bytes, signal).catch((err) => { throw ['TIMEOUT', 'STALLED', 'MEMORY'].includes(err.code) || err instanceof Interrupted ? busy() : err; });
  const { seconds } = recording, asked = /^[a-z]{2,3}$/.test(language) ? language : '';

  const from = Date.now(), mine = who ? visitorShare(who, seconds) : [], allowed = take(mine, from);
  if (!allowed.ok) throw yourShare(VISITOR_SECONDS, allowed.retryAfterMs);

  const troubles = [];
  for (const way of ways) {
    const rest = resting.get(way.name);
    if (rest?.until > Date.now()) { troubles.push(rest); continue; }
    const left = Math.min(ONE, end - Date.now());
    if (left < LEAST) { troubles.push({ kind: 'busy' }); break; }
    const now = Date.now(), share = way.share(seconds), got = take(share, now);
    if (!got.ok) { troubles.push({ kind: 'allowance', until: now + got.retryAfterMs }); continue; }
    try {
      const limit = AbortSignal.timeout(left);
      const words = await way.listen(recording, asked, signal ? AbortSignal.any([signal, limit]) : limit);
      resting.delete(way.name);
      return { ...words, seconds, model: MODEL, provider: way.name, fellBack: way !== WAYS[0], languageHonored: !!asked };
    } catch (err) {
      signal?.throwIfAborted();
      const failure = asHostError(err);
      logger.warn(`[speech] ${way.name}: ${failure.kind}, ${failure.message}`);
      if (err instanceof HostError) giveBack(share, now);        // it said no. Without an answer it may have done the work
      troubles.push(remember(way.name, failure));
    }
  }
  giveBack(mine, from);
  throw why(troubles);
}
