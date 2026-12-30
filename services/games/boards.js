// Which games have a scoreboard, what counts there, and what is possible.
//
// The rounds are played in the browser and nobody watches them, so whoever wants
// to can still send an invented score. The limits below only keep out what the
// rules of a game can't give in that time. They are about twice what the rules
// allow, or three times what an estimate says: an honest player must never be
// refused. It is a game, and no page says that the scores are checked.

import { BoardError } from './boardStore.js';

const CITY = ['ines', 'anton', 'marta', 'noor', 'teo'];
const TEMPLE = ['hedda', 'kwame', 'ayla', 'bruno', 'lin'];
export const FIGURES = [...CITY, ...TEMPLE];
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const DAY_SECONDS = 86_400;
const at = (v, difficulty) => (Array.isArray(v) ? v[DIFFICULTIES.indexOf(difficulty)] : v);

// Points: at most perSecond · t + grows · t² + burst after t seconds. `burst` is
// a big bonus right at the end; `grows` is for a game whose levels pay ever more.
// One value, or one for each difficulty.
const points = (perSecond, burst, least, { grows = 0, figures = FIGURES } = {}) => ({
  kind: 'points', figures, least,
  fits: (value, seconds, difficulty) => value <= at(perSecond, difficulty) * seconds + grows * seconds * seconds + burst,
});

export const BOARDS = {
  // Metres. The rules end at 650 a second, at 1,250 with everything earned.
  'subway-runner': points(1300, 1000, 3, { figures: CITY }),
  'temple-runner': points(2500, 1000, 3, { figures: TEMPLE }),
  // A pair of lanterns every 0.9 s at the fastest.
  flappy: points(3, 5, 2),
  'doodle-jump': points(250, 100, 2),
  // Floors.
  'icy-tower': points([15, 12, 9], 10, 1),
  // Every ten rows a level more, and a level multiplies what a row pays.
  tetris: points([1000, 1000, 5000], 10_000, 1, { grows: 65 }),
  twenty48: points(1000, 5000, 1),
  galaga: points(1000, 12_000, 5),
  'space-invaders': points(250, 1000, 2),
  asteroids: points(1100, 3000, 2),
  centipede: points(2000, 3000, 5),
  tempest: points(1700, 5000, [20, 12, 8]),
  defender: points(2000, 10_000, 3),
  'missile-command': points([1000, 1300, 2000], 2500, 7),
  breakout: points(1000, 6000, 3),
  pinball: points(1500, 15_000, [5, 3, 2]),
  pacman: points(1200, 5000, 5),
  frogger: points(1500, 5000, 2),
  'bullet-hell': points([2000, 1500, 1200], 8000, 2),
};

const MORE = new Set(['points', 'stars', 'streak']);

/** What the lists are sorted by, the lowest first. As few moves in less time stand higher. */
export function rankOf(kind, value, seconds) {
  if (kind === 'points' || kind === 'streak' || kind === 'time') return MORE.has(kind) ? -value : value;
  return (MORE.has(kind) ? -value : value) * 100_000 + seconds;
}

/** The list a visitor asks for, or a sentence why there is none. */
export function listOf({ game, difficulty, level = '' } = {}) {
  if (typeof game !== 'string' || !Object.hasOwn(BOARDS, game)) throw new BoardError(400, 'GAME', 'There is no scoreboard for this game.');
  if (!DIFFICULTIES.includes(difficulty)) throw new BoardError(400, 'DIFFICULTY', 'There is no scoreboard for this difficulty.');
  if (level !== '') throw new BoardError(400, 'LEVEL', 'There is no scoreboard for this level.');
  return { game, difficulty, level, kind: BOARDS[game].kind };
}

const whole = (n) => Number.isSafeInteger(n) && n >= 0;

/** A score as it was sent: what may go on the board, or a sentence why it may not. */
export function checkEntry(body) {
  const { figure, value, seconds } = body ?? {};
  const list = listOf(body ?? {});
  const board = BOARDS[list.game];
  if (!board.figures.includes(figure)) throw new BoardError(400, 'FIGURE', 'Nobody of that name plays this game.');
  if (!whole(value) || !whole(seconds) || seconds > DAY_SECONDS || (value === 0 && board.kind === 'points')) throw new BoardError(400, 'SCORE', 'That is not a score of this game.');
  if (seconds < at(board.least, list.difficulty)) throw new BoardError(400, 'TOO_SHORT', 'That round was too short to go on the board.');
  if (!board.fits(value, seconds, list.difficulty)) throw new BoardError(400, 'TOO_GOOD', 'This game does not give that many points in that time, so the score is not on the board.');
  return { list, entry: { figure, value, seconds, rank: rankOf(list.kind, value, seconds) } };
}
