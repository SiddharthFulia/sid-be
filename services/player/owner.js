// What the owner sees of the players in Settings. Never a hash, never what is inside
// a save, and of the sessions only how many there are.

import { db } from '../aiVideo/db.js';
import { bare } from '../rooms/shared/names.js';
import { LIMITS } from './rules.js';
import { byNumber, need, removeByOwner } from './store.js';
import { PlayerError, invalid } from './errors.js';

const DAY = 86_400_000, PAGE = 50, SHOWN_DAYS = 90;

// A page goes on after the last line of the one before, so the thousandth is as fast
// as the first. The id at the end puts those in order that are otherwise equal.
const SORTS = {
  new: { after: 'a.id < @id', order: 'a.id DESC', value: () => '' },
  seen: { after: '(a.seenAt, a.id) < (@value, @id)', order: 'a.seenAt DESC, a.id DESC', value: (a) => a.seenAt, first: '9999' },
  time: { after: '(a.seconds, a.id) < (@value, @id)', order: 'a.seconds DESC, a.id DESC', value: (a) => a.seconds, first: Number.MAX_SAFE_INTEGER },
};
const COLUMNS = 'a.id AS no, a.handle AS id, a.name, a.figure, a.createdAt, a.seenAt, a.games, a.results, a.bytes, a.seconds';
const FOUND = 'SELECT id FROM player_accounts WHERE handle >= @q AND handle < @qEnd UNION SELECT id FROM player_accounts WHERE bare >= @b AND bare < @bEnd';

export const SQL = {
  countHandles: 'SELECT COUNT(*) FROM player_accounts WHERE handle >= @q AND handle < @qEnd',
  countNames: 'SELECT COUNT(*) FROM player_accounts WHERE bare >= @b AND bare < @bEnd',
  countFound: `SELECT COUNT(*) FROM (${FOUND})`,
  totals: 'SELECT accounts, bytes FROM player_totals WHERE id = 1',
  seenSince: 'SELECT COUNT(*) FROM player_accounts WHERE seenAt >= ?',
  days: 'SELECT day, joined FROM player_days WHERE day >= ? ORDER BY day',
  sessions: 'SELECT COUNT(*) FROM player_sessions WHERE playerId = ?',
  results: 'SELECT game, difficulty, level, kind, best, seconds, plays, bestAt FROM player_results WHERE playerId = ? ORDER BY updatedAt DESC',
  saves: 'SELECT key, octet_length(value) AS bytes, updatedAt FROM player_saves WHERE playerId = ? ORDER BY key',
};
for (const [sort, { after, order }] of Object.entries(SORTS)) {
  const end = `ORDER BY ${order} LIMIT ${PAGE + 1}`;
  SQL[`all:${sort}`] = `SELECT ${COLUMNS} FROM player_accounts a WHERE ${after} ${end}`;
  SQL[`few:${sort}`] = `SELECT ${COLUMNS} FROM player_accounts a WHERE a.id IN (${FOUND}) AND ${after} ${end}`;
  // When a search fits thousands it is faster to go down the list and leave out the others. The plus signs keep it on that way.
  SQL[`many:${sort}`] = `SELECT ${COLUMNS} FROM player_accounts a WHERE ${after} AND (+a.handle >= @q AND +a.handle < @qEnd OR +a.bare >= @b AND +a.bare < @bEnd) ${end}`;
}
const MANY = 15_000;

const prepared = new Map();
const ask = (name) => {
  need();
  if (!prepared.has(name)) { const s = db.prepare(SQL[name]); prepared.set(name, /^count|^seenSince$|^sessions$/.test(name) ? s.pluck() : s); }
  return prepared.get(name);
};

const END = '\u{10FFFF}';
const isSort = (sort) => typeof sort === 'string' && Object.hasOwn(SORTS, sort);

/** A page of the list. `next` is what the page after it asks for, null at the end. */
export function listPlayers({ q, sort: order, after = '' } = {}) {
  const sort = order || 'new';
  if (!isSort(sort)) throw invalid('sort', 'There is no such order.');
  const by = SORTS[sort], found = /^([\d-]{0,20})_(\d{1,15})$/.exec(after);
  if (after && !found) throw invalid('after', 'There is no such page.');
  const text = typeof q === 'string' ? q.slice(0, 60).trim().toLowerCase() : '', name = bare(text);
  const from = { value: found ? (sort === 'time' ? Number(found[1]) : found[1]) : by.first, id: found ? Number(found[2]) : Number.MAX_SAFE_INTEGER };
  const words = { q: text, qEnd: text + END, b: name || text, bEnd: (name || text) + END };
  const many = text && ask('countHandles').get(words) + ask('countNames').get(words) > MANY;
  const rows = ask(`${text ? (many ? 'many' : 'few') : 'all'}:${sort}`).all({ ...words, ...from });
  const players = rows.slice(0, PAGE), last = players.at(-1);
  return {
    players,
    next: rows.length > PAGE ? `${by.value(last)}_${last.no}` : null,
    total: !text ? ask('totals').get().accounts : many ? null : ask('countFound').get(words),
  };
}

export function summary(now = Date.now()) {
  const dayOf = (back) => new Date(now - back * DAY).toISOString().slice(0, 10);
  const joined = new Map(ask('days').all(dayOf(SHOWN_DAYS - 1)).map((d) => [d.day, d.joined]));
  const days = Array.from({ length: SHOWN_DAYS }, (_, i) => dayOf(SHOWN_DAYS - 1 - i)).map((day) => ({ day, joined: joined.get(day) ?? 0 }));
  const { accounts, bytes } = ask('totals').get();
  return { accounts, new7: days.slice(-7).reduce((sum, d) => sum + d.joined, 0), seen7: ask('seenSince').get(dayOf(6)), saves: { bytes, ceiling: LIMITS.allBytes }, days };
}

// Asked for by number: Nginx writes every address it is asked for into its log, and no ID belongs there.
const numberOf = (no) => (/^[1-9]\d{0,14}$/.test(no) ? Number(no) : 0);
const nobody = () => new PlayerError(404, 'NOT_FOUND', 'This account is not there any more.');
export function onePlayer(no) {
  const a = byNumber(numberOf(no));
  if (!a) throw nobody();
  return {
    player: { no: a.id, id: a.handle, name: a.name, figure: a.figure, createdAt: a.createdAt, seenAt: a.seenAt, seconds: a.seconds, games: a.games, bytes: a.bytes, sessions: ask('sessions').get(a.id) },
    results: ask('results').all(a.id),
    saves: ask('saves').all(a.id),
  };
}
export function removePlayer(no) { if (!removeByOwner(numberOf(no))) throw nobody(); }
