// Settings, Players: who has an account. Behind the vault.
//
//   GET    /admin/players?sort=new|seen|time&after= -> { players: [Player], next, total }
//          after: `next` of the page before.
//   POST   /admin/players/search { q, sort, after } -> the same
//          q: the beginning of an ID or a name. In the body, because the web server writes every address into its log. total: null when a search fits thousands.
//   GET    /admin/players/summary -> { accounts, new7, seen7, saves: { bytes, ceiling }, days: [{ day, joined }] }     90 days, today last
//   GET    /admin/players/:no     -> { player: Player and sessions, results: [{ game, difficulty, level, kind, best, seconds, plays, bestAt }], saves: [{ key, bytes, updatedAt }] }
//   DELETE /admin/players/:no     -> {}
//
//   Player { no, id, name, figure, createdAt, seenAt, games, results, bytes, seconds }     no: the number of the account, which is in the addresses above, so that no ID gets into a log. seenAt is a day, seconds what they have played

import logger from '../../helpers/logger.js';
import { success } from '../../helpers/res_helper.js';
import { refuse } from '../../helpers/refuse.js';
import { PlayerError } from '../../services/player/errors.js';
import { listPlayers, onePlayer, removePlayer, summary } from '../../services/player/owner.js';

const answer = (what) => (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try { return success(res, what(req)); } catch (err) {
    if (err instanceof PlayerError) return refuse(res, err.status, err.code, err.status === 503 ? 'Accounts are not available right now.' : err.message, err.more);
    logger.error('admin players', err.message);
    return refuse(res, 500, 'FAILED', 'The list of players did not answer. Try again in a minute.');
  }
};

export const getPlayers = answer(({ query: { sort, after } }) => listPlayers({ sort, after }));
export const searchPlayers = answer(({ body }) => listPlayers(body ?? {}));
export const getPlayersSummary = answer(() => summary());
export const getPlayer = answer((req) => onePlayer(req.params.no));
export const deletePlayer = answer((req) => {
  removePlayer(req.params.no);
  logger.info('PLAYERS | an account was deleted by the owner');
  return {};
});
