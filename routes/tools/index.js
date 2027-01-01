// /tools/* group — single-purpose endpoints that don't deserve their
// own folder. Each handler lives in its existing controller; we just
// gather them here so the route file stays readable.
//
//   /generate-image · /image-edit · /image-tools · /tts · /summarize  → controllers/hf/index.js
//   /music/generate · /stt                              → controllers/aiVideo/index.js
//   /job-logs/:lane/:jobId                              → inline

import { Router } from 'express';
import { postImageGen, postImageEdit, getImageTools, postTTS, postSummarize } from '../../controllers/hf/index.js';
import { postMusicGenerate, postSpeechToText } from '../../controllers/aiVideo/index.js';
import { maybeVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { orderKey } from '../../services/queues/keys.js';
import { linesAreOpen } from '../../services/auth/vaultOnly.js';
import { filmNumber } from '../../services/ffmpeg/filmId.js';
import { limitAssist } from '../../middlewares/limitAssist.js';
import { listLogs } from '../../services/aiVideo/logStore.js';
import { success, error } from '../../helpers/res_helper.js';
import { largeBody } from '../../services/limits/bodies.js';

const router = Router();

// Hosted pictures (services/imageGen): make one, change a photo, and what works right now.
// Making and changing share a limit per address; the vault owner has none.
router.post('/generate-image', maybeVault, postImageGen);
router.post('/image-edit',     maybeVault, limitLane('photo'), largeBody('POST /image-edit'), postImageEdit);
router.get( '/image-tools',    getImageTools);
router.post('/tts',            maybeVault, limitLane('speech'), postTTS);
router.post('/summarize',      limitAssist, largeBody('POST /summarize'), postSummarize);

// Music + speech-to-text (services/speechToText) — public, no auth needed. Their limits, like the one of /tts: services/limits/lanes.js
router.post('/music/generate', maybeVault, orderKey, limitLane('music'), postMusicGenerate);
router.post('/stt',            maybeVault, limitLane('listen'), largeBody('POST /stt'), postSpeechToText);

// Unified log feed — FE polls during a job with ?since=<ms> for cheap
// incremental updates. Lanes: 'video' | 'image' | 'lipsync' | 'audio'
// | 'mesh' | 'deepfake'. Those of a deepfake are for the vault, like the job itself.
// What lies in the vault has no lines without it, like an id that never was.
router.get('/job-logs/:lane/:jobId', maybeVault, (req, res) => {
  const lane = String(req.params.lane || '').toLowerCase();
  const jobId = lane === 'combine' ? filmNumber(req.params.jobId, req.vault) : req.params.jobId;
  if (!['video', 'image', 'lipsync', 'audio', 'mesh', 'deepfake', 'combine'].includes(lane)) {
    return error(res, "lane must be 'video' | 'image' | 'lipsync' | 'audio' | 'mesh' | 'deepfake' | 'combine'", 400);
  }
  const sinceTs = parseInt(req.query.since, 10) || 0;
  const limit = Math.min(parseInt(req.query.limit, 10) || 80, 500);
  const logs = jobId === null || !linesAreOpen(req, lane, jobId) ? [] : listLogs({ jobId, lane, sinceTs, limit });
  return success(res, { logs, nextSince: logs.length ? logs[logs.length - 1].ts : sinceTs });
});

export default router;
