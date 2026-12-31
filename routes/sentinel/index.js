// /api/sentinel/* — Sentinel live-CV pipeline REST routes (contract §5).
// Real-time traffic rides the WS relay (services/sentinel/relay.js:
// /ws/live-worker, /ws/live-client/:sid, /ws/live-camera/:sid).
//
// Auth summary:
//   maybeVault        — attaches req.vault when a valid vault JWT is sent;
//                       the controller decides (live sessions need it,
//                       upload sessions don't; the list of recordings is
//                       empty without it).
//   requireVault      — faces CRUD, and deleting a session or a recording.
//   requireWorkerHmac — the GPU worker's PATCH callback, HMAC-signed
//                       with GPU_WORKER_TOKEN (see controller).
// Upload middlewares run AFTER their validators so an invalid request
// can't make us buffer a large body to disk first.

import { Router } from 'express';
import { maybeVault, requireVault } from '../../services/auth/vault.js';
import {
  postSessions, postUploadChunk, getSessionVideo,
  postStart, postStop, getSessionById, deleteSessionById,
  getRecordings, getRecordingById, deleteRecordingById,
  facesUploadMiddleware, postFaces, getFaces, getFacePhoto, deleteFaceById,
  getStatus,
  requireWorkerHmac, patchWorkerSession,
} from '../../controllers/sentinel/index.js';

const router = Router();

router.post(  '/sentinel/sessions',                  maybeVault, postSessions);
router.post(  '/sentinel/sessions/:id/upload-chunk', postUploadChunk);
router.get(   '/sentinel/sessions/:id/video',        getSessionVideo);
router.post(  '/sentinel/sessions/:id/start',        maybeVault, postStart);
router.post(  '/sentinel/sessions/:id/stop',         postStop);
router.get(   '/sentinel/sessions/:id',              getSessionById);
router.delete('/sentinel/sessions/:id',              requireVault, deleteSessionById);

router.get(   '/sentinel/recordings',     maybeVault, getRecordings);
router.get(   '/sentinel/recordings/:id', getRecordingById);
router.delete('/sentinel/recordings/:id', requireVault, deleteRecordingById);

// Photo GET is public by design: the GPU worker fetches enrolled photos
// by URL without vault credentials (uuid filename is the capability).
router.post(  '/sentinel/faces',             requireVault, facesUploadMiddleware, postFaces);
router.get(   '/sentinel/faces',             requireVault, getFaces);
router.get(   '/sentinel/faces/photo/:file', getFacePhoto);
router.delete('/sentinel/faces/:id',         requireVault, deleteFaceById);

router.get(   '/sentinel/status', getStatus);

router.patch( '/sentinel/worker/sessions/:id', requireWorkerHmac, patchWorkerSession);

export default router;
