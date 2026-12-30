// /games/* — Hand Runner leaderboard, and the scoreboards of all other games.
//
// Scoreboards. The browser makes a random key of 32 to 64 letters and digits and
// sends it as X-Client-Key; only its hash is kept. A name is one of ten figures
// and a number of two digits from the server. Which games have a board, what
// counts there and what is refused: services/games/boards.js.
//
//   Line { place, figure, number, value, seconds, at, mine }
//
//   GET    /games/board?game=&difficulty=&level=&span=week|all
//          -> { game, difficulty, level, kind, span, week, total, lines: [Line], mine: Line | null }
//          up to 20 lines, best first; mine is the line of this key wherever it stands. week is its Monday (UTC).
//   POST   /games/board { game, difficulty, level?, figure, value, seconds }
//          -> { number, better: { all, week }, thisWeek: { place, total, … }, allTime: { … } }
//          A result that beats neither of the two is not kept, and that is no error.
//   DELETE /games/board -> { removed }: every line of this key, in all games.
//
//   400 GAME, DIFFICULTY, LEVEL, FIGURE, SCORE, TOO_SHORT, TOO_GOOD, CLIENT_KEY   409 FULL
//   413 TOO_LARGE   429 RATE_LIMIT   503 NOT_AVAILABLE   507 DISK_FULL

import { Router } from 'express';
import { postScore, getScores } from '../../controllers/games/index.js';
import { deleteMine, getBoard, postScore as postBoardScore } from '../../controllers/games/board.js';

const router = Router();

router.post('/games/scores', postScore);
router.get( '/games/scores', getScores);

router.get(   '/games/board', getBoard);
router.post(  '/games/board', postBoardScore);
router.delete('/games/board', deleteMine);

export default router;
