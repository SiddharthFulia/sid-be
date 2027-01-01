// /api/room/* — AI Room Designer V2 routes.
//
// Vault gating policy:
//   - /analyze       open (anyone can try the analyzer)
//   - /render        requireVault (Cloudinary cost + GPU minutes)
//   - /status        open by its id, but the film that was sent in only goes to the
//                    browser it came from, to the vault and to the worker
//   - DELETE         requireVault

import { Router } from 'express';
import { maybeVault, requireVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { orderKey } from '../../services/queues/keys.js';
import {
  roomUploadMiddleware,
  postAnalyzeRoom,
  postRenderRoom,
  getRoomStatus,
  deleteRoom,
} from '../../controllers/room/index.js';
import { getSplatSample } from '../../controllers/room/splatSamples.js';

const router = Router();

router.post(  '/room/analyze',       maybeVault, orderKey, limitLane('room'), roomUploadMiddleware, postAnalyzeRoom);
router.post(  '/room/render',        requireVault, orderKey, postRenderRoom);
router.get(   '/room/status/:jobId', maybeVault, getRoomStatus);
router.delete('/room/:jobId',        requireVault, deleteRoom);

// Splat-viewer sample-scene cache. Lazy-downloads from Hugging Face
// using HF_TOKEN, caches to disk, streams with Range support.
router.get(   '/splat-sample/:slug',  getSplatSample);

export default router;
