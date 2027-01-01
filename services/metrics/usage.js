// The questions to the table api_metrics, for Settings, APIs, and for the agent that knows the server. A month of it is
// a lot of adding up, so a thread asks them (services/database/threads.js): owning.run('usage', ['summarizeEndpoints', …]).
// What was counted in the last seconds is written down first: flushMetrics() in apiMetrics.js.

import { asAnswer } from '../../helpers/asBytes.js';
import { API_CATALOG } from '../apiCatalog/index.js';
import { readonly } from '../database/readonly.js';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Roll up metrics into a per-endpoint summary for the last 24h + 7d.
 * Returns rows sorted by 24h call count descending.
 */
export function summarizeEndpoints({ hours24 = 24, hours7d = 24 * 7 } = {}) {
  const now = Date.now();
  const since24 = Math.floor((now - hours24 * HOUR_MS) / HOUR_MS) * HOUR_MS;
  const since7d = Math.floor((now - hours7d * HOUR_MS) / HOUR_MS) * HOUR_MS;

  // Latency approximation: avg = sum / calls; "p95" is left as latency_max
  // since we don't store per-request samples. Not a true p95 — we label it
  // maxLatencyMs in the API response so callers aren't misled.
  const rows24 = readonly().prepare(`
    SELECT endpoint,
           MAX(category)              AS category,
           SUM(calls)                 AS calls_24h,
           SUM(errors)                AS errors_24h,
           SUM(cache_hits)            AS cache_hits_24h,
           SUM(latency_sum_ms)        AS latency_sum_24h,
           MAX(latency_max_ms)        AS latency_max_24h,
           SUM(status_501)            AS status_501_24h,
           MAX(hour_bucket)           AS last_hour_bucket
      FROM api_metrics
     WHERE hour_bucket >= ?
     GROUP BY endpoint
     ORDER BY calls_24h DESC
  `).all(since24);

  const rows7dMap = new Map();
  const rows7dRaw = readonly().prepare(`
    SELECT endpoint, SUM(calls) AS calls_7d
      FROM api_metrics
     WHERE hour_bucket >= ?
     GROUP BY endpoint
  `).all(since7d);
  for (const r of rows7dRaw) rows7dMap.set(r.endpoint, Number(r.calls_7d || 0));

  return rows24.map(r => {
    const calls   = Number(r.calls_24h || 0);
    const errors  = Number(r.errors_24h || 0);
    const cacheHt = Number(r.cache_hits_24h || 0);
    return {
      endpoint:        r.endpoint,
      category:        r.category,
      calls_24h:       calls,
      calls_7d:        rows7dMap.get(r.endpoint) || 0,
      errors_24h:      errors,
      error_rate:      calls ? +(errors / calls).toFixed(4) : 0,
      cache_hits_24h:  cacheHt,
      cache_hit_rate:  calls ? +(cacheHt / calls).toFixed(4) : 0,
      avg_latency_ms:  calls ? Math.round(Number(r.latency_sum_24h) / calls) : 0,
      max_latency_ms:  Number(r.latency_max_24h || 0),
      status_501_24h:  Number(r.status_501_24h || 0),
      last_hit_at:     r.last_hour_bucket
        ? new Date(Number(r.last_hour_bucket)).toISOString()
        : null,
    };
  });
}

/**
 * Coarse totals for the dashboard header.
 */
export function totalsForWindow(hours = 24) {
  const since = Math.floor((Date.now() - hours * HOUR_MS) / HOUR_MS) * HOUR_MS;
  const row = readonly().prepare(`
    SELECT COUNT(DISTINCT endpoint) AS endpoints,
           SUM(calls)               AS calls,
           SUM(errors)              AS errors,
           SUM(cache_hits)          AS cache_hits,
           SUM(status_501)          AS status_501
      FROM api_metrics
     WHERE hour_bucket >= ?
  `).get(since) || {};
  const calls  = Number(row.calls || 0);
  const errors = Number(row.errors || 0);
  const cache  = Number(row.cache_hits || 0);
  return {
    endpoints:      Number(row.endpoints || 0),
    calls,
    errors,
    error_rate:     calls ? +(errors / calls).toFixed(4) : 0,
    cache_hits:     cache,
    cache_hit_rate: calls ? +(cache / calls).toFixed(4) : 0,
    status_501:     Number(row.status_501 || 0),
  };
}

/**
 * Per-hour buckets for the trend chart (default: last 24 hours).
 */
export function hourlyBuckets(hours = 24) {
  const since = Math.floor((Date.now() - hours * HOUR_MS) / HOUR_MS) * HOUR_MS;
  const rows = readonly().prepare(`
    SELECT hour_bucket,
           SUM(calls)      AS calls,
           SUM(errors)     AS errors,
           SUM(cache_hits) AS cache_hits
      FROM api_metrics
     WHERE hour_bucket >= ?
     GROUP BY hour_bucket
     ORDER BY hour_bucket ASC
  `).all(since);
  return rows.map(r => ({
    hour:       new Date(Number(r.hour_bucket)).toISOString(),
    calls:      Number(r.calls || 0),
    errors:     Number(r.errors || 0),
    cache_hits: Number(r.cache_hits || 0),
  }));
}

/**
 * Per-endpoint hourly series for the APIs tab: one slot per hour, oldest
 * first, all endpoints on the same `hours` axis. Latency is null for an
 * hour with no calls. There are no percentiles: only sum + max are stored.
 */
export function endpointTrends(hours = 24) {
  const last  = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
  const since = last - (hours - 1) * HOUR_MS;
  const byEndpoint = new Map();
  const rows = readonly().prepare(`
    SELECT endpoint, hour_bucket, calls, latency_sum_ms, latency_max_ms
      FROM api_metrics
     WHERE hour_bucket >= ?
  `).all(since);
  for (const r of rows) {
    const i = Math.round((Number(r.hour_bucket) - since) / HOUR_MS);
    if (i < 0 || i >= hours) continue;
    let t = byEndpoint.get(r.endpoint);
    if (!t) {
      t = { calls: Array(hours).fill(0), avg_ms: Array(hours).fill(null), max_ms: Array(hours).fill(null) };
      byEndpoint.set(r.endpoint, t);
    }
    t.calls[i]  = Number(r.calls || 0);
    t.avg_ms[i] = r.calls ? Math.round(Number(r.latency_sum_ms) / r.calls) : null;
    t.max_ms[i] = Number(r.latency_max_ms || 0);
  }
  return {
    hours: Array.from({ length: hours }, (_, i) => new Date(since + i * HOUR_MS).toISOString()),
    byEndpoint,
  };
}

// ── The page itself ─────────────────────────────────────────────────

// Small lookup so we can annotate each row with catalog metadata (upstream,
// rate limit, cache TTL) without duplicating them into the metrics table.
const CATALOG_BY_ENDPOINT = new Map();
for (const entry of API_CATALOG) {
  const list = CATALOG_BY_ENDPOINT.get(entry.endpoint) || [];
  list.push(entry);
  CATALOG_BY_ENDPOINT.set(entry.endpoint, list);
}

function annotate(row) {
  const candidates = CATALOG_BY_ENDPOINT.get(row.endpoint) || [];
  // If more than one entry (same endpoint, different METHOD), take the
  // first — the metrics table doesn't yet track method separately.
  const meta = candidates[0];
  if (!meta) return row;
  return {
    ...row,
    upstream:      meta.upstream || null,
    upstream_name: meta.upstream_name || null,
    rate_limit:    meta.rate_limit || null,
    cache_ttl_sec: meta.cache_ttl_sec ?? null,
    auth_required: meta.auth_required ?? false,
    description:   meta.description || null,
    tags:          meta.tags || [],
  };
}

/** Everything getApiUsage answers (controllers/admin/apiUsage.js), as bytes. */
export function apiUsage({ hours, bucketHours, category, minCalls }) {
  let summary = summarizeEndpoints({ hours24: hours, hours7d: 24 * 7 });
  if (category) summary = summary.filter(r => r.category === category);
  if (minCalls) summary = summary.filter(r => r.calls_24h >= minCalls);
  const trends = endpointTrends(bucketHours);
  summary = summary.map(r => ({ ...annotate(r), hourly: trends.byEndpoint.get(r.endpoint) || null }));

  return asAnswer({
    window_hours: hours,
    totals:       totalsForWindow(hours),
    endpoints:    summary,
    hours:        trends.hours,   // axis for every endpoint's `hourly`
    buckets:      hourlyBuckets(bucketHours),
  });
}

/** What the agent that knows the server is told: the 25 endpoints asked most. */
export function busiest() {
  const endpoints = summarizeEndpoints({ hours24: 24, hours7d: 24 * 7 }).slice(0, 25);
  return { window_hours: 24, totals: totalsForWindow(24), endpoints, count: endpoints.length };
}
