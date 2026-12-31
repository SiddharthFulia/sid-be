// /face-analyze, /detect-objects, /face-health — MediaPipe + YOLOv8
// detection lane (Python sidecar).

import { Router } from 'express';
import { maybeVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { postFaceAnalyze, postObjectDetect, getFaceHealth } from '../../controllers/face/index.js';
import { largeBody } from '../../services/limits/bodies.js';

const router = Router();

router.post('/face-analyze',   maybeVault, limitLane('faces'), largeBody('POST /face-analyze'), postFaceAnalyze);
router.post('/detect-objects', maybeVault, limitLane('things'), largeBody('POST /detect-objects'), postObjectDetect);
router.get( '/face-health',    getFaceHealth);

export default router;
