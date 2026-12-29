// Making a picture from words and changing a photo, on hosted models. There are
// several ways to do each; when one fails the next is tried by itself. What a
// provider answered is remembered for a while, so nobody waits for a failure
// that is certain, and the pages can say beforehand what works (status()).

import logger from '../../helpers/logger.js';
import * as cloudflare from './cloudflare.js';
import * as huggingface from './huggingface.js';
import { ImageError, asFailure } from './failure.js';

export { ImageError };
export const PROVIDERS = ['cloudflare', 'huggingface'];

const way = (provider, from, model, run) => ({ provider, model, run, configured: from.configured, trouble: from.trouble });
const flux1 = way('cloudflare', cloudflare, cloudflare.FLUX1, cloudflare.flux1);
const flux2 = way('cloudflare', cloudflare, cloudflare.FLUX2, cloudflare.flux2);
const hugging = way('huggingface', huggingface, huggingface.SCHNELL, huggingface.draw);
const WAYS = { make: [flux1, flux2, hugging], edit: [flux2] };

const MINUTE = 60_000;
const ONE_WAY = 25_000;      // the longest wait for one provider
const ALL_WAYS = 50_000;     // the pages give up after 60 s
const ASK_AGAIN = 10 * MINUTE;

// What is known to fail: a refused key or a used allowance stops everything from
// that provider, a missing model or a busy one only itself.
const REST = { key: 10 * MINUTE, model: 60 * MINUTE, allowance: 60 * MINUTE, busy: 30_000 };
const known = new Map();     // provider, or provider + model → { failure, until }
const placeOf = (w, kind) => (kind === 'key' || kind === 'allowance' ? w.provider : `${w.provider} ${w.model}`);

function remember(w, failure) {
  if (!REST[failure.kind]) return;
  // The free day of Cloudflare starts at midnight UTC.
  const midnight = failure.kind === 'allowance' ? new Date(Date.now()).setUTCHours(24, 0, 0, 0) : Infinity;
  known.set(placeOf(w, failure.kind), { failure, until: Math.min(Date.now() + REST[failure.kind], midnight) });
}

function resting(w) {
  for (const place of [w.provider, `${w.provider} ${w.model}`]) {
    const k = known.get(place);
    if (k && k.until > Date.now()) return k;
    known.delete(place);
  }
  return null;
}
const busy = (w) => resting(w)?.failure.kind === 'busy';

// Of several failures, the one that tells the visitor most.
const FIRST = ['refused', 'busy', 'allowance', 'unknown', 'model', 'key', 'none'];
const worst = (failures) => failures.sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind))[0] || new ImageError('none', 'no provider is set up');

async function run(job, input, { provider, signal } = {}) {
  const end = Date.now() + ALL_WAYS;
  const failures = [];
  // The chosen provider first, one that was busy a moment ago last.
  const ways = WAYS[job].filter((w) => w.configured())
    .sort((a, b) => busy(a) - busy(b) || (b.provider === provider) - (a.provider === provider));

  for (const w of ways) {
    const before = resting(w)?.failure;
    if (before && before.kind !== 'busy') { failures.push(before); continue; }
    const left = Math.min(ONE_WAY, end - Date.now());
    if (left < 2_000) break;
    try {
      const limit = AbortSignal.timeout(left);
      const image = await w.run(input, signal ? AbortSignal.any([signal, limit]) : limit);
      known.delete(w.provider);
      known.delete(`${w.provider} ${w.model}`);
      return { image, model: w.model, provider: w.provider };
    } catch (err) {
      if (signal?.aborted) throw signal.reason;
      const failure = asFailure(err);
      logger.warn(`[image] ${job} on ${w.provider} ${w.model}: ${failure.kind}, ${failure.detail}`);
      remember(w, failure);
      failures.push(failure);
      if (failure.kind === 'refused') break;    // what one model declines is not carried to the next
    }
  }
  throw worst(failures).for(job);
}

/** @param {{ provider?: string, signal?: AbortSignal }} opts provider: the one to ask first */
export const generateImage = (prompt, opts) => run('make', { prompt }, opts);

/** @param photo { bytes, type, width, height } */
export function editImage(photo, prompt, opts) {
  // The result has the shape of the photo, 1024 px on its long side.
  const scale = 1024 / Math.max(photo.width, photo.height);
  const side = (n) => Math.max(256, Math.round((n * scale) / 16) * 16);
  return run('edit', { prompt, photo, width: side(photo.width), height: side(photo.height) }, opts);
}

// ── What works right now ───────────────────────────────────────

let asked = null;            // { at, answer }: one question at a time, for everybody

function ask() {
  if (asked && Date.now() - asked.at < ASK_AGAIN) return asked.answer;
  const ways = [...new Set(Object.values(WAYS).flat())].filter((w) => w.configured() && !resting(w));
  asked = {
    at: Date.now(),
    answer: Promise.all(ways.map(async (w) => {
      // No answer to this question says nothing about the picture itself.
      const failure = await w.trouble(w.model, AbortSignal.timeout(4_000)).catch(() => null);
      if (!failure || resting(w)) return;
      logger.warn(`[image] ${w.provider} ${w.model}: ${failure.kind}, ${failure.detail}`);
      remember(w, failure);
    })),
  };
  return asked.answer;
}

/**
 * { make: { ok, providers }, edit: { ok, providers } }; one that is not ok also
 * has the kind of failure, the words for the visitor and `again`, the time (ms)
 * from which another try makes sense.
 */
export async function status() {
  await ask();
  return Object.fromEntries(Object.entries(WAYS).map(([job, all]) => {
    const ways = all.filter((w) => w.configured());
    const stopped = ways.map((w) => resting(w)).filter((k) => k && k.failure.kind !== 'busy');
    const providers = [...new Set(ways.filter((w) => !resting(w) || busy(w)).map((w) => w.provider))];
    if (providers.length) return [job, { ok: true, providers }];
    const { kind, message } = worst(stopped.map((k) => k.failure)).for(job);
    return [job, { ok: false, providers, kind, message, again: stopped.length ? Math.min(...stopped.map((k) => k.until)) : null }];
  }));
}
