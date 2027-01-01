// GET /api/admin/api-usage — vault-gated aggregated metrics endpoint.
//
// Reads from the `api_metrics` table (populated by services/metrics/apiMetrics.js)
// and returns per-endpoint 24h+7d rollups plus hourly buckets for the trend chart.
// A thread adds them up (services/metrics/usage.js).
//
// Query params:
//   ?hours=24         window for the per-endpoint summary (default 24)
//   ?buckets=24       hours of trend data to return (default 24)
//   ?category=osint   optional filter — only endpoints in this category
//   ?minCalls=1       drop endpoints below this call count in the summary

import { flushMetrics } from '../../services/metrics/apiMetrics.js';
import { owning } from '../../services/database/threads.js';
import { sendBytes } from '../../helpers/asBytes.js';
import { error } from '../../helpers/res_helper.js';
import logger from '../../helpers/logger.js';

export async function getApiUsage(req, res) {
  try {
    const hours = clamp(parseInt(req.query.hours, 10) || 24, 1, 24 * 30);
    const bucketHours = clamp(parseInt(req.query.buckets, 10) || 24, 1, 24 * 30);
    const category = String(req.query.category || '').trim().toLowerCase();
    const minCalls = clamp(parseInt(req.query.minCalls, 10) || 0, 0, 1_000_000);

    await flushMetrics();
    return sendBytes(res, await owning.run('usage', ['apiUsage', { hours, bucketHours, category, minCalls }]));
  } catch (err) {
    logger.error('admin getApiUsage failed', err.message);
    return error(res, err.message, 500);
  }
}

function clamp(n, min, max) {
  if (!Number.isFinite(n)) return min;
  return Math.min(Math.max(n, min), max);
}
