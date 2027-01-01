// /api/sentinel/* — Sentinel live-CV pipeline REST routes (contract §5).
// Real-time traffic rides the WS relay (services/sentinel/relay.js:
// /ws/live-worker, /ws/live-client/:sid, /ws/live-camera/:sid).
//
// Auth summary:
//   maybeVault        — attaches req.vault when a valid vault JWT is sent;
//                       the controller decides. A live session needs it.
//                       Everything else about a session or recording (feed,
//                       start, stop, list, delete) is open to the vault and
//                       to the browser that made it, which says so with its
//                       key in X-Client-Key (services/auth/madeBy.js).
//                       Somebody else's: 403 NOT_YOURS; the list has only
//                       one's own.
//   nothing           — reading one session, its video or one recording: the
//                       GPU worker and shared links have only the id, a
//                       random UUID that no open route gives away.
//   requireVault      — faces CRUD.
//   requireWorkerHmac — the GPU worker's PATCH callback, HMAC-signed
//                       with GPU_WORKER_TOKEN (see controller).
// Upload middlewares run AFTER their validators so an invalid request
// can't make us buffer a large body to disk first.

import { Router } from 'express';
import { maybeVault, requireVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { orderKey } from '../../services/queues/keys.js';
import {
  postSessions, postUploadChunk, getSessionVideo,
  postStart, postStop, getSessionById, deleteSessionById,
  getRecordings, getRecordingById, deleteRecordingById,
  facesUploadMiddleware, postFaces, getFaces, getFacePhoto, deleteFaceById,
  getStatus,
  requireWorkerHmac, patchWorkerSession,
} from '../../controllers/sentinel/index.js';
import { largeBody } from '../../services/limits/bodies.js';

const router = Router();

router.post(  '/sentinel/sessions',                  maybeVault, orderKey, limitLane('camera'), postSessions);
router.post(  '/sentinel/sessions/:id/upload-chunk', maybeVault, postUploadChunk);
router.get(   '/sentinel/sessions/:id/video',        getSessionVideo);
router.post(  '/sentinel/sessions/:id/start',        maybeVault, orderKey, limitLane('cameraStart'), postStart);
router.post(  '/sentinel/sessions/:id/stop',         maybeVault, postStop);
router.get(   '/sentinel/sessions/:id',              maybeVault, getSessionById);
router.delete('/sentinel/sessions/:id',              maybeVault, deleteSessionById);

router.get(   '/sentinel/recordings',     maybeVault, getRecordings);
router.get(   '/sentinel/recordings/:id', getRecordingById);
router.delete('/sentinel/recordings/:id', maybeVault, deleteRecordingById);

// Photo GET is public by design: the GPU worker fetches enrolled photos
// by URL without vault credentials (uuid filename is the capability).
router.post(  '/sentinel/faces',             requireVault, facesUploadMiddleware, postFaces);
router.get(   '/sentinel/faces',             requireVault, getFaces);
router.get(   '/sentinel/faces/photo/:file', getFacePhoto);
router.delete('/sentinel/faces/:id',         requireVault, deleteFaceById);

router.get(   '/sentinel/status', getStatus);

router.patch( '/sentinel/worker/sessions/:id', requireWorkerHmac, largeBody('PATCH /sentinel/worker/sessions/:id'), patchWorkerSession);

export default router;
