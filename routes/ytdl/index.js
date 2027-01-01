// /yt-dl/* — paste-a-YouTube-URL → save MP3 or MP4.

import { Router } from 'express';
import { maybeVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { orderKey } from '../../services/queues/keys.js';
import { needsRoom } from '../../middlewares/uploads.js';
import {
  postCreate, getStatus, getList, streamFile, removeJob,
} from '../../controllers/ytdl/index.js';

const router = Router();

// Each handler answers only to the browser that made the job, or to the vault.
router.use('/yt-dl', maybeVault);

router.post(  '/yt-dl',             orderKey, limitLane('download'), needsRoom({ message: 'The server has no room for new downloads right now. Try again later.' }), postCreate);
router.get(   '/yt-dl/list',        getList);
router.get(   '/yt-dl/status/:id',  getStatus);
router.get(   '/yt-dl/file/:id',    streamFile);
router.delete('/yt-dl/:id',         removeJob);

export default router;
