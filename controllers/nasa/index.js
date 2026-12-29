import { error } from '../../helpers/res_helper.js';
import { proxyNasa } from '../../services/nasa.js';
import { FILE, FOLDER } from '../../services/launchPictures.js';
import logger from '../../helpers/logger.js';

/**
 * NASA API Proxy — hides API key from frontend.
 *
 * Frontend calls:  GET /api/nasa/planetary/apod?date=2024-01-01
 * Backend proxies: https://api.nasa.gov/planetary/apod?date=2024-01-01&api_key=XXX
 *
 * Also handles third-party APIs that have CORS issues:
 *   GET /api/nasa/proxy/fireball    → ssd-api.jpl.nasa.gov/fireball.api
 *   GET /api/nasa/proxy/iss         → api.wheretheiss.at (services/spaceFeeds.js)
 *   GET /api/nasa/proxy/astros      → ll.thespacedevs.com (services/spaceFeeds.js)
 *   GET /api/nasa/proxy/tle?search= → tle.ivanstanojevic.me/api/tle/
 *   GET /api/nasa/proxy/eonet       → eonet.gsfc.nasa.gov/api/v3/events
 *   GET /api/nasa/proxy/images      → images-api.nasa.gov/search
 */
export const getNasa = async (req, res) => {
  try {
    // Express 5 wildcard params come as arrays
    const raw = req.params.endpoint;
    const endpoint = Array.isArray(raw) ? raw.join('/') : raw;
    const query = req.query;

    const start = Date.now();
    const data = await proxyNasa(endpoint, query);

    logger.info(`NASA PROXY | ${Date.now() - start}ms | ${endpoint}`);

    // Landsat crops are binary; the real capture date travels in a header.
    if (Buffer.isBuffer(data?.image)) {
      res.set({
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Expose-Headers': 'X-Capture-Date',
        'X-Capture-Date': data.date,
      });
      return res.type(data.type).send(data.image);
    }

    // Send raw JSON (not wrapped) so FE can use it directly
    res.json(data);
  } catch (err) {
    logger.error(`NASA PROXY FAIL | ${req.params.endpoint}`, err.message);
    // Pass 429 through so FE can show countdown, and 400/404 so it can tell
    // "nothing found" from "feed is down".
    const status = [400, 404, 429].includes(err.status) ? err.status : 500;
    error(res, err.message, status);
  }
};

/** GET /launch-pictures/:file, a small copy of a rocket picture. The name changes with the picture. */
export const getLaunchPicture = (req, res) => {
  const gone = () => error(res, 'No such picture', 404);
  if (!FILE.test(req.params.file)) return gone();
  res.sendFile(req.params.file, { root: FOLDER, maxAge: '30d', immutable: true }, (err) => { if (err && !res.headersSent) gone(); });
};
