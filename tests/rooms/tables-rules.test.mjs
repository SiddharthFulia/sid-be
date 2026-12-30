// The rules of Connect Four, Reversi, Checkers and Nine Men's Morris in the rooms.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import connectFour from '../../services/rooms/shared/games/connect-four.js';
import reversi from '../../services/rooms/shared/games/reversi.js';
import checkers, { movesOf } from '../../services/rooms/shared/games/checkers.js';
import morris, { movesOf as morrisMoves } from '../../services/rooms/shared/games/nine-mens-morris.js';
import { legalCols } from '../../services/rooms/shared/engines/connect-four.js';
import { legalMoves } from '../../services/rooms/shared/engines/reversi.js';
import { RUBBISH, computersPlay, playMany } from './tables-play.mjs';

const start = (game, first = 0) => game.create({ options: {}, seed: 1, first });
const all = (game, s, moves) => { for (const m of moves) assert.equal(game.move(s, game.turn(s), m), null); return s; };

test('Connect Four: four in every direction, a full column, a full board', (t) => {
  const up = all(connectFour, start(connectFour), [3, 4, 3, 4, 3, 4, 3]);
  assert.deepEqual(connectFour.over(up), { places: [{ seat: 0, place: 1, score: 1 }, { seat: 1, place: 2, score: 0 }], note: 'Four on top of each other.' });
  assert.deepEqual(up.line.map((i) => i % 7), [3, 3, 3, 3]);
  const wide = all(connectFour, start(connectFour, 1), [0, 0, 1, 1, 2, 2, 3]);
  assert.equal(connectFour.over(wide).places[1].place, 1, 'seat 1 began and won');
  assert.equal(connectFour.over(wide).note, 'Four side by side.');
  const across = all(connectFour, start(connectFour), [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]);
  assert.equal(connectFour.over(across).note, 'Four on a diagonal.');

  const full = all(connectFour, start(connectFour), [0, 0, 0, 0, 0, 0]);
  assert.equal(connectFour.move(full, 0, 0), 'That column is full.');
  const drawn = all(connectFour, start(connectFour), [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6]);
  assert.deepEqual(connectFour.over(drawn).places.map((p) => [p.place, p.score]), [[1, 0.5], [1, 0.5]]);

  const { ends, longest } = playMany(connectFour, (s) => legalCols(s.board), { most: 42 });
  t.diagnostic(`500 games, the longest ${longest} moves: ${JSON.stringify(ends)}`);
});

test('Reversi: the first moves, who has no move is passed over, the count at the end', (t) => {
  const s = start(reversi, 1);
  assert.deepEqual(legalMoves(s.board, s.side).map((m) => m.i), [19, 26, 37, 44]); // d3, c4, f5, e6
  assert.equal(reversi.move(s, 1, 27), 'A stone there turns nothing over.');
  assert.equal(reversi.move(s, 1, 19), null);
  assert.deepEqual(s.last, { side: 1, i: 19, flips: [27] });
  assert.deepEqual([s.laid, reversi.turn(s)], [[1, 0], 0]);

  // The lowest row is slate's but for its end. When slate takes the corner a1, pearl has no move.
  const near = { ...start(reversi), board: Array(64).fill(0) };
  near.board[1] = 2; near.board[2] = 1; near.board[62] = 2; near.board.fill(1, 56, 62);
  assert.equal(reversi.move(near, 0, 0), null);
  assert.deepEqual([near.passed, near.side, reversi.turn(near)], [2, 1, 0], 'pearl is passed over');
  assert.equal(reversi.move(near, 0, 63), null);
  assert.equal(near.over, true);
  assert.deepEqual(reversi.over(near), { places: [{ seat: 0, place: 1, score: 11 }, { seat: 1, place: 2, score: 0 }], note: 'Nobody could move any more.' });

  let passes = 0;
  const { ends, longest } = playMany(reversi, (x) => legalMoves(x.board, x.side).map((m) => m.i), { most: 60, check: (x) => { if (x.passed) passes++; } });
  assert.ok(passes > 100, 'passing happens');
  t.diagnostic(`500 games, the longest ${longest} moves, ${passes} times passed over: ${JSON.stringify(ends)}`);
});

const put = (pieces, side = 1) => { const s = { ...start(checkers), board: Array(64).fill(0), side }; for (const [i, v] of Object.entries(pieces)) s.board[i] = v; return s; };

test('Checkers: the duty to jump, chains, crowning, no move left, forty quiet moves', (t) => {
  const s = start(checkers);
  assert.equal(movesOf(s).length, 7);
  assert.equal(checkers.move(s, 0, [42, 28]), 'That piece can\'t go there.');
  // A plain piece on c3 (42) with a dark one before it: it has to jump, and to go on.
  const chain = put({ 42: 1, 33: 3, 17: 3, 3: 3, 60: 1 });
  assert.deepEqual(movesOf(chain).map((m) => [m.from, ...m.path]), [[42, 24, 10]]);
  assert.equal(checkers.move(chain, 0, [60, 51]), 'Who can jump has to jump, all the way.');
  assert.equal(checkers.move(chain, 0, [42, 24]), 'Who can jump has to jump, all the way.');
  assert.equal(checkers.move(chain, 0, [42, 24, 10]), null);
  assert.deepEqual(chain.last, { side: 1, from: 42, path: [24, 10], taken: [33, 17], crowned: false, king: false });
  assert.equal(checkers.move(chain, 1, [3, 17]), null, 'and is taken itself');
  assert.equal(chain.board[10], 0);

  // Crowned by a jump, the move ends although the king could go on.
  const crown = put({ 17: 1, 10: 3, 12: 3, 62: 1, 40: 3 });
  assert.equal(checkers.move(crown, 0, [17, 3]), null);
  assert.deepEqual([crown.board[3], crown.last.crowned], [2, true]);

  // A king that jumps in a circle comes back to where it stood.
  const circle = put({ 28: 2, 19: 3, 5: 0, 17: 0, 10: 0 });
  circle.board = Array(64).fill(0); for (const [i, v] of [[42, 2], [33, 3], [17, 3], [19, 3], [35, 3], [7, 3]]) circle.board[i] = v;
  const round = movesOf(circle).find((m) => m.path.at(-1) === 42);
  assert.deepEqual(round.path.length, 4);
  assert.equal(checkers.move(circle, 0, [42, ...round.path]), null);
  assert.deepEqual([circle.board[42], circle.last.taken.length], [2, 4]);

  const stuck = put({ 56: 1, 49: 3, 42: 3, 60: 1, 40: 0 }, 1);
  assert.equal(checkers.move(stuck, 0, [60, 51]), null);
  assert.equal(checkers.over(stuck), null);
  const last = put({ 40: 1, 33: 3 });
  assert.equal(checkers.move(last, 0, [40, 26]), null);
  assert.deepEqual(checkers.over(last), { places: [{ seat: 0, place: 1, score: 1 }, { seat: 1, place: 2, score: 0 }], note: 'All pieces of the other side are taken.' });

  const kings = put({ 1: 4, 62: 2 });
  for (let n = 0; n < 80; n++) { assert.equal(checkers.over(kings), null); const seat = checkers.turn(kings); assert.equal(checkers.move(kings, seat, seat ? (n % 4 === 1 ? [1, 10] : [10, 1]) : (n % 4 === 0 ? [62, 53] : [53, 62])), null); }
  assert.deepEqual(checkers.over(kings).places.map((p) => p.place), [1, 1]);

  const { ends, longest } = playMany(checkers, (x) => movesOf(x).map((m) => [m.from, ...m.path]), { most: 1500 });
  t.diagnostic(`500 games, the longest ${longest} moves: ${JSON.stringify(ends)}`);
});

test('Nine Men\'s Morris: a mill takes a stone, stones in a mill are safe, three may go anywhere, nobody shut in', (t) => {
  const s = all(morris, start(morris), [[0], [9], [1], [10], [2]]);
  assert.deepEqual(s.does, { type: 'place', node: 2, from: null, side: 1, mill: [0] });
  assert.equal(morris.turn(s), 0, 'who closed a mill is on turn once more');
  assert.equal(morris.move(s, 0, [3]), 'That stone is safe in a mill.');
  assert.equal(morris.move(s, 1, [3]), 'It is not your turn.');
  assert.equal(morris.move(s, 0, [9]), null);
  assert.deepEqual([s.board[9], s.does.type, s.last.type, morris.turn(s)], [0, 'remove', 'place', 1]);
  assert.equal(morris.move(s, 1, [0]), 'A stone can\'t go there.');
  assert.equal(morris.move(s, 1, [10, 9]), 'A stone can\'t go there.', 'nobody moves before all stones are laid');

  const late = (stones, side = 1) => {
    const x = { ...start(morris), board: Array(24).fill(0), turn: side, phase: 'moving', placed: { human: 9, ai: 9 } };
    for (const [i, v] of Object.entries(stones)) x.board[i] = v;
    x.onBoard = { human: x.board.filter((v) => v === 1).length, ai: x.board.filter((v) => v === 2).length };
    return x;
  };
  // Slate two in a mill, one outside: only that one can be taken; when all are in mills, any.
  const safe = late({ 0: 1, 1: 1, 3: 1, 20: 1, 8: 2, 9: 2, 10: 2, 13: 2 });
  assert.equal(morris.move(safe, 0, [3, 2]), null);
  assert.deepEqual(morrisMoves(safe), [[13]]);
  const all3 = late({ 0: 1, 1: 1, 3: 1, 20: 1, 8: 2, 9: 2, 10: 2 });
  assert.equal(morris.move(all3, 0, [3, 2]), null);
  assert.deepEqual(morrisMoves(all3), [[8], [9], [10]]);
  assert.equal(morris.move(all3, 0, [9]), null);
  assert.deepEqual(morris.over(all3), { places: [{ seat: 0, place: 1, score: 4 }, { seat: 1, place: 2, score: 2 }], note: 'The other side has two stones left.' });

  const three = late({ 0: 1, 4: 1, 9: 1, 8: 2, 16: 2, 22: 2, 20: 2 });
  assert.equal(morris.move(three, 0, [0, 23]), null, 'with three stones to any free point');
  assert.equal(morris.move(three, 1, [8, 23]), 'A stone can\'t go there.');

  const shut = late({ 0: 2, 2: 2, 4: 2, 6: 2, 1: 1, 3: 1, 5: 1, 8: 1, 15: 1 });
  assert.equal(morris.move(shut, 0, [15, 7]), null);
  assert.equal(morris.over(shut).note, 'The other side can\'t move any more.');
  assert.equal(morris.over(shut).places[0].place, 1);

  const { ends, longest } = playMany(morris, morrisMoves, { most: 2000 });
  t.diagnostic(`500 games, the longest ${longest} moves: ${JSON.stringify(ends)}`);
});

test('nothing but a move of the game gets through', () => {
  for (const game of [connectFour, reversi, checkers, morris]) {
    const s = start(game), before = JSON.stringify(s);
    for (const m of RUBBISH) for (const seat of [0, 1, -1, 5, '0', null]) assert.equal(typeof game.move(s, seat, m), 'string', `${game.id} ${JSON.stringify(m)?.slice(0, 40)}`);
    assert.equal(JSON.stringify(s), before);
    assert.equal({}.won, undefined);
    assert.deepEqual(game.flag(s, 1).places.map((p) => p.place), [1, 2], 'whose time is up has lost');
  }
});

test('the computer players answer in time with a move that counts', (t) => {
  for (const game of [connectFour, reversi, checkers, morris]) {
    const longest = computersPlay(game, { games: 1, plies: 40 });
    assert.ok(longest < 700, `${game.id}: ${longest} ms`); // 400 on a computer that does nothing else
    t.diagnostic(`${game.id}: the longest thought took ${Math.round(longest)} ms`);
  }
});
