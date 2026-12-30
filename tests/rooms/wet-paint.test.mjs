// What is special about Wet Paint. The rest is in live-rules.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import game from '../../services/rooms/shared/games/wet-paint.js';

const { BODY, CELL, FLIGHT, LEAST } = game.look;
const create = (seats, seed, seconds = 90) => game.create({ options: { seconds }, seats, seed });
const picture = (s) => { const w = new Writer(); game.write(s, w); return w.bytes().slice(); };
const quiet = { x: 0, y: 0, b: 0, hit: 0 };
const still = (s) => s.people.map(() => quiet);
const count = (s, v) => { let n = 0; for (let i = 0; i < s.w * s.h; i++) if (game.cellAt(s, i) === v) n++; return n; };

function match(levels, seed, each) {
  const s = create(levels.length, seed), minds = levels.map((level, i) => ({ level, rand: seed * 977 + i }));
  const inputs = levels.map(() => quiet);
  while (!game.over(s)) {
    if (s.n % 8 === 0) minds.forEach((m, i) => { const b = inputs[i].b; inputs[i] = game.bot(s, i, m); inputs[i].hit = inputs[i].b & ~b; });
    game.step(s, inputs);
    for (const i of inputs) i.hit = 0;
    each?.(s);
  }
  return s;
}

test('every floor is the same turned by half, and a roller gets everywhere', () => {
  let walls = 0;
  for (let seats = 2; seats <= 8; seats++) {
    for (let seed = 1; seed <= 60; seed++) {
      const s = create(seats, seed), all = s.w * s.h;
      walls += s.walls.length;
      for (let i = 0; i < all; i++) assert.equal(game.cellAt(s, i) === 3, game.cellAt(s, all - 1 - i) === 3);
      assert.equal(s.free, all - count(s, 3));
      // A roller with some room around it, from corner to corner of the cells.
      const free = (cx, cy) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([dx, dy]) => cx * CELL + dx * BODY >= 0 && cy * CELL + dy * BODY >= 0 && game.at(s, cx * CELL + dx * BODY, cy * CELL + dy * BODY) !== 3);
      const seen = new Set(), next = [[4, s.h >> 1]];
      while (next.length) {
        const [x, y] = next.pop(), k = y * 1000 + x;
        if (x < 1 || y < 1 || x >= s.w || y >= s.h || seen.has(k) || !free(x, y)) continue;
        seen.add(k);
        next.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      for (let y = 1; y < s.h; y++) for (let x = 1; x < s.w; x++) if (free(x, y)) assert.ok(seen.has(y * 1000 + x), `${seats} seats, seed ${seed}: ${x}, ${y}`);
    }
  }
  assert.ok(walls > 7 * 60 * 5);
});

test('the picture stays below a kilobyte, and the counts are the floor\'s', () => {
  for (const seats of [2, 5, 8]) {
    const s = match(Array(seats).fill(2), seats);
    assert.ok(picture(s).length < 1024, `${picture(s).length}`);
    assert.deepEqual(s.have, [count(s, 1), count(s, 2)]);
    assert.deepEqual(game.read(new Reader(picture(s))).cells, s.cells);
    assert.match(game.over(s).note, /^\d+ % to \d+ %$/);
  }
});

test('what a page guesses for its own roller is what the server paints', () => {
  const s = create(2, 4);
  s.people[0].tin = 1;
  let page = null;
  for (let n = 1; n <= 200; n++) {
    const mine = { x: 100, y: n % 90 < 45 ? 70 : -70, b: n > 150 ? 1 : 0, hit: n === 151 ? 1 : 0 };
    if (n === 141) page = game.read(new Reader(picture(s)));
    game.step(s, [mine, quiet]);
    if (page) game.step(page, [mine, null]);
  }
  assert.deepEqual(page.cells, s.cells);
  assert.deepEqual(page.have, s.have);
  assert.ok(Math.abs(page.people[0].x - s.people[0].x) < 0.01);
  assert.equal(s.people[0].fly, 0);
  assert.ok(s.people[0].painted > 100);
});

test('a thrown tin lands where it was aimed, and pushes the others once', () => {
  const s = create(2, 1), [a, b] = s.people;
  Object.assign(a, { x: 5, y: 1.5, a: 0, tin: 1 });
  for (let i = 0; i < s.cells.length; i++) s.cells[i] &= ~(((s.cells[i] >> 1) & ~s.cells[i] & 0x55) * 3);
  game.step(s, [{ ...quiet, b: 1, hit: 1 }, quiet]);
  assert.equal(a.tin, 0);
  Object.assign(b, { x: a.fx + 0.8, y: a.fy, safe: 0 });
  for (let n = 1; n < FLIGHT; n++) { assert.equal(b.pushed, 0); game.step(s, still(s)); }
  assert.equal(b.pushed, 1);
  assert.ok(b.vx > 5 && b.slip > 0);
  const x = b.x;
  for (let n = 0; n < 128; n++) game.step(s, still(s));
  assert.ok(b.x > x + 1);
  // Too little in the tin: nothing happens.
  a.tin = LEAST - 0.1;
  game.step(s, [{ ...quiet, b: 1, hit: 1 }, quiet]);
  assert.equal(a.fly, 0);
});

test('quick on the own colour, slow on the other', () => {
  const way = (v) => {
    const s = create(2, 1);
    for (let i = 0; i < s.w * s.h; i++) if (game.cellAt(s, i) !== 3) s.cells[i >> 2] = (s.cells[i >> 2] & ~(3 << ((i & 3) * 2))) | (v << ((i & 3) * 2));
    Object.assign(s.people[0], { x: 1, y: 1 });
    for (let n = 0; n < 128; n++) game.step(s, [{ ...quiet, x: 127 }, quiet]);
    return s.people[0].x;
  };
  assert.ok(way(1) > way(0) + 1 && way(0) > way(2) + 1);
});

test('free chairs take nobody\'s partner away, and whoever comes late helps the smaller team', () => {
  const s = create(6, 3);
  for (const seat of [1, 3, 5]) game.leave(s, seat);
  assert.deepEqual([0, 2, 4].map((i) => s.people[i].team), [0, 1, 0]);
  assert.equal(game.over(s), null);
  for (let n = 0; n < 500; n++) game.step(s, still(s));
  game.join(s, 1);
  assert.equal(s.people[1].team, 1);
  game.leave(s, 2); game.leave(s, 1);
  assert.equal(game.over(s).note, 'The other side left');
  assert.deepEqual(game.over(s).places.filter((p) => p.place === 1).map((p) => p.seat), [0, 4]);
});

test('the better team wins, and one against two has a chance', () => {
  let better = 0, small = 0;
  for (let seed = 1; seed <= 12; seed++) { const s = match([3, 1], seed); if (s.have[0] > s.have[1]) better++; }
  for (let seed = 1; seed <= 30; seed++) { const s = match([2, 2, 2], seed); if (s.have[1] > s.have[0]) small++; }
  assert.ok(better >= 11, `${better} of 12`);
  assert.ok(small >= 6 && small <= 24, `${small} of 30`);
});
