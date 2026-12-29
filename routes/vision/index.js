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
// See controllers/vision/index.js for the per-endpoint rate limits
// (deep 3/min, extract-subject 5/min).
// Underlying compute runs in the Python face-service (FACE_SERVICE_URL,
// port 5000 locally, same host on Oracle).

import { Router } from 'express';
import {
  postVisionDeepAnalyze,
  postExtractSubject,
  getVisionHealth,
  visionUploadMiddleware,
} from '../../controllers/vision/index.js';

const router = Router();

router.post('/vision/deep-analyze',    visionUploadMiddleware, postVisionDeepAnalyze);
router.post('/vision/extract-subject', visionUploadMiddleware, postExtractSubject);
router.get( '/vision/health',          getVisionHealth);

export default router;
