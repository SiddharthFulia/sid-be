// /games/* — Hand Runner leaderboard, the scoreboards of all other games, and how much
// every game is liked and played.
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
//
// Likes, plays and time. One person, one like for each game: the browser's random key in
// X-Client-Key, of which only a hash is kept. Which games: services/games/playable.js.
//
//   GET    /games/counts -> { games: { [game]: { likes, plays, seconds } }, mine: [game] }
//          only games that have likes or plays; `runner` is Hand Runner, `play-<id>` a game with other people
//   POST   /games/like { game, on: true | false } -> { likes, mine }
//   POST   /games/played { game, seconds, round } -> { plays: 0 | 1, seconds: what of it was counted }
//          Real playing since the last report, in seconds. round: a random id of 16 to 40 letters and
//          digits. The first report of a round counts the play and needs 10 seconds, later ones only
//          add time. May come as text/plain, so that sendBeacon can send it. Not for `play-<id>`: the
//          rooms count their matches themselves.
//
//   400 GAME, ON, CLIENT_KEY, SECONDS, ROUND, TOO_SHORT   409 FULL   413 TOO_LARGE
//   429 RATE_LIMIT, MANY_LIKES   503 NOT_AVAILABLE   507 DISK_FULL

import { Router } from 'express';
import { maybeVault } from '../../services/auth/vault.js';
import { limitLane } from '../../services/limits/lanes.js';
import { postScore, getScores } from '../../controllers/games/index.js';
import { deleteMine, getBoard, postScore as postBoardScore } from '../../controllers/games/board.js';
import { getCounts, postLike, postPlayed } from '../../controllers/games/counts.js';

const router = Router();

router.post('/games/scores', maybeVault, limitLane('score'), postScore);
router.get( '/games/scores', getScores);

router.get(   '/games/board', getBoard);
router.post(  '/games/board', postBoardScore);
router.delete('/games/board', deleteMine);

router.get(   '/games/counts', getCounts);
router.post(  '/games/like',   postLike);
router.post(  '/games/played', postPlayed);

export default router;
