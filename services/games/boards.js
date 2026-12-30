// Which games have a scoreboard, what counts there, and what is possible.
//
// The rounds are played in the browser and nobody watches them, so whoever wants
// to can still send an invented score. The limits below only keep out what the
// rules of a game can't give. For points they are about twice what the rules
// allow in that time, or three times what an estimate says: an honest player
// must never be refused. It is a game, and no page says that the scores are
// checked.
//
// Kinds, and what `value` is:
//   points  more is better
//   time    less is better, in milliseconds
//   moves, strokes  less is better, then less time
// The table also takes 'stars' and 'streak' (more is better), which no game sends
// yet: none of them keeps a result of that kind that could be compared.

import { BoardError } from './boardStore.js';

const CITY = ['ines', 'anton', 'marta', 'noor', 'teo'];
const TEMPLE = ['hedda', 'kwame', 'ayla', 'bruno', 'lin'];
export const FIGURES = [...CITY, ...TEMPLE];
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const DAY_SECONDS = 86_400;
const any = { figures: FIGURES, difficulties: DIFFICULTIES, levels: [''], least: 0 };
// One value for all, one for each difficulty, or a table by level.
const at = (v, { difficulty, level }) => {
  const one = v !== null && typeof v === 'object' && !Array.isArray(v) ? v[level] : v;
  return Array.isArray(one) ? one[DIFFICULTIES.indexOf(difficulty)] : one;
};

// At most perSecond · t + grows · t² + burst after t seconds. `burst` is a big
// bonus right at the end; `grows` is for a game whose levels pay ever more.
const points = (perSecond, burst, least, { grows = 0, ...more } = {}) => ({
  ...any, kind: 'points', least, ...more,
  fits: (value, seconds, list) => value > 0 && value <= at(perSecond, list) * seconds + grows * seconds * seconds + burst,
});
// A game with an end: no more points than there are to get.
const upTo = (most, least, more) => ({ ...any, kind: 'points', least, ...more, fits: (value, _seconds, list) => value > 0 && value <= at(most, list) });
// Nobody is faster than that. In seconds.
const time = (fastest, more) => ({ ...any, kind: 'time', ...more, fits: (value, _seconds, list) => value >= at(fastest, list) * 1000 });
// It can't be done in fewer.
const fewest = (kind, least, more) => ({ ...any, kind, ...more, fits: (value, _seconds, list) => value >= at(least, list) });

// The shortest way through each level of Sokoban, found by a full search. 18 and
// 20 are too large for that: there it is the least number of pushes.
const SOKOBAN = [6, 13, 18, 23, 40, 17, 16, 32, 44, 21, 26, 54, 19, 55, 28, 23, 14, 18, 28, 10];
// The same for the 60 levels of Rush Hour on Easy, Medium and Hard, as the page has
// them: the least first, so it is enough to say how many levels take 6, 7, 8 moves…
const RUSH_HOUR = [[6, [9, 9, 9, 9, 8, 8, 8]], [13, [7, 7, 7, 7, 7, 6, 5, 6, 6, 2]], [23, [6, 5, 5, 5, 5, 5, 4, 5, 5, 4, 1, 2, 4, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]]]
  .map(([from, many]) => many.flatMap((n, i) => Array(n).fill(from + i)));
const numbered = (n) => Array.from({ length: n }, (_, i) => String(i + 1));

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

  // Waves. The next one can be called as soon as the road is empty.
  'tower-defense': points(1, 10, 5),
  // Rounds of 90, 60 and 45 seconds.
  whack: upTo([300_000, 250_000, 250_000], 40),
  // Round n pays 10 n and shows n notes before that.
  simon: points(60, 500, 1),
  // Every note of the song hit exactly on the beat.
  'rhythm-tap': upTo({ 1: [15_300, 11_400, 8_700], 2: [11_700, 15_000, 12_000], 3: [18_000, 12_000, 9_000] }, 5, { levels: ['1', '2', '3'] }),
  'rope-cutter': upTo(60_000, 1),
  // Jars, stones that were left and whatever fell over: about 60,000 for all ten towers.
  'angry-slings': upTo(200_000, 3),

  golf: fewest('strokes', 9),
  sokoban: fewest('moves', Object.fromEntries(SOKOBAN.map((n, i) => [i + 1, n])), { difficulties: [''], levels: numbered(20) }),
  'rush-hour': fewest('moves', Object.fromEntries(numbered(60).map((level, i) => [level, RUSH_HOUR.map((of) => of[i])])), { levels: numbered(60) }),
  // Every board is new, so what counts is how many more than its fewest.
  'lights-out': fewest('moves', 0),

  minesweeper: time([1, 5, 20]),
  sudoku: time([20, 25], { difficulties: ['Easy', 'Medium'] }), // Hard shows no clock
  slitherlink: time([2, 3, 4]),
  nurikabe: time([2, 3, 4]),
  masyu: time([2, 3, 4]),
  hitori: time([2, 4, 5]),
  nonogram: time([2, 3, 4]),
  kakuro: time([5, 8, 12]),
  'bridges-hashi': time([3, 5, 7]),
  // Nobody sees a light and presses in less than a tenth of a second.
  reaction: time(0.1, { levels: ['single', 'sequence', 'stroop'] }),
  'mini-rts': time(20),
};

/** What the lists are sorted by, the lowest first. */
export function rankOf(kind, value, seconds) {
  if (kind === 'time') return value;
  if (kind === 'points' || kind === 'streak') return -value;
  return (kind === 'stars' ? -value : value) * 100_000 + seconds;
}

/** The list a visitor asks for, or a sentence why there is none. */
export function listOf({ game, difficulty = '', level = '' } = {}) {
  if (typeof game !== 'string' || !Object.hasOwn(BOARDS, game)) throw new BoardError(400, 'GAME', 'There is no scoreboard for this game.');
  const { kind, difficulties, levels } = BOARDS[game];
  if (!difficulties.includes(difficulty)) throw new BoardError(400, 'DIFFICULTY', 'There is no scoreboard for this difficulty.');
  if (!levels.includes(level)) throw new BoardError(400, 'LEVEL', 'There is no scoreboard for this level.');
  return { game, difficulty, level, kind };
}

const NOT_POSSIBLE = {
  points: 'This game does not give that many points in that time, so the score is not on the board.',
  time: 'Nobody can be that fast in this game, so the time is not on the board.',
  moves: 'It can\'t be done in that few moves, so the result is not on the board.',
  strokes: 'It can\'t be done in that few strokes, so the result is not on the board.',
};
// Points can be many; a time ends after a day, and nobody makes more moves than that.
const MOST = { points: 1e12, time: DAY_SECONDS * 1000, moves: 100_000, strokes: 1000 };
const whole = (n, most) => Number.isSafeInteger(n) && n >= 0 && n <= most;

/** A score as it was sent: what may go on the board, or a sentence why it may not. */
export function checkEntry(body) {
  const { figure, value, seconds } = body ?? {};
  const list = listOf(body ?? {});
  const board = BOARDS[list.game];
  if (!board.figures.includes(figure)) throw new BoardError(400, 'FIGURE', 'Nobody of that name plays this game.');
  if (!whole(value, MOST[board.kind]) || !whole(seconds, DAY_SECONDS) || (value === 0 && board.kind === 'points')) throw new BoardError(400, 'SCORE', 'That is not a score of this game.');
  if (seconds < at(board.least, list)) throw new BoardError(400, 'TOO_SHORT', 'That round was too short to go on the board.');
  if (!board.fits(value, seconds, list)) throw new BoardError(400, 'TOO_GOOD', NOT_POSSIBLE[board.kind]);
  return { list, entry: { figure, value, seconds, rank: rankOf(list.kind, value, seconds) } };
}
