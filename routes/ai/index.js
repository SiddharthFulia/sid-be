// AI assist endpoints — Groq chat, Gemini vision and the prompt coach.
// Everything returns inline. The agent chat lives under /api/swarm.

import { Router } from 'express';
import { limitAssist } from '../../middlewares/limitAssist.js';
import {
  postGroqChat, postGeminiVision, postPromptCoach, postScene,
} from '../../controllers/ai/index.js';
import { largeBody } from '../../services/limits/bodies.js';

const router = Router();

// Cloud lanes
router.post('/groq',          limitAssist, postGroqChat);
// §76 follow-up — Gemini vision now routes through Groq under the hood
// (the controller detects GEMINI_ENABLED and picks Groq when it's off).
// Responses are tagged `provider: 'gemini-via-groq'` so the FE can tell.
// To re-enable native Gemini: set GEMINI_ENABLED=1 in the BE .env and
// pm2 restart sid-be — the controller switches back without any code change.
//
// Note: image-out (`enhanceImageGemini`, used by /api/image-enhance) is
// NOT covered by this fallback — Groq has no image-output model. That
// endpoint still requires GEMINI_ENABLED=1 to function.
router.post('/gemini/vision', limitAssist, largeBody('POST /gemini/vision'), postGeminiVision);

// Prompt coach — turns a plain-English idea into a model-tuned image prompt.
router.post('/ai/prompt-coach', limitAssist, postPromptCoach);

// A few words become a 3D scene of simple shapes.
router.post('/ai/scene', limitAssist, postScene);

export default router;
