// Whole games at random, for the tests of the table games.
import assert from 'node:assert/strict';
import { random, randomInt } from '../../services/rooms/shared/math.js';

const copy = (v) => JSON.parse(JSON.stringify(v));

/** Things a page must never get through with: none of them may move, throw or change the state. */
export const RUBBISH = [undefined, null, NaN, Infinity, -1, 1.5, 1e9, true, '', 'x', '__proto__', 'constructor', [], {}, [[]], [null, null], ['0', '1'], [-1, 5], [1.5, 2],
  { from: 'e2', to: 'e4' }, JSON.parse('{"__proto__":{"won":1}}'), { length: 2, 0: 40, 1: 33 }, 'e2e4e2e4', Array(5000).fill(1), 'a'.repeat(5000)];

/**
 * `many` games with moves by chance. `movesOf(s)` gives the moves of the side whose turn it is.
 * In the middle of every game the state goes through JSON, as after a restart of the server:
 * both copies must go on alike.
 */
export function playMany(game, movesOf, { many = 500, most, check }) {
  const row = { rand: 20270101 }, ends = {};
  let longest = 0;
  for (let g = 0; g < many; g++) {
    const first = g % 2;
    let s = game.create({ options: {}, seed: g + 1, first }), other = null, n = 0;
    assert.equal(game.turn(s), first);
    assert.equal(game.over(s), null);
    const half = 1 + randomInt(row, 40);
    while (!game.over(s)) {
      const seat = game.turn(s), moves = movesOf(s);
      assert.ok(seat === 0 || seat === 1);
      assert.ok(moves.length, 'the side to move has a move');
      const m = moves[Math.floor(random(row) * moves.length)];
      const before = JSON.stringify(s);
      if (n % 7 === 0) {
        assert.equal(typeof game.move(s, 1 - seat, m), 'string', 'the other seat has to wait');
        assert.equal(typeof game.move(s, seat, RUBBISH[(n + g) % RUBBISH.length]), 'string');
        assert.equal(JSON.stringify(s), before, 'a refused move changes nothing');
      }
      assert.equal(game.move(s, seat, m), null);
      if (other) { assert.equal(game.move(other, seat, m), null); assert.deepEqual(other, s); }
      if (++n === half) { assert.deepEqual(copy(s), s, 'the state is plain JSON'); other = copy(s); [s, other] = [other, s]; }
      check?.(s, n);
      assert.ok(n <= most, `${game.id} ends`);
    }
    longest = Math.max(longest, n);
    const end = game.over(s);
    assert.equal(game.turn(s), -1);
    assert.equal(typeof game.move(s, 0, movesOf(s)[0] ?? 0), 'string', 'nothing goes on after the end');
    assert.deepEqual(end.places.map((p) => p.seat), [0, 1]);
    assert.ok(end.places.some((p) => p.place === 1));
    assert.ok(end.places.every((p) => (p.place === 1 || p.place === 2) && Number.isFinite(p.score)));
    assert.match(end.note, /^[A-Z0-9].{4,90}\.$/);
    ends[end.note.replace(/\d+/g, 'n')] = (ends[end.note.replace(/\d+/g, 'n')] ?? 0) + 1;
  }
  return { ends, longest };
}

/** Every level answers every position with a move the rules allow, in time. */
export function computersPlay(game, { games = 2, plies = 60 }) {
  let longest = 0;
  for (const level of [1, 2, 3]) for (let g = 0; g < games; g++) {
    const s = game.create({ options: {}, seed: g * 31 + level, first: g % 2 });
    for (let n = 0; n < plies && !game.over(s); n++) {
      const seat = game.turn(s), before = JSON.stringify(s), began = performance.now();
      const m = game.bot(s, seat, level);
      longest = Math.max(longest, performance.now() - began);
      assert.equal(JSON.stringify(s), before, 'thinking changes nothing');
      assert.ok(JSON.stringify(m).length < 60, 'a move is small');
      assert.equal(game.move(s, seat, JSON.parse(JSON.stringify(m))), null);
    }
  }
  return longest;
}
