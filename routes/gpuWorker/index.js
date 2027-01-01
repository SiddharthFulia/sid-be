// /gpu-worker/* — polling client endpoints called by the Lightning AI
// (and home-5090) worker. Auth via the shared worker token; controllers
// check it themselves.

import { Router } from 'express';
import { plainError } from '../../helpers/plainError.js';
import { fromWorker, workerBody } from '../../services/limits/bodies.js';
import { readSign } from '../../services/pc/signs.js';
import { openLine } from '../../helpers/withoutPaths.js';
import {
  postRegister, postClaim, postGiveBack, getNextJob, postJobComplete, postJobFailed, postJobProgress,
  postImageComplete, postImageFailed, postImageProgress,
  postLipsyncProgress, postLipsyncComplete, postLipsyncFailed,
  postAudioProgress, postAudioComplete, postAudioFailed,
  postMeshJob, postMeshProgress, postMeshComplete, postMeshCompleteBinary, postMeshFailed,
  postDeepfakeJob, postDeepfakeProgress, postDeepfakeComplete, postDeepfakeFailed,
  postYtJob, postYtProgress, postYtComplete, postYtFailed,
  postRoomProgress, postRoomComplete, postRoomFailed,
} from '../../controllers/gpuWorker/index.js';
import * as ml from '../../controllers/gpuWorker/ml.js';
import { getOrders, postLogs, postState } from '../../controllers/gpuWorker/pc.js';

const router = Router();

// What the worker reports is read on the job's page, so a parser's words stop here.
router.use('/gpu-worker', workerBody, (req, _res, next) => {
  for (const key of ['error', 'message', 'logLine']) {
    if (typeof req.body?.[key] === 'string') req.body[key] = openLine(plainError(req.body[key]));
  }
  if (fromWorker(req)) readSign(req);
  next();
});

router.post('/gpu-worker/register',         postRegister);
router.get( '/gpu-worker/next-job',         getNextJob);
// Before it begins: is that still to be done, and by me? (services/queues)
router.post('/gpu-worker/claim',            postClaim);
router.post('/gpu-worker/give-back',        postGiveBack);
router.post('/gpu-worker/job-complete',     postJobComplete);
router.post('/gpu-worker/job-failed',       postJobFailed);
router.post('/gpu-worker/job-progress',     postJobProgress);

// Image enhancer worker callbacks
router.post('/gpu-worker/image-progress', postImageProgress);
router.post('/gpu-worker/image-complete', postImageComplete);
router.post('/gpu-worker/image-failed',   postImageFailed);

// Lip Sync worker callbacks
router.post('/gpu-worker/lipsync-progress', postLipsyncProgress);
router.post('/gpu-worker/lipsync-complete', postLipsyncComplete);
router.post('/gpu-worker/lipsync-failed',   postLipsyncFailed);

// Audio Studio worker callbacks
router.post('/gpu-worker/audio-progress',   postAudioProgress);
router.post('/gpu-worker/audio-complete',   postAudioComplete);
router.post('/gpu-worker/audio-failed',     postAudioFailed);

// Mesh worker callbacks (text → 3D on 5090).
router.get( '/gpu-worker/mesh-job/:jobId',  postMeshJob);
router.post('/gpu-worker/mesh-progress',    postMeshProgress);
router.post('/gpu-worker/mesh-complete',         postMeshComplete);
router.post('/gpu-worker/mesh-complete-binary',  postMeshCompleteBinary);
router.post('/gpu-worker/mesh-failed',           postMeshFailed);

// Deepfake worker callbacks (Vault-gated lane).
router.get( '/gpu-worker/deepfake-job/:jobId', postDeepfakeJob);
router.post('/gpu-worker/deepfake-progress',   postDeepfakeProgress);
router.post('/gpu-worker/deepfake-complete',   postDeepfakeComplete);
router.post('/gpu-worker/deepfake-failed',     postDeepfakeFailed);

// YouTube downloader 5090 worker callbacks. /yt-complete/:jobId takes
// a multipart upload — multer is wrapped inside the controller export
// itself, no additional middleware needed at the route layer.
router.get( '/gpu-worker/yt-job/:jobId',       postYtJob);
router.post('/gpu-worker/yt-progress',         postYtProgress);
router.post('/gpu-worker/yt-complete/:jobId',  postYtComplete);
router.post('/gpu-worker/yt-failed',           postYtFailed);

// Room Designer V2.1 render callbacks.
router.post('/gpu-worker/room-progress',       postRoomProgress);
router.post('/gpu-worker/room-complete',       postRoomComplete);
router.post('/gpu-worker/room-failed',         postRoomFailed);

// Machine learning. The contract is services/ml/README.md.
router.post('/gpu-worker/ml-beat',             ml.postBeat);
router.get( '/gpu-worker/ml-next',             ml.getNext);
router.get( '/gpu-worker/ml-job/:runId',       ml.getJob);
router.get( '/gpu-worker/ml-piece/:runId/:pass/:part', ml.getPiece);
router.post('/gpu-worker/ml-keep',             ml.postKeep);
router.post('/gpu-worker/ml-progress',         ml.postProgress);
router.post('/gpu-worker/ml-complete',         ml.postComplete);
router.post('/gpu-worker/ml-failed',           ml.postFailed);
router.post('/gpu-worker/ml-stopped',          ml.postStopped);

// The settings: start, stop and restart on the PC, what runs there and the lines it prints (services/pc).
router.get( '/gpu-worker/orders',              getOrders);
router.post('/gpu-worker/state',               postState);
router.post('/gpu-worker/logs',                postLogs);

export default router;
