// /osint/* — Free-tier OSINT proxy routes.
//
// All handlers live in controllers/osint/index.js. Every route is GET, public,
// and cached in-memory.

import { Router } from 'express';
import {
  getEarthquakes,
  getWeatherAlerts,
  getIss,
  getAstros,
  getToolsManifest,
  runTool,
} from '../../controllers/osint/index.js';

const router = Router();

// Geo / environment
router.get('/osint/earthquakes',    getEarthquakes);
router.get('/osint/weather-alerts', getWeatherAlerts);

// Space
router.get('/osint/iss',        getIss);
router.get('/osint/astros',     getAstros);

// ─── Generic tool dispatcher ───────────────────────────────────
// Serves the auto-generated tool registry under services/osint/*.js. The FE
// hits `/osint/tools` for the manifest, then `/osint/tool/:name/:a?/:b?/:c?/:d?`
// to invoke a specific tool with up to 4 positional path params.
router.get('/osint/tools',                              getToolsManifest);
router.get('/osint/tool/:name',                         runTool);
router.get('/osint/tool/:name/:a',                      runTool);
router.get('/osint/tool/:name/:a/:b',                   runTool);
router.get('/osint/tool/:name/:a/:b/:c',                runTool);
router.get('/osint/tool/:name/:a/:b/:c/:d',             runTool);

export default router;
