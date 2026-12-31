// Settings, Games: what is liked and played. Behind the vault.
//
//   GET /admin/play-counts?days=7|30|90
//       -> { games: [Game], totals: the same sums without `game`, days: [Day] }
//          Game { game, likes, plays, seconds, playsWindow, secondsWindow, likesWindow }, every game there is, also those with nothing yet
//   GET /admin/play-counts/:game?days=  -> { game, days: [Day] }   404 for a game that is not there
//
//   Day { day, plays, seconds, likes }: UTC, oldest first, today is the last, days with nothing included.
//   Window: the last 7, 30 (if nothing is said) or 90 days. A like stands on the day it was given and goes from there when it is taken back.
//   One play is one person's round. The games with other people are `play-<id>`: four people at a table for a minute are four plays and four minutes.

import logger from '../../helpers/logger.js';
import { success, error } from '../../helpers/res_helper.js';
import { BoardError } from '../../services/games/boardStore.js';
import { ownerCounts, ownerDays } from '../../services/games/likes.js';
import { PLAYABLE } from '../../services/games/playable.js';

const DAYS = [7, 30, 90];

const answer = (what) => (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const days = req.query.days === undefined ? 30 : Number(req.query.days);
    if (!DAYS.includes(days)) throw new BoardError(400, 'DAYS', '7, 30 or 90 days.');
    return success(res, what(req, days));
  } catch (err) {
    if (!(err instanceof BoardError)) logger.error('admin play counts', err.message);
    return error(res, err.message, err.status || 500);
  }
};

export const getPlayCounts = answer((_req, days) => ownerCounts(days));

export const getPlayCountsOf = answer((req, days) => {
  const { game } = req.params;
  if (!PLAYABLE.has(game)) throw new BoardError(404, 'GAME', 'There is no such game.');
  return ownerDays(game, days);
});
