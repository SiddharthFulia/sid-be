// /osint/* — Free-tier OSINT / third-party API proxy.
//
// The BE calls these upstreams so:
//   • the FE avoids CORS pain
//   • API keys stay on the server
//   • we can add a small in-memory cache with per-endpoint TTLs
//
// Response shape mirrors the existing nasa proxy: on success we send the
// upstream JSON verbatim (so the FE can consume it directly). On upstream
// failure we return `{ error, status }` with the upstream HTTP code.
//
// Endpoints (all GET):
//   /earthquakes?window=hour|day|week|month  — USGS feed
//   /weather-alerts                          — NOAA active alert counts
//   /iss                                     — wheretheiss.at ISS position
//   /astros                                  — The Space Devs, people in space (6h cache)
//   /tools                                   — every lookup tool with its fields
//   /tool/:name/...                          — one lookup (services/osint)

import logger from '../../helpers/logger.js';
import { tools, manifest } from '../../services/osint/index.js';
import { withRequest } from '../../services/osint/_common.js';
import { fetchIss, fetchCrew, PROXY_UA } from '../../services/spaceFeeds.js';

// ─── Cache ─────────────────────────────────────────────────────
// One Map keyed by cache key → { expiresAt, payload }. Every helper below
// calls `cachedFetch(key, ttlMs, loader)` which returns the payload straight
// from memory when fresh. Cache is process-local; that's fine — PM2 restarts
// blow it away and the upstream TTL is measured in minutes.
const CACHE = new Map();
const DEFAULT_TTL_MS = 5 * 60 * 1000;   // 5 minutes for most endpoints
const EARTHQUAKE_TTL_MS = 60 * 1000;    // 1 minute

// Optional `res` param — when passed, cache hits set the `X-Cache-Hit: 1`
// response header. The metrics middleware inspects that header to
// distinguish served-from-cache calls from upstream round-trips. Legacy
// call sites that omit `res` continue to work — the header just isn't
// set, so the request counts as a normal (non-cache) hit in metrics.
async function cachedFetch(key, ttlMs, loader, res = null) {
  const now = Date.now();
  const hit = CACHE.get(key);
  if (hit && hit.expiresAt > now) {
    try { res?.setHeader?.('X-Cache-Hit', '1'); } catch {}
    return hit.payload;
  }
  const payload = await loader();
  CACHE.set(key, { expiresAt: now + ttlMs, payload });
  return payload;
}

// ─── HTTP helpers ──────────────────────────────────────────────
// Wraps global fetch with a friendlier error shape. Throws `{ status, body }`
// on non-2xx so upstream HTTP codes propagate to the client.
async function fetchJson(url, opts = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), ...opts });
  const contentType = res.headers.get('content-type') || '';
  let body;
  try {
    // Some feeds mislabel JSON (EONET sends application/rss+xml), so try to
    // parse whatever arrives and keep the text only when it isn't JSON.
    body = await res.text();
    if (contentType.includes('json') || /^\s*[[{]/.test(body)) body = JSON.parse(body);
  } catch (e) {
    if (typeof body !== 'string') body = null;
  }
  if (!res.ok) {
    const err = new Error(`upstream ${res.status}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

// Sends `{ error, status }` on upstream failure. Server errors default to 502.
function sendUpstreamError(res, err, tag) {
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 502;
  logger.error(`OSINT ${tag} FAIL | ${status}`, err?.message || err);
  return res.status(status).json({
    error: err?.message || 'upstream failure',
    status,
    detail: err?.body ?? null,
  });
}

// Log request timing consistently.
function logDone(tag, start, extra = '') {
  logger.info(`OSINT ${tag} | ${Date.now() - start}ms ${extra}`.trim());
}

// ─── Handlers ──────────────────────────────────────────────────

// GET /osint/earthquakes?window=hour|day|week|month  (USGS, 60s cache)
export const getEarthquakes = async (req, res) => {
  const start = Date.now();
  try {
    const raw = String(req.query.window || 'day').toLowerCase();
    const allowed = ['hour', 'day', 'week', 'month'];
    const window = allowed.includes(raw) ? raw : 'day';
    const url = `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_${window}.geojson`;
    const data = await cachedFetch(`eq:${window}`, EARTHQUAKE_TTL_MS, () => fetchJson(url));
    logDone('earthquakes', start, window);
    return res.json(data);
  } catch (err) {
    return sendUpstreamError(res, err, 'earthquakes');
  }
};

// GET /osint/weather-alerts  (NOAA, requires descriptive UA)
// Counts only — the full alert list is a 4 MB download that often times out.
export const getWeatherAlerts = async (req, res) => {
  const start = Date.now();
  try {
    const url = 'https://api.weather.gov/alerts/active/count';
    const data = await cachedFetch('noaa:alerts', DEFAULT_TTL_MS, () =>
      fetchJson(url, { headers: { 'User-Agent': PROXY_UA, Accept: 'application/ld+json' } })
    );
    logDone('weather-alerts', start);
    return res.json(data);
  } catch (err) {
    return sendUpstreamError(res, err, 'weather-alerts');
  }
};

// GET /osint/iss  (wheretheiss.at)
export const getIss = async (req, res) => {
  const start = Date.now();
  try {
    const data = await fetchIss();
    logDone('iss', start);
    return res.json(data);
  } catch (err) {
    return sendUpstreamError(res, err, 'iss');
  }
};

// GET /osint/astros  (The Space Devs)
export const getAstros = async (req, res) => {
  const start = Date.now();
  try {
    const data = await fetchCrew();
    logDone('astros', start);
    return res.json(data);
  } catch (err) {
    return sendUpstreamError(res, err, 'astros');
  }
};

// ─── Generic tool dispatcher ────────────────────────────────────
// Every tool file in services/osint/*.js is registered in that folder's
// index. The FE talks to two endpoints only:
//   GET /osint/tools           → manifest of all tools + their paramSchemas
//   GET /osint/tool/:name/...  → invokes tool `name` with the remaining
//                                path / query params.
// Path params after the tool name are captured under `req.params[0]` (the
// wildcard). We split them into positional slots and merge with the schema.

// GET /osint/tools  — auto-generated list, used by the FE hub to render cards.
export const getToolsManifest = async (_req, res) => {
  try {
    return res.json({ ok: true, count: Object.keys(tools).length, tools: manifest() });
  } catch (err) {
    logger.error('OSINT manifest FAIL', err?.message || err);
    return res.status(500).json({ error: 'manifest_failed' });
  }
};

// GET /osint/tool/:name/:a?/:b?/:c?  — dispatch to a registered tool.
// The tool's paramSchema declares which keys are path vs query — we thread
// path segments into path-source keys in order, and pass req.query as-is.
export const runTool = async (req, res) => {
  const start = Date.now();
  const name = String(req.params.name || '').trim();
  const tool = tools[name];
  if (!tool) {
    return res.status(404).json({ error: 'unknown_tool', tool: name });
  }

  // Assemble path params. The route mounts /osint/tool/:name/:a?/:b?/:c?/:d?
  // so up to 4 positional slots. Map them to path-source schema keys in order.
  const pathValues = [req.params.a, req.params.b, req.params.c, req.params.d].filter((v) => v !== undefined);
  const pathKeys = (tool.paramSchema || []).filter((s) => s.source === 'path').map((s) => s.key);
  const pathParams = {};
  for (let i = 0; i < pathKeys.length && i < pathValues.length; i++) {
    pathParams[pathKeys[i]] = decodeURIComponent(pathValues[i]);
  }

  try {
    // Wrap in an AsyncLocalStorage context so the shared `cached()` helper
    // inside services/osint/_common.js can find `res` and stamp
    // `X-Cache-Hit: 1` when the lookup is served from cache. The metrics
    // middleware in services/metrics/apiMetrics.js reads that header on
    // response finish to increment `cache_hits` in `api_metrics`.
    const data = await withRequest(res, () => tool.run(pathParams, req.query || {}));
    logDone(`tool:${name}`, start);
    return res.json({ ok: true, tool: name, data });
  } catch (err) {
    const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 502;
    logger.error(`OSINT tool:${name} FAIL | ${status}`, err?.message || err);
    return res.status(status).json({
      ok: false,
      tool: name,
      error: err?.message || 'tool_failure',
      status,
      detail: err?.body ?? null,
    });
  }
};
