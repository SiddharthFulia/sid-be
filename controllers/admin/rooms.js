// Settings, Rooms: what happens on /play. Behind the vault.
//
//   GET    /admin/rooms -> { on, tick: { late50, late99, longest, load, rate }, limits: { live, people }, connections, addresses, memory, rooms: [Card + isOpen, round, people, startedAt] }
//          on: false while their process is not there; then there are no rooms and no figures, tick and limits are null
//          late50, late99: null until a live match ran; longest: null when none ran in the last ten minutes
//          limits: what is in force now (ROOMS_LIVE, ROOMS_LIVE_PEOPLE)
//          addresses: false when nginx does not say who asks for a ticket: then all visitors share the limits of one address
//   GET    /admin/rooms/matches?game=&day=&offset= -> { more, matches: [Match] }
//   POST   /admin/rooms/matches/search { q, game, day, offset } -> the same   q: the beginning of a player's name. In the body, because the web server writes every address into its log. (GET still takes q, for a page that was open before.)
//   GET    /admin/rooms/days?from=&to= -> { days: [{ day, game, matches, people, seconds }], hours: [24 numbers of matches], hard: [Load] }   UTC, a year at most
//          Load { hour: '2026-12-31T14:00:00Z', live, people, load, late99, longest, rate, memory }: the hardest ten seconds of an hour with a live match, oldest first, of the last 31 of these days
//   DELETE /admin/rooms/:id
//   POST   /admin/rooms/names { name } -> { removed }   in finished matches and in running rooms it becomes "Player"
//
//   Match { id, game, options, isOpen, startedAt, createdAt (the end), seconds, seats, people, winner: seat or null, note, players: [{ seat, name, bot, place, score }] }

import logger from '../../helpers/logger.js';
import { error, success } from '../../helpers/res_helper.js';
import { db } from '../../services/aiVideo/db.js';
import { owning } from '../../services/database/threads.js';
import { askRooms, roomsFigures } from '../../services/rooms/handover.js';
import { addressesKnown } from '../../services/rooms/tickets.js';
import { bare } from '../../services/rooms/shared/names.js';
import { playTables } from '../../services/rooms/tables.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const wrong = (message, status = 400) => Object.assign(new Error(message), { status });

let kept = null;
const tables = () => {
  try { return (kept ??= playTables(db)); } catch (err) { logger.error('[rooms] tables', err.message); throw wrong('The history of the rooms is not available right now.', 503); }
};

/** A thread reads them. Where nobody has played yet the tables are made first. */
const history = async (...asked) => {
  try { return await owning.run('history', asked); } catch (err) { if (!/no such table/.test(err.message)) throw err; }
  tables();
  return owning.run('history', asked);
};

const answer = (what) => async (req, res) => {
  try { return success(res, await what(req)); } catch (err) {
    if (!err.status) logger.error('admin rooms', err.message);
    return error(res, err.message, err.status || 500);
  }
};
const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 40) : '');
const day = (v, usual) => { if (v === undefined || v === '') return usual; if (!DAY.test(v)) throw wrong('A day looks like 2026-12-31.'); return v; };
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

export const getRooms = answer(async () => {
  const now = await askRooms('rooms').catch(() => null);
  const { connections = 0, memory = 0 } = roomsFigures() || {};
  return { on: !!now, tick: now?.tick ?? null, limits: now?.limits ?? null, connections, addresses: addressesKnown(), memory, rooms: now?.rooms ?? [] };
});

const matches = (asked) => {
  const name = text(asked.q);
  if (name && bare(name).length < 2) throw wrong('At least two letters of a name.');
  return history('matches', { game: text(asked.game), day: day(asked.day, ''), name, offset: Math.min(Math.max(Math.trunc(Number(asked.offset)) || 0, 0), 1e6) });
};
export const getRoomMatches = answer((req) => matches(req.query));
export const searchRoomMatches = answer((req) => matches(req.body ?? {}));

export const getRoomDays = answer((req) => {
  const to = day(req.query.to, daysAgo(0)), from = day(req.query.from, daysAgo(29));
  const longest = new Date(Date.parse(to) - 366 * 86_400_000).toISOString().slice(0, 10);
  return history('days', from < longest ? longest : from, to);
});

export const deleteRoom = answer(async (req) => {
  const { ended } = await askRooms('end', { id: req.params.id }).catch(() => { throw wrong('The rooms are being started. Try again in a moment.', 503); });
  if (!ended) throw wrong('This room is not there any more.', 404);
  logger.info(`ROOMS | room ${req.params.id} ended by the owner`);
  return { ended: 1 };
});

export const postRemoveName = answer(async (req) => {
  const name = text(req.body?.name);
  if (!name) throw wrong('Which name?');
  // The rooms first: a match that ends now is written without it.
  const { removed = 0 } = await askRooms('name', { name }).catch(() => ({}));
  return { removed: removed + await tables().removeName(name) };
});
