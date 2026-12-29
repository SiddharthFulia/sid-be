// /games/* — Hand Runner leaderboard.

import { Router } from 'express';
import { postScore, getScores } from '../../controllers/games/index.js';

const router = Router();

router.post('/games/scores', postScore);
router.get( '/games/scores', getScores);

export default router;
