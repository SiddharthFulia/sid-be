// /mesh/* — text → 3D on the 5090 (Shap-E / Point-E).

import { Router } from 'express';
import { maybeVault, requireVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { orderKey } from '../../services/queues/keys.js';
import { needsRoom } from '../../middlewares/uploads.js';
import {
  postCreateMeshJob, getMeshStatus, listMeshJobsCtrl, deleteMeshJobCtrl,
  streamMeshFile,
} from '../../controllers/mesh/index.js';

const router = Router();

router.post(  '/mesh/generate',      maybeVault, orderKey, limitLane('model'), needsRoom({ message: 'The server has no room for new 3D models right now. Try again later.' }), postCreateMeshJob);
router.get(   '/mesh/status/:jobId', maybeVault, getMeshStatus);
router.get(   '/mesh/list',          maybeVault, listMeshJobsCtrl);
router.get(   '/mesh/file/:jobId',   streamMeshFile);
// §75 — destructive op requires vault auth.
router.delete('/mesh/:jobId',        requireVault, deleteMeshJobCtrl);

export default router;
