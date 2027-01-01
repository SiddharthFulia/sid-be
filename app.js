import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'path';
import routes from './routes/index.js';
import { NODE_ENV, FRONTEND_URL } from './helpers/constants.js';
import { apiMetricsMiddleware } from './services/metrics/apiMetrics.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import { readBody as editorBody } from './controllers/editor/index.js';
import { readBody as toolboxBody } from './controllers/toolbox/index.js';
import { readBody as codeBody } from './controllers/codeRun/index.js';
import { readBody as boardBody } from './controllers/games/board.js';
import { readBody as careBody } from './controllers/care/index.js';
import { readLike, readPlayed } from './controllers/games/counts.js';
import { readers as playerReaders } from './controllers/player/index.js';
import { readers as algoReaders } from './controllers/algo/index.js';
import { smallBodies } from './services/limits/bodies.js';
import { countCall } from './controllers/judge/index.js';
import { door, playerDoor } from './services/player/door.js';
import { countOpen } from './services/care/work/requests.js';

const app = express();

// CORS — PATCH is used by the agent chat (rename / pin). Without it the
// browser preflight fails and the FE never even reaches the BE.
const corsOptions = NODE_ENV === 'production'
  ? { origin: [FRONTEND_URL, 'https://www.siddharthfulia.com', 'http://localhost:3000'],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'] }
  : { origin: true };
// The accounts of the players have a cookie, and so stricter rules of their own.
const siteCors = cors(corsOptions);
app.use('/api/player', playerDoor);
// Training on the server knows the same accounts. It also takes numbers as bytes, and pieces with a checksum.
app.use('/api/ml', door({ types: /^application\/(json|octet-stream)\s*(;|$)/i, headers: ', Content-Encoding, X-Request-Id, X-Piece-Sum' }));
// Stars, solved questions and runs of the algorithms section, for the same accounts.
app.use('/api/algo', playerDoor);
// So does running a visitor's program.
app.use('/api/judge', door(), countCall);
app.use((req, res, next) => (res.locals.ownCors ? next() : siteCors(req, res, next)));

// Gzip / deflate response compression. Browsers send `Accept-Encoding: gzip,
// deflate, br` automatically and the middleware picks the best one. Heavy
// JSON endpoints (city graphs at 6 MB, the api-catalog, osint
// tools manifest, video lists, queue snapshots) shrink ~70-85% on the wire.
// Tiny responses (<1 KB) stay uncompressed — compression overhead dominates.
//
// The `NO_COMPRESSION_PATHS` list opts out endpoint families that either:
//   • stream (SSE — Content-Encoding: gzip would buffer until close, killing
//     the whole point of server-sent events)
//   • are pre-encoded (city-graphs binary blob route — we set the header
//     manually and stream the raw gzipped SQLite BLOB)
//   • poll at sub-second cadence where the CPU cost isn't worth the shrink
//     (job-logs is polled at 500 ms, health/stats are trivially small)
//   • return base64 payloads that don't compress well (qr-saves png_data_url)
const NO_COMPRESSION_PATHS = [
  /^\/api\/events\//,                              // SSE — server-sent events
  /^\/api\/agents\/[^/]+\/stream$/,                // SSE — agent output stream
  /^\/api\/swarm\/runs\/[^/]+\/events$/,            // SSE — agent chat
  /^\/api\/ml\/runs\/[^/]+\/events$/,               // SSE — training
  /^\/api\/judge\/runs\/[^/]+\/events$/,            // SSE — a program at work
  /^\/api\/admin\/care\//,                         // SSE: the jobs on the server
  /^\/api\/ml\/live$/,                             // SSE — how the training places are doing
  /^\/api\/admin\/ml\/live$/,                       // SSE — training, for the owner
  /^\/api\/city-graphs\/[^/]+\/graph\.json\.gz$/,  // pre-gzipped BLOB (manual header)
  /^\/api\/qr-saves\/[^/]+$/,                      // base64 png_data_url — poor ratio
  /^\/api\/job-logs\//,                            // polled at 500 ms — keep raw
  /^\/api\/[^/]+\/status\//,                       // small poll payloads
  /^\/api\/health$/,                               // tiny, poll-heavy
  /^\/api\/stats$/,                                // tiny, poll-heavy
];

app.use(compression({
  threshold: 1024,   // 1 KB minimum — smaller responses cost more CPU than they save
  level: 6,          // balanced CPU vs ratio (compression's default)
  filter: (req, res) => {
    // Don't recompress pre-encoded responses (city-graphs blob route sets
    // Content-Encoding: gzip manually before res.end()).
    if (res.getHeader('Content-Encoding')) return false;
    // SSE streams — never buffer or compress; kills real-time delivery.
    const ct = res.getHeader('Content-Type')?.toString() || '';
    if (ct.includes('text/event-stream')) return false;
    // Don't compress mp4/image streams — Cloudinary/ffmpeg already serve
    // those pre-compressed and re-compressing hurts more than it helps.
    if (/^(video|image)\//.test(ct)) return false;
    // Path-based opt-outs — streaming/polling/pre-encoded endpoint families.
    for (const rx of NO_COMPRESSION_PATHS) if (rx.test(req.path)) return false;
    // Fall through to the library's default filter (respects x-no-compression
    // header, checks the mime-db table for compressible content types).
    return compression.filter(req, res);
  },
}));

// Body parsing. The video editor, the tools, the code of the lessons, the scoreboards, the jobs
// on the server and the accounts have limits of their own. Everything else gets 200 KB here; the few routes that take
// pictures, recordings or long texts read them later, by themselves (services/limits/bodies.js).
app.use('/api/editor', editorBody);
app.use('/api/toolbox', toolboxBody);
app.use('/api/code/run', codeBody);
app.use('/api/games/board', boardBody);
app.use('/api/admin/care', careBody);
app.use('/api/games/like', readLike);
app.use('/api/games/played', readPlayed);
for (const [where, readers] of playerReaders) app.use(where, readers);
app.use('/api/algo', algoReaders);
app.use(smallBodies);

// Static — generated AI videos (supports byte-range for <video> tag)
app.use('/generated-videos', express.static(path.join(process.cwd(), 'public', 'generated-videos'), {
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
  },
}));

// Per-endpoint API usage metrics — sits AFTER body parsers (so parse
// latency is included in the measurement) and BEFORE the route mount so
// every /api/* response fires the finish listener. Recording failures
// are swallowed inside the middleware; the request path is untouched.
app.use(apiMetricsMiddleware);
// What is open right now. A restart in order waits for it.
app.use('/api', countOpen);

// Routes
app.use('/api', routes);

// 404 for any /api path the router above didn't match. Scoped to /api so
// the static mounts (/generated-videos) keep their default behaviour.
// Matched routes (including the SSE stream at /api/events/*) never reach
// this — Express only falls through here when nothing else responded.
app.use('/api', notFound);

// Final error middleware — catches sync throws AND rejected async handler
// promises (Express 5 auto-forwards those). Must be mounted last.
app.use(errorHandler);

export default app;
