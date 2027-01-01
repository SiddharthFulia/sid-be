// Settings, Scoreboards: what stands on the boards of the games. Behind the vault.
//
//   GET    /admin/scoreboards -> { week, games: [slug], lists: [{ game, difficulty, level, kind, lines, thisWeek, best: Line }] }
//   GET    /admin/scoreboards/lines?game=&difficulty=&level=&offset= -> { more, lines: [Line] }
//          with a difficulty or level one list, best first; else the newest of that game or of all.
//   DELETE /admin/scoreboards/lines/:id
//
//   Line { id, game, difficulty, level, kind, figure, number, best, bestSeconds, bestAt, week, weekBest, updatedAt }

import logger from '../../helpers/logger.js';
import { success, error } from '../../helpers/res_helper.js';
import { BOARDS, listOf } from '../../services/games/boards.js';
import { BoardError, listsOf, ownerLines, removeLine, weekOf } from '../../services/games/boardStore.js';

const PAGE = 50;

const answer = (what) => async (req, res) => {
  try {
    return success(res, await what(req));
  } catch (err) {
    if (!(err instanceof BoardError)) logger.error('admin scoreboards', err.message);
    return error(res, err.message, err.status || 500);
  }
};

export const getBoards = answer(async () => ({ week: weekOf(), games: Object.keys(BOARDS), lists: await listsOf(Object.keys(BOARDS)) }));

export const getBoardLines = answer((req) => {
  const { game, difficulty, level } = req.query;
  if (game && !Object.hasOwn(BOARDS, game)) throw new BoardError(400, 'GAME', 'There is no scoreboard for this game.');
  const offset = Math.min(Math.max(Math.trunc(Number(req.query.offset)) || 0, 0), 1e6);
  return ownerLines({ game, list: game && (difficulty || level) ? listOf({ game, difficulty, level }) : null, limit: PAGE, offset });
});

export const deleteBoardLine = answer((req) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || !removeLine(id)) throw new BoardError(404, 'NOT_FOUND', 'This line is not on the scoreboard any more.');
  logger.info(`SCOREBOARD | line ${id} taken away by the owner`);
  return { removed: 1 };
});
