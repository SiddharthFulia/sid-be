// What an account may be called and what it may send. Everything that comes from
// outside passes here before it reaches the tables.

import { bare, cleanName } from '../rooms/shared/names.js';
import { FIGURES, rankOf } from '../games/boards.js';
import { GAMES, isSaveKey } from './keys.js';
import { PlayerError, invalid } from './errors.js';

// The two for everybody together keep the database from growing without an end. Accounts
// with only a little in them go on when it is reached: a few who fill it must not stop
// everybody else. The free disk is looked at in any case (services/diskRoom.js).
export const LIMITS = {
  accounts: Number(process.env.PLAYER_MOST_ACCOUNTS) || 50_000,
  allBytes: Number(process.env.PLAYER_MOST_BYTES) || 1024 ** 3,       // the saves of everybody together
  allResults: Number(process.env.PLAYER_MOST_RESULTS) || 5_000_000,
  saves: 400, saveBytes: 64 * 1024, ownBytes: 512 * 1024,             // of one account
  littleBytes: 32 * 1024, littleResults: 100,
  // On the day it is made an account gets less, but enough for somebody who has played everything as a guest.
  firstBytes: 300 * 1024, firstResults: 500,
  results: 3000, resultsAtOnce: 500, daySeconds: 86_400,
  sessions: 10, sessionDays: 180, unusedDays: 90,
};

const HANDLE = /^[a-z][a-z0-9._-]{2,19}$/;
// The owner's page has an address of that name, next to those of the players.
const TAKEN = new Set(['summary']);

/** The ID as it is kept, or null when nobody can have it. */
export const foldHandle = (id) => {
  const handle = typeof id === 'string' && id.length <= 40 ? id.trim().toLowerCase() : '';
  return HANDLE.test(handle) ? handle : null;
};
export function newHandle(id) {
  const handle = foldHandle(id);
  if (!handle) throw invalid('id', 'An ID has 3 to 20 letters, digits, dots, dashes or underscores, and begins with a letter.');
  if (TAKEN.has(handle)) throw taken();
  return handle;
}
export const taken = () => new PlayerError(409, 'TAKEN', 'This ID is taken. Please choose another one.', { field: 'id' });

/** { name, bare }: what others see, and what the owner's search looks for. */
export function newName(raw) {
  const { name, why } = cleanName(raw);
  if (why) throw invalid('name', why);
  return { name, bare: bare(name) };
}
export function newFigure(figure) {
  if (figure === '' || FIGURES.includes(figure)) return figure;
  throw invalid('figure', 'There is no figure of that name.');
}

// ── Saves ───────────────────────────────────────────────────────

const whole = (n, most) => Number.isSafeInteger(n) && n >= 0 && n <= most;

/** Only a wrong form refuses all of it. A key we don't keep, or a value that is too large, gets a `no` and the others are saved. */
export function checkChanges(changes) {
  if (!Array.isArray(changes) || !changes.length || changes.length > LIMITS.saves) throw invalid('changes', `Send 1 to ${LIMITS.saves} changes at once.`);
  const seen = new Set();
  return changes.map((change) => {
    const { key, value, rev } = change ?? {};
    if (typeof key !== 'string' || key.length > 200) throw invalid('key', 'A key is a text.');
    if (seen.has(key)) throw invalid('key', 'The same key was sent twice.', { key });
    seen.add(key);
    if (value !== null && typeof value !== 'string') throw invalid('value', 'A value is a text, or null to delete it.', { key });
    if (!whole(rev, Number.MAX_SAFE_INTEGER)) throw invalid('rev', 'The number of the last version is missing.', { key });
    return { key, value, rev, no: !isSaveKey(key) ? 'KEY' : value !== null && Buffer.byteLength(value) > LIMITS.saveBytes ? 'SIZE' : null };
  });
}

// ── Results ─────────────────────────────────────────────────────

const DAY_SECONDS = 86_400;
const MOST = { points: 1e12, time: DAY_SECONDS * 1000, moves: 100_000, strokes: 1000, stars: 1000, streak: 100_000 };
const WORD = /^[\w ./:+-]{0,20}$/;      // a difficulty or a level

export function checkResults(results) {
  if (!Array.isArray(results) || !results.length || results.length > LIMITS.resultsAtOnce) throw invalid('results', `Send 1 to ${LIMITS.resultsAtOnce} results at once.`);
  return results.map((result, index) => {
    const { game, difficulty = '', level = '', kind, value, seconds } = result ?? {};
    const no = (field, message) => invalid(field, message, { index });
    if (typeof game !== 'string') throw no('game', 'There is no game of that name.');
    for (const [field, word] of Object.entries({ difficulty, level })) if (typeof word !== 'string' || !WORD.test(word)) throw no(field, `This ${field} is not known.`);
    if (typeof kind !== 'string' || !Object.hasOwn(MOST, kind)) throw no('kind', 'This kind of result is not known.');
    if (!whole(value, MOST[kind])) throw no('value', 'That is not a result of this kind.');
    if (!whole(seconds, DAY_SECONDS)) throw no('seconds', 'The time of a round is between 0 seconds and a day.');
    return { game, difficulty, level, kind, value, seconds, no: GAMES.includes(game) ? null : 'GAME' };
  });
}

/** Of two that are equal the first one stays. */
export const isBetter = (kind, now, was) => rankOf(kind, now.value, now.seconds) < rankOf(kind, was.best, was.seconds);
