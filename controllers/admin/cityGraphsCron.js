// Admin controller for the monthly city-graphs re-fetch cron.
//
//  · POST /api/admin/city-graphs/cron/trigger — fire the same routine the
//    monthly cron runs, on demand. Vault-gated at the route level.
//
//  · GET /api/admin/city-graphs/cron/status — progress of that run.
//
// The catalogue has ~150 cities at 10-15 s each (Overpass hit + 6 s etiquette
// pause), so a full pass takes tens of minutes. No HTTP request survives that
// long behind Nginx, so the trigger starts the run and returns at once; the
// admin panel polls the status route.

import logger from '../../helpers/logger.js';
import {
  runCityGraphsRefresh,
  isCityGraphsCronRunning,
  getCityGraphsCronStatus,
} from '../../services/cron/cityGraphs.js';

export async function postTriggerCityGraphsCron(_req, res) {
  if (isCityGraphsCronRunning()) {
    return res.status(409).json({
      ok: [],
      failed: [],
      running: true,
      message: 'city-graphs refresh already in flight — try again once it finishes',
    });
  }
  // The run records per-city failures itself; this only catches a crash.
  runCityGraphsRefresh({ trigger: 'manual' })
    .catch((err) => logger.error(`city-graphs manual run crashed: ${err.message}`));
  return res.status(202).json(getCityGraphsCronStatus());
}

export function getCityGraphsCronProgress(_req, res) {
  return res.status(200).json(getCityGraphsCronStatus());
}
