// Top-level route aggregator. Each subrouter owns a domain folder
// under routes/<name>/index.js and uses its own URL prefix internally
// (so we just mount them all at /). Add a new domain by dropping a
// folder under routes/ and adding one import + use() line below.
//
// Mounted at /api by app.js, so endpoints land at /api/<route>.

import { Router } from 'express';

import healthRoutes        from './health/index.js';
import authRoutes          from './auth/index.js';
import aiRoutes            from './ai/index.js';
import adminRoutes         from './admin/index.js';
import chessRoutes         from './chess/index.js';
import deepfakeRoutes      from './deepfake/index.js';
import meshRoutes          from './mesh/index.js';
import gamesRoutes         from './games/index.js';
import ordersRoutes        from './orders/index.js';
import ytdlRoutes          from './ytdl/index.js';
import gpuWorkerRoutes     from './gpuWorker/index.js';
import aiVideoRoutes       from './aiVideo/index.js';
import imageEnhanceRoutes  from './imageEnhance/index.js';
import studioRoutes        from './studio/index.js';
import faceRoutes          from './face/index.js';
import nasaRoutes          from './nasa/index.js';
import toolsRoutes         from './tools/index.js';
import combineRoutes       from './combine/index.js';
import roomRoutes          from './room/index.js';
import roomsRoutes         from './rooms/index.js';
import editRoutes          from './edit/index.js';
import realismRoutes       from './realism/index.js';
import agentsRoutes        from './agents/index.js';
import eventsRoutes        from './events/index.js';
import osintRoutes         from './osint/index.js';
import physicsRoutes       from './physics/index.js';
import chernobylRoutes     from './chernobyl/index.js';
import cityGraphsRoutes    from './cityGraphs/index.js';
import pathfindingRoutes   from './pathfinding/index.js';
import qrSavesRoutes       from './qrSaves/index.js';
import tattooRoutes        from './tattoo/index.js';
import visionRoutes        from './vision/index.js';
import codeRunRoutes       from './codeRun/index.js';
import sentinelRoutes      from './sentinel/index.js';
import swarmRoutes         from './swarm/index.js';
import editorRoutes        from './editor/index.js';
import toolboxRoutes       from './toolbox/index.js';
import labRoutes           from './lab/index.js';
import playerRoutes        from './player/index.js';
import mlRoutes            from './ml/index.js';
import algoRoutes          from './algo/index.js';
import judgeRoutes         from './judge/index.js';

const router = Router();

router.use('/', healthRoutes);
router.use('/', authRoutes);
router.use('/', aiRoutes);
router.use('/', adminRoutes);
router.use('/', chessRoutes);
router.use('/', deepfakeRoutes);
router.use('/', meshRoutes);
router.use('/', gamesRoutes);
router.use('/', ordersRoutes);
router.use('/', ytdlRoutes);
router.use('/', gpuWorkerRoutes);
router.use('/', aiVideoRoutes);
router.use('/', imageEnhanceRoutes);
router.use('/', studioRoutes);
router.use('/', faceRoutes);
router.use('/', nasaRoutes);
router.use('/', toolsRoutes);
router.use('/', combineRoutes);
router.use('/', roomRoutes);
router.use('/', roomsRoutes);
router.use('/', editRoutes);
router.use('/', realismRoutes);
router.use('/', agentsRoutes);
router.use('/', eventsRoutes);
router.use('/', osintRoutes);
router.use('/', physicsRoutes);
router.use('/', chernobylRoutes);
router.use('/', cityGraphsRoutes);
router.use('/', pathfindingRoutes);
router.use('/', qrSavesRoutes);
router.use('/', tattooRoutes);
router.use('/', visionRoutes);
router.use('/', codeRunRoutes);
router.use('/', sentinelRoutes);
router.use('/', swarmRoutes);
router.use('/', editorRoutes);
router.use('/', toolboxRoutes);
router.use('/', labRoutes);
router.use('/', playerRoutes);
router.use('/', mlRoutes);
router.use('/', algoRoutes);
router.use('/', judgeRoutes);

export default router;
