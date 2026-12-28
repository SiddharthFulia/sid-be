// AI assist endpoints — Groq, Gemini (text + vision) and the prompt coach.
// Everything returns inline. The agent chat lives under /api/swarm.

import { Router } from 'express';
import { limitAssist } from '../../middlewares/limitAssist.js';
import {
  postGroqChat, postGeminiChat, postGeminiVision, postPromptCoach,
} from '../../controllers/ai/index.js';

const router = Router();

// Cloud lanes
router.post('/groq',          limitAssist, postGroqChat);
// §76 follow-up — Gemini text + vision now route through Groq under the
// hood (the controllers detect GEMINI_ENABLED and pick Groq when it's off).
// FE keeps the same `/api/gemini` + `/api/gemini/vision` URLs and payload
// shapes — responses are tagged `provider: 'gemini-via-groq'` so the FE
// can tell. To re-enable native Gemini: set GEMINI_ENABLED=1 in the BE
// .env and pm2 restart sid-be — the controllers will switch back without
// any code change.
//
// Note: image-out (`enhanceImageGemini`, used by /api/image-enhance) is
// NOT covered by this fallback — Groq has no image-output model. That
// endpoint still requires GEMINI_ENABLED=1 to function.
router.post('/gemini',        limitAssist, postGeminiChat);
router.post('/gemini/vision', limitAssist, postGeminiVision);

// Prompt coach — turns a plain-English idea into a model-tuned image prompt.
router.post('/ai/prompt-coach', limitAssist, postPromptCoach);

export default router;
