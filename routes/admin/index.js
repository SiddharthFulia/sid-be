// /admin/* — Vault-gated monitoring + queue control.

import { Router } from 'express';
import { requireVault } from '../../services/auth/vault.js';
import {
  getServerStats, getDbStats, getQueueStats, getWorkers,
  postPurgeQueue, getActivityTimeseries, getDiskStats, postMeasureDisk, getMeshStats,
  getCloudinaryUsage, getCloudinaryResources, postCloudinaryDelete,
} from '../../controllers/admin/index.js';
import {
  getTables as getDbTables,
  getTableRows as getDbTableRows,
  postQuery as postDbQuery,
  postAsk as postDbAsk,
} from '../../controllers/admin/dbExplorer.js';
import {
  postTriggerKeepAlive,
  getKeepAliveStatusHandler,
} from '../../controllers/admin/keepAlive.js';
import { postTriggerCityGraphsCron, getCityGraphsCronProgress } from '../../controllers/admin/cityGraphsCron.js';
import { getApiUsage } from '../../controllers/admin/apiUsage.js';
import { getApiGuide, getApiLive } from '../../controllers/admin/apiGuide.js';
import { getRooms, getRoomMatches, searchRoomMatches, getRoomDays, deleteRoom, postRemoveName } from '../../controllers/admin/rooms.js';
import { getBoards, getBoardLines, deleteBoardLine } from '../../controllers/admin/scoreboards.js';
import { getPlayCounts, getPlayCountsOf } from '../../controllers/admin/playCounts.js';
import {
  getMl, getMlLive, getMlRuns, getMlDatasets, getMlModels, getMlPeople, searchMl, postMlStop, deleteMlRun, deleteMlDataset, deleteMlModel, deleteMlPerson, postMlDelete, postMlPlace, getMlLog,
} from '../../controllers/admin/ml.js';
import { getAlgo, getAlgoQuestions, getAlgoRuns, getAlgoTables } from '../../controllers/admin/algo.js';
import careRoutes from './care.js';
import { getLines, getLive, getMessage, getMessages, postAgain, postEmpty, postOut } from '../../controllers/admin/queues.js';
import { getWork, getWorkLive } from '../../controllers/admin/careWork.js';
import pcRoutes from './pc.js';
import { getPlayers, searchPlayers, getPlayersSummary, getPlayer, deletePlayer } from '../../controllers/admin/players.js';

const router = Router();

router.use(careRoutes);   // cleaning, restarting and deploying the server
router.use(pcRoutes);     // the PC with the graphics card: what runs there, start and stop

router.get( '/admin/server-stats', requireVault, getServerStats);
router.get( '/admin/db-stats',     requireVault, getDbStats);
router.get( '/admin/disk-stats',   requireVault, getDiskStats);
router.post('/admin/disk-stats/measure', requireVault, postMeasureDisk);
router.get( '/admin/mesh-stats',   requireVault, getMeshStats);
router.get( '/admin/queues',       requireVault, getQueueStats);
router.get( '/admin/workers',      requireVault, getWorkers);
router.get( '/admin/ml',           requireVault, getMl);
// Machine learning: live, lists, stopping, deleting, and closing a place. The head of the controller says what there is.
router.get(   '/admin/ml/live',          requireVault, getMlLive);
router.get(   '/admin/ml/runs',          requireVault, getMlRuns);
router.get(   '/admin/ml/datasets',      requireVault, getMlDatasets);
router.get(   '/admin/ml/models',        requireVault, getMlModels);
router.get(   '/admin/ml/people',        requireVault, getMlPeople);
router.get(   '/admin/ml/log',           requireVault, getMlLog);
router.post(  '/admin/ml/search',        requireVault, searchMl);
router.post(  '/admin/ml/delete',        requireVault, postMlDelete);
router.post(  '/admin/ml/places/:where', requireVault, postMlPlace);
router.post(  '/admin/ml/runs/:id/stop', requireVault, postMlStop);
router.delete('/admin/ml/runs/:id',      requireVault, deleteMlRun);
router.delete('/admin/ml/datasets/:id',  requireVault, deleteMlDataset);
router.delete('/admin/ml/models/:id',    requireVault, deleteMlModel);
router.delete('/admin/ml/people/:no',    requireVault, deleteMlPerson);

// Algorithms: runs, stars and solved questions of everybody in numbers, and the sizes of its tables.
router.get( '/admin/algo',           requireVault, getAlgo);
router.get( '/admin/algo/questions', requireVault, getAlgoQuestions);
router.get( '/admin/algo/runs',      requireVault, getAlgoRuns);
router.get( '/admin/algo/tables',    requireVault, getAlgoTables);
router.get( '/admin/activity',     requireVault, getActivityTimeseries);
router.post('/admin/queues/purge', requireVault, postPurgeQueue);
// Every line with its messages, as our own tables know them.
router.get( '/admin/queues/lines',              requireVault, getLines);
router.get( '/admin/queues/live',               requireVault, getLive);
router.get( '/admin/queues/messages',           requireVault, getMessages);
router.get( '/admin/queues/messages/:id',       requireVault, getMessage);
router.post('/admin/queues/messages/:id/again', requireVault, postAgain);
router.post('/admin/queues/messages/:id/out',   requireVault, postOut);
router.post('/admin/queues/lines/:queue/empty', requireVault, postEmpty);

// What the server works on right now, and what a restart would do to it.
router.get( '/admin/care/work',      requireVault, getWork);
router.get( '/admin/care/work/live', requireVault, getWorkLive);

// Cloudinary management — Settings → Cloudinary tab.
router.get( '/admin/cloudinary/usage',     requireVault, getCloudinaryUsage);
router.get( '/admin/cloudinary/resources', requireVault, getCloudinaryResources);
router.post('/admin/cloudinary/delete',    requireVault, postCloudinaryDelete);

// Database Explorer — Settings → Database tab. Schema introspection +
// safe row browser + read-only SQL + Groq natural-language → SELECT.
// `:name` and SQL are vetted inside the service before execution.
router.get( '/admin/db/tables',         requireVault, getDbTables);
router.get( '/admin/db/tables/:name',   requireVault, getDbTableRows);
router.post('/admin/db/query',          requireVault, postDbQuery);
router.post('/admin/db/ask',            requireVault, postDbAsk);

// Keep-alive queue — nightly cron + manual trigger. Vault-gated so anon
// visitors can't spam publishes.
router.post('/admin/keep-alive/trigger', requireVault, postTriggerKeepAlive);
router.get( '/admin/keep-alive/status',  requireVault, getKeepAliveStatusHandler);

// City-graphs monthly re-fetch — cron runs on the 1st of every month at
// 03:15 UTC; this endpoint fires the exact same routine on demand so we
// don't have to wait. Vault-gated so anon visitors can't spam Overpass.
router.post('/admin/city-graphs/cron/trigger', requireVault, postTriggerCityGraphsCron);
router.get( '/admin/city-graphs/cron/status',  requireVault, getCityGraphsCronProgress);

// Per-endpoint API metrics — aggregated hourly buckets from api_metrics.
// Populated by the apiMetrics middleware wired in app.js.
router.get('/admin/api-usage', requireVault, getApiUsage);
// The guide of all endpoints, and how much each is used right now.
router.get('/admin/api-guide', requireVault, getApiGuide);
router.get('/admin/api-live',  requireVault, getApiLive);

// The rooms of /play: what runs now, finished matches, days and hours, ending a
// room, and taking a name out of everything.
router.get(   '/admin/rooms',         requireVault, getRooms);
router.get(   '/admin/rooms/matches', requireVault, getRoomMatches);
router.post(  '/admin/rooms/matches/search', requireVault, searchRoomMatches);
router.get(   '/admin/rooms/days',    requireVault, getRoomDays);
router.post(  '/admin/rooms/names',   requireVault, postRemoveName);
router.delete('/admin/rooms/:id',     requireVault, deleteRoom);
// Scoreboards of the games: every list with its size and its best line, the lines
// of one game or the newest of all, and taking one away.
router.get(   '/admin/scoreboards',           requireVault, getBoards);
router.get(   '/admin/scoreboards/lines',     requireVault, getBoardLines);
router.delete('/admin/scoreboards/lines/:id', requireVault, deleteBoardLine);
// How much every game is liked and played, in all and day by day.
router.get(   '/admin/play-counts',       requireVault, getPlayCounts);
router.get(   '/admin/play-counts/:game', requireVault, getPlayCountsOf);
// Players: the list with search and three orders, how many there are, one of them,
// and deleting one. Nobody can have the ID "summary".
router.get(   '/admin/players',         requireVault, getPlayers);
router.post(  '/admin/players/search',  requireVault, searchPlayers);
router.get(   '/admin/players/summary', requireVault, getPlayersSummary);
router.get(   '/admin/players/:no',     requireVault, getPlayer);
router.delete('/admin/players/:no',     requireVault, deletePlayer);

export default router;
