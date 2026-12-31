// /vision/* — deep + light vision analysis, all on the BE.
//
// POST /api/vision/deep-analyze    multipart 'image' → forces the deep pipeline
//                                  (BLIP caption + CLIP tags + InsightFace +
//                                  YOLOv8 + PaddleOCR + Depth-Anything + palette)
// POST /api/vision/extract-subject multipart 'image' + ?mode=auto|dark|depth
//                                  → 1-bit alpha mask + bbox + centroid +
//                                    RGBA thumbnail of the extracted subject.
//                                    Pure OpenCV — fast, no model weights.
// GET  /api/vision/health          Python service + cache + rate-limit diagnostics
//
// The limits stand in controllers/vision/index.js (PER_MINUTE) and are checked before the
// picture is read.
// Underlying compute runs in the Python face-service (FACE_SERVICE_URL,
// port 5000 locally, same host on Oracle).

import { Router } from 'express';
import { perVisitor } from '../../services/limits/perVisitor.js';
import {
  postVisionDeepAnalyze,
  postExtractSubject,
  getVisionHealth,
  visionUploadMiddleware,
  PER_MINUTE,
} from '../../controllers/vision/index.js';

const router = Router();
const limit = (name, { most, all }) => perVisitor({ name: `vision-${name}`, most, all, minutes: 1, what: `At most ${most} pictures can be read` });

router.post('/vision/deep-analyze',    limit('deep', PER_MINUTE.deep),       visionUploadMiddleware, postVisionDeepAnalyze);
router.post('/vision/extract-subject', limit('extract', PER_MINUTE.extract), visionUploadMiddleware, postExtractSubject);
router.get( '/vision/health',          getVisionHealth);

export default router;
