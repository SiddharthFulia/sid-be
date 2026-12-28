// Pathfinding — AI recommendation controller.
//
// POST /api/pathfinding/recommend  { city, query }
//   → { ok, recommendations: [{ name, kind, reason, area,
//                               rating?, price?, url?, walking_minutes? }],
//       sources: [url, url, ...], model, used_web_search, cached }
//
// The FE Pathfinding lab lets the user describe what they're looking for
// in plain English ("italian restaurant in bandra") and gets back 3-5
// real place suggestions. These are hints only — the FE then matches
// each name against the city_places table via the existing fuzzy search
// endpoint, or falls back to Nominatim geocoding if no match.
//
// Primary model: `openai/gpt-oss-120b`, falling back to
// `openai/gpt-oss-20b` when it fails or returns nothing usable. Both answer
// from training data (no web search), so `sources` is always empty and
// `used_web_search` always false. Optional `?model=` query overrides the
// primary model against a small allowlist.
//
// Cache: (city, query) → { recommendations, model }, 6h TTL. Rate limit:
// 5 req/min/IP. Both 429 responses set a Retry-After header.

import { GROQ_API_KEY } from '../../helpers/constants.js';
import { success, error } from '../../helpers/res_helper.js';
import logger from '../../helpers/logger.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Timeout for a single Groq call.
const GROQ_TIMEOUT_MS = 30 * 1000;

// ── In-memory cache (6h TTL) ──
// Map<`${model}::${citySlug}::${normalizedQuery}`,
//     { data: { recommendations, model }, expiresAt }>
const CACHE = new Map();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE = 500;

function cacheGet(key) {
  const e = CACHE.get(key);
  if (!e) return null;
  if (Date.now() > e.expiresAt) { CACHE.delete(key); return null; }
  return e.data;
}
function cacheSet(key, data) {
  if (CACHE.size >= MAX_CACHE) {
    // Naive eviction — drop the oldest 10%
    const drop = Math.ceil(MAX_CACHE * 0.1);
    let i = 0;
    for (const k of CACHE.keys()) {
      if (i++ >= drop) break;
      CACHE.delete(k);
    }
  }
  CACHE.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Rate limiter (naive per-IP, 5 req/min) ──
// Keeps one visitor from using up the daily Groq allowance.
// Map<ip, number[]> = timestamps of recent hits within the window.
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const arr = (RATE_LIMIT.get(ip) || []).filter((t) => t >= cutoff);
  if (arr.length >= RATE_LIMIT_MAX) {
    const retryAfter = Math.max(1, Math.ceil((arr[0] + RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfter };
  }
  arr.push(now);
  RATE_LIMIT.set(ip, arr);
  return { allowed: true };
}

// Periodic janitor — drop empty IP entries so the Map doesn't grow
// unbounded on a long-lived process. Runs every 5 minutes.
setInterval(() => {
  const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS;
  for (const [ip, arr] of RATE_LIMIT.entries()) {
    const filtered = arr.filter((t) => t >= cutoff);
    if (!filtered.length) RATE_LIMIT.delete(ip);
    else RATE_LIMIT.set(ip, filtered);
  }
}, 5 * 60 * 1000).unref?.();

// ── Prompts ──
// Explicit "well-known" language nudges the model to recall famous venues
// rather than invent. Fields it can't know without the web (rating, url,
// walking_minutes) are asked for as null.
const buildLlmSystem = (city) => `You are a local guide for ${city}. Given a query, return 3-5 real place recommendations as strict JSON.

Fields per place:
  name             — official/common name (string)
  kind             — restaurant | cafe | park | mall | hotel | hospital | museum | etc (string)
  reason           — one line, under 100 chars, why this place
  area             — neighbourhood name within ${city} (string)
  rating           — null (you cannot verify)
  price            — "$" | "$$" | "$$$" | "$$$$" | null
  url              — null (you cannot verify)
  walking_minutes  — null

Only well-known real places — do not fabricate. Respond ONLY with a JSON array, no markdown, no code fence, no prose.`;

const buildRetryLlmSystem = (city) => `You MUST respond with ONLY a JSON array. No prose. No markdown. No code fences. You are a local guide for ${city}. Return 3-5 real place recommendations. Schema: [{"name":"...","kind":"restaurant|cafe|park|mall|hotel|hospital|museum|...","reason":"one line, <100 chars","area":"neighbourhood name","rating":null,"price":null,"url":null,"walking_minutes":null}]. Only real places — never invented. Output the raw JSON array and nothing else.`;

// ── JSON extraction ──
// Best-effort JSON extraction. Models sometimes put a preamble ("Here
// are…") ahead of the JSON or wrap it in ```json fences even when told not
// to. This pulls the first well-formed [ ... ] block out.
function extractJsonArray(text) {
  if (!text || typeof text !== 'string') return null;
  let trimmed = text.trim();

  // Strip common preambles.
  trimmed = trimmed
    .replace(/^\s*(here\s+(are|is)|based\s+on|i\s+searched|after\s+searching|according\s+to)[^[]*?(?=\[)/i, '')
    .trim();

  try {
    const p = JSON.parse(trimmed);
    if (Array.isArray(p)) return p;
    if (p && Array.isArray(p.recommendations)) return p.recommendations;
    if (p && Array.isArray(p.places)) return p.places;
    if (p && Array.isArray(p.results)) return p.results;
  } catch { /* fall through */ }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      const p = JSON.parse(fenced[1].trim());
      if (Array.isArray(p)) return p;
      if (p && Array.isArray(p.recommendations)) return p.recommendations;
      if (p && Array.isArray(p.places)) return p.places;
      if (p && Array.isArray(p.results)) return p.results;
    } catch { /* fall through */ }
  }

  const start = trimmed.indexOf('[');
  const end = trimmed.lastIndexOf(']');
  if (start !== -1 && end > start) {
    const slice = trimmed.slice(start, end + 1);
    try {
      const p = JSON.parse(slice);
      if (Array.isArray(p)) return p;
    } catch { /* give up */ }
  }
  return null;
}

// Normalise one entry into the response schema. Drops anything that
// clearly isn't a place. Clamps string lengths so a rogue model can't
// blow up the FE render. Optional fields (rating, price, url,
// walking_minutes) are omitted rather than set to null so the FE can
// simply check truthiness.
function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim().slice(0, 120);
  if (!name) return null;
  const kind = String(raw.kind || raw.type || 'place').trim().toLowerCase().slice(0, 40) || 'place';
  const reason = String(raw.reason || raw.why || '').trim().slice(0, 200);
  const area = String(raw.area || raw.neighbourhood || raw.neighborhood || raw.locality || '').trim().slice(0, 80);

  const out = { name, kind, reason, area };

  // Rating: accept number 1-5, string "4.4", or null. Clamp to [1, 5].
  const rawRating = raw.rating ?? raw.stars ?? raw.score;
  if (rawRating != null && rawRating !== '') {
    const n = Number(rawRating);
    if (Number.isFinite(n) && n > 0 && n <= 5) out.rating = Math.round(n * 10) / 10;
  }

  // Price: accept "$", "$$", "$$$", "$$$$", or null. Anything else → skip.
  const rawPrice = String(raw.price ?? raw.priceRange ?? '').trim();
  if (/^\${1,4}$/.test(rawPrice)) out.price = rawPrice;

  // URL: must be http(s), reasonable length.
  const rawUrl = String(raw.url || raw.link || raw.href || raw.website || '').trim();
  if (/^https?:\/\/\S+$/i.test(rawUrl) && rawUrl.length <= 500) out.url = rawUrl;

  // Walking minutes: positive integer, capped at 120 (2h walk is
  // absurd for a city recommendation).
  const rawWalk = raw.walking_minutes ?? raw.walk_minutes ?? raw.walkingMinutes ?? raw.walk_time;
  if (rawWalk != null && rawWalk !== '') {
    const n = Number(rawWalk);
    if (Number.isFinite(n) && n > 0 && n <= 120) out.walking_minutes = Math.round(n);
  }

  return out;
}

// ── Direct Groq call ──
// Uses fetch directly instead of the shared services/groq.js helper for the
// hard abort timeout (a hanging Groq call can't stall the request beyond
// GROQ_TIMEOUT_MS) and the HTTP status on errors.
async function callGroq({ model, system, user, temperature = 0.3, maxTokens = 2000 }) {
  if (!GROQ_API_KEY) throw new Error('Groq API key not configured');

  const body = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    max_tokens: maxTokens,
    temperature,
    stream: false,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') {
      const err = new Error(`Groq ${model} timed out after ${GROQ_TIMEOUT_MS}ms`);
      err.status = 504;
      throw err;
    }
    throw e;
  }
  clearTimeout(timer);

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const err = new Error(errBody?.error?.message || `Groq API error: ${res.status}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  // Extract ONLY the content field. The models also return a sibling
  // `reasoning` field — it's not JSON and would only confuse the parser.
  return {
    reply: data?.choices?.[0]?.message?.content || '',
    model: data?.model || model,
  };
}

const userMsg = (city, query) => `Query: ${query}\nCity: ${city}\nReturn the JSON array now.`;

async function tryLlm({ city, query, model }) {
  const res = await callGroq({
    model, // 'openai/gpt-oss-120b' or 'openai/gpt-oss-20b'
    system: buildLlmSystem(city),
    user: userMsg(city, query),
    maxTokens: 2000,
    temperature: 0.3,
  });
  let items = extractJsonArray(res.reply);
  let modelOut = res.model;
  if (!items) {
    // One retry with a stricter prompt.
    const retry = await callGroq({
      model,
      system: buildRetryLlmSystem(city),
      user: userMsg(city, query),
      maxTokens: 2000,
      temperature: 0.2,
    });
    items = extractJsonArray(retry.reply);
    modelOut = retry.model || modelOut;
  }
  return { items, model: modelOut };
}

// Whitelist of models the FE is allowed to force via `?model=`. Anything
// else silently falls back to the default. Keeps a hostile caller from
// routing us to an expensive tier.
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const FALLBACK_MODEL = 'openai/gpt-oss-20b';
const ALLOWED_MODEL_OVERRIDES = new Set([DEFAULT_MODEL, FALLBACK_MODEL]);

// The response keeps `sources` + `used_web_search` because the FE reads them.
const payload = (data, cached) => ({
  ok: true,
  recommendations: data.recommendations,
  sources: [],
  model: data.model,
  used_web_search: false,
  cached,
});

export const postRecommend = async (req, res) => {
  try {
    const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const rl = checkRateLimit(ip);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfter));
      return error(res, `Too many requests — try again in ${rl.retryAfter}s`, 429);
    }

    const rawCity = String(req.body?.city || '').trim();
    const rawQuery = String(req.body?.query || '').trim();
    if (!rawCity) return error(res, 'city is required', 400);
    if (!rawQuery) return error(res, 'query is required', 400);
    if (rawQuery.length < 2) return error(res, 'query too short', 400);
    if (rawQuery.length > 300) return error(res, 'query too long (max 300)', 400);

    const city = rawCity.slice(0, 60);
    const query = rawQuery.slice(0, 300);

    const requestedModel = String(req.query?.model || '').trim().toLowerCase();
    const primaryModel = ALLOWED_MODEL_OVERRIDES.has(requestedModel)
      ? requestedModel
      : DEFAULT_MODEL;

    const cacheKey = `${primaryModel}::${city.toLowerCase()}::${query.toLowerCase()}`;

    const cached = cacheGet(cacheKey);
    if (cached) {
      logger.info(`PATHFIND RECOMMEND (cache) | city=${city} | q="${query.slice(0, 60)}"`);
      return success(res, payload(cached, true));
    }

    const start = Date.now();
    logger.info(`PATHFIND RECOMMEND | city=${city} | q="${query.slice(0, 60)}" | model=${primaryModel}`);

    // Primary model first, then the other one.
    let items = null;
    let modelUsed = primaryModel;
    const failures = [];
    for (const model of [primaryModel, primaryModel === DEFAULT_MODEL ? FALLBACK_MODEL : DEFAULT_MODEL]) {
      try {
        const out = await tryLlm({ city, query, model });
        modelUsed = out.model || model;
        if (out.items?.length) { items = out.items; break; }
        logger.warn(`recommend ${model} returned no parseable list`);
      } catch (e) {
        failures.push(e);
        logger.warn(`recommend ${model} failed: ${e.message}`);
      }
    }

    // Both calls errored — return a friendly message rather than the raw
    // Groq error. 429/413 both mean "Groq refused because tier limits".
    if (failures.length === 2) {
      const throttled = failures.some((e) => e.status === 429 || e.status === 413
        || /429|rate\s*limit|Request Entity Too Large|413/i.test(e.message));
      if (throttled) {
        res.setHeader('Retry-After', '30');
        return error(res, 'The recommender is rate-limited by Groq right now — try again in 30s.', 429);
      }
      return error(res, 'The recommender is temporarily unavailable — please try again in a moment.', 502);
    }

    // Still nothing — degrade gracefully. Return 200 with empty items
    // + a friendly `message` so the FE can render "no matches — try
    // rephrasing" inside the popover rather than a red error toast.
    if (!items || !items.length) {
      return success(res, {
        ok: false,
        recommendations: [],
        sources: [],
        model: modelUsed,
        used_web_search: false,
        cached: false,
        message: 'No recommendations for this query — try being more specific (e.g. "italian in bandra" or "coffee near powai").',
      });
    }

    // ── Normalise + trim to 5 ──
    const recommendations = items
      .map(normalizeEntry)
      .filter(Boolean)
      .slice(0, 5);

    if (!recommendations.length) {
      return error(res, 'No usable recommendations returned.', 502);
    }

    const data = { recommendations, model: modelUsed };
    cacheSet(cacheKey, data);
    logger.info(`PATHFIND RECOMMEND OK | ${Date.now() - start}ms | model=${modelUsed} | n=${recommendations.length}`);
    return success(res, payload(data, false));
  } catch (err) {
    logger.error(`Pathfinding recommend failed: ${err.message}`);
    return error(res, err.message);
  }
};

export default postRecommend;
