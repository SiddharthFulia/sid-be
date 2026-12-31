// What is special about Tin Tanks. The rest is in live-rules.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import game from '../../services/rooms/shared/games/tin-tanks.js';

const { TANK, SHELL, SHOT, SHOTS, HOPS, RELOAD, SAFE, READY, FULL, CLOSED, LONGEST } = game.look;
const create = (seats, seed, wins = 3) => game.create({ options: { wins }, seats, seed });
const copy = (s) => { const w = new Writer(); game.write(s, w); return game.read(new Reader(w.bytes().slice())); };
const quiet = { x: 0, y: 0, a: 0, b: 0, hit: 0 };
const press = (a) => ({ ...quiet, a, b: 1, hit: 1 });
const idle = (s) => s.tanks.map((t) => ({ ...quiet, a: t.a }));
const run = (s, n) => { for (let i = 0; i < n; i++) game.step(s, idle(s)); };
/** An empty yard with the tanks where they are wanted, a moment after the start. */
function yard(...places) {
  const s = create(places.length, 1);
  s.rows.fill(0);
  run(s, 5);
  places.forEach(([x, y, a = 0], i) => Object.assign(s.tanks[i], { x, y, a, h: a, wa: a, v: 0 }));
  return s;
}

test('every yard is the same turned by half, has no dead end, everything in it can be reached, and nobody begins in somebody\'s sight', () => {
  for (const seats of [2, 3, 4, 5, 6]) {
    const looks = new Set();
    for (let seed = 1; seed <= 300; seed++) {
      const s = create(seats, seed * 7), { rows, W, H } = s, far = game.yard.ways(s, 1, 1, [0, 0]);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          assert.equal((rows[y] >> x) & 1, (rows[H - 1 - y] >> (W - 1 - x)) & 1);
          assert.ok(((rows[y] >> x) & 1) || far[y * W + x] < 255, `${seats} seats, seed ${seed}: ${x}, ${y}`);
          const out = [[-1, 0], [2, 0], [0, -1], [0, 2]].filter(([a, b]) => far[(y + b) * W + x + a] < 255 && x + a >= 0 && x + a < W).length;
          if (x % 3 === 0 && y % 3 === 0) assert.ok(out > 1, `a dead end: ${seats} seats, seed ${seed}: ${x}, ${y}`);
        }
      }
      for (const a of s.tanks) for (const b of s.tanks) if (a !== b) assert.ok(!game.yard.sees(s, a.x, a.y, b.x, b.y, [0, 0]), `${seats} seats, seed ${seed}`);
      looks.add(rows.join());
    }
    assert.ok(looks.size > (seats === 2 ? 80 : 200), `${looks.size} yards for ${seats}`);
  }
});

// Whatever searches the yard has to look at its walls, so that is what is counted. A look costs
// some ten nanoseconds; the yard of the first round is made by the same code.
test('no step is long, not even the one that makes a new yard: all other rooms wait for it', () => {
  for (const seats of [2, 4, 6]) {
    let looks = 0, yards = 0, play = 0;
    const step = (s, inputs) => { looks = 0; game.step(s, inputs); return looks; };
    for (let seed = 1; seed <= 40; seed++) {
      const s = create(seats, seed * 7), minds = s.tanks.map((_, i) => ({ level: 3, rand: seed * 31 + i }));
      let { rows } = s;
      Object.defineProperty(s, 'rows', { get() { looks++; return rows; }, set(v) { rows = v; } });
      if (seed < 4) for (let k = 0; k < 1500 && !s.end; k++) play = Math.max(play, step(s, minds.map((m, i) => { const b = game.bot(s, i, m); return { ...b, hit: b.b }; })));
      for (let n = 0; n < 25; n++) { s.end = 1; yards = Math.max(yards, step(s, idle(s))); }
    }
    assert.ok(play < 200, `${play} looks at the walls in one step of play with ${seats}`);
    assert.ok(yards > 100 && yards < 18000, `${yards} looks at the walls for one yard with ${seats}`);
  }
});

test('a shell comes back twice, and also hits whoever fired it', () => {
  const s = yard([2, 5.5, 0], [7, 2]);
  s.tanks[0].lid = 0;
  game.step(s, [press(0), quiet]);
  const b = s.shells[0];
  let walls = 0, way = b.vx;
  for (let i = 0; i < 128 * 9 && b.on; i++) { game.step(s, idle(s)); if (Math.sign(b.vx) !== Math.sign(way)) { walls++; way = b.vx; } }
  assert.equal(walls, 1);
  assert.deepEqual([s.tanks[0].in, s.tanks[0].by], [0, 0]);

  const t = yard([2, 5.5, 0], [7, 2]);
  game.step(t, [press(0), quiet]);
  t.tanks[0].y = 9;                          // out of its way
  let hops = 0;
  for (let i = 0; i < 128 * 14 && t.shells[0].on; i++) { const v = t.shells[0].vx; game.step(t, idle(t)); if (t.shells[0].on && t.shells[0].vx !== v) hops++; }
  assert.equal(hops, HOPS);
  assert.equal(t.shells[0].on, 0);
});

test('three shells of one tank in the air, a moment between them, a press too early is kept', () => {
  const s = yard([2, 2, 0], [2, 9]);
  let on = 0;
  for (let i = 0; i < RELOAD * 6; i++) { game.step(s, [press(0), idle(s)[1]]); on = Math.max(on, s.shells.slice(0, SHOTS).filter((b) => b.on).length); assert.ok(s.tanks[0].shots <= 1 + Math.floor(i / RELOAD)); }
  assert.equal(on, SHOTS);
  const t = yard([2, 2, 0], [2, 9]);
  game.step(t, [press(0), quiet]);
  run(t, RELOAD - 12);
  game.step(t, [press(0), quiet]);
  run(t, 14);
  assert.equal(t.tanks[0].shots, 2);
});

test('the first hit takes the lid, a moment later the second one counts', () => {
  const s = yard([3, 5, 0], [6, 5]), a = s.tanks[0], b = s.tanks[1];
  game.step(s, [press(0), quiet]);
  while (s.shells[0].on) game.step(s, idle(s));
  assert.deepEqual([b.in, b.lid, a.hits], [1, 0, 0]);
  assert.ok(b.safe > SAFE - 3);
  game.step(s, [press(0), quiet]);
  while (s.shells[0].on) game.step(s, idle(s));
  assert.equal(b.in, 1);                     // still safe
  run(s, SAFE);
  game.step(s, [press(0), quiet]);
  while (s.shells[0].on) game.step(s, idle(s));
  assert.deepEqual([b.in, b.by, a.hits, s.won, a.wins], [0, 0, 1, 0, 1]);
});

test('what a page guesses: the own shell is where the server has it, and nobody is hit by a guess', () => {
  const s = create(3, 9);
  run(s, 200);
  const page = copy(s), shot = { ...press(s.tanks[0].a), x: 90 };
  for (let i = 0; i < 40; i++) { const mine = i ? { ...shot, hit: 0 } : shot; game.step(s, [mine, ...idle(s).slice(1)]); game.step(page, [mine, null, null]); }
  const [a, b] = [s.shells[0], page.shells[0]];
  assert.equal(page.shells.filter((x) => x.on).length, 1);
  assert.ok(a.on && b.on && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 0.01);
  const t = copy(yard([3, 5, 0], [5, 5]));
  t.tanks[1].lid = 0;
  game.step(t, [press(0), null]);
  for (let i = 0; i < 100; i++) game.step(t, [quiet, null]);
  assert.deepEqual([t.tanks[1].in, t.shells[0].on, t.end], [1, 0, 0]);
});

test('the fence moves in, pushes everybody and leaves nobody in a wall', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = create(4, seed);
    for (let n = 0; n < CLOSED + 200 && !s.end; n++) {
      s.tanks.forEach((t) => { t.lid = 1; });
      game.step(s, s.tanks.map((t, i) => ({ ...quiet, x: i % 2 ? 127 : -127, y: i > 1 ? 127 : -127 })));
      const f = game.fence(s);
      for (const t of s.tanks) {
        assert.ok(t.x >= f[0] + TANK - 1e-6 && t.x <= s.W - f[0] - TANK + 1e-6 && t.y >= f[1] + TANK - 1e-6 && t.y <= s.H - f[1] - TANK + 1e-6);
        assert.ok(!game.solid(s, t.x, t.y, f), `seed ${seed}, step ${n}`);
      }
    }
  }
});

test('a round ends by itself, and a match too', () => {
  const s = create(2, 3);
  let rounds = 0, was = 1, since = 0;
  while (!game.over(s)) {
    game.step(s, idle(s));
    since++;
    if (s.round !== was) { assert.ok(since <= READY + LONGEST + 400); was = s.round; since = 0; rounds++; }
  }
  assert.ok(rounds >= 10);
  assert.ok(game.over(s).places.every((p) => p.place === 1));
  assert.ok(FULL < CLOSED && CLOSED < LONGEST);
});

test('five rounds to win only among four at most, and it stays as it was when it began', () => {
  assert.deepEqual([2, 4, 5, 6].map((n) => create(n, 5, 5).goal), [5, 5, 3, 3]);
  const s = create(6, 5, 5);
  for (const seat of [2, 4]) game.leave(s, seat);
  assert.equal(s.goal, 5);
  run(s, 50);
  for (const seat of [2, 4]) game.join(s, seat);
  while (s.round < 2) game.step(s, idle(s));
  assert.deepEqual([s.many, s.goal], [6, 5]);
});

test('somebody comes while the others play: in from the next round on, and the yard fits them', () => {
  const s = create(6, 2);
  for (const seat of [1, 3, 4, 5]) game.leave(s, seat);
  assert.deepEqual([s.many, s.W, s.round], [2, 14, 1]);
  run(s, 50);
  game.join(s, 3);
  assert.equal(s.tanks[3].in, 0);
  while (s.round < 2) game.step(s, idle(s));
  assert.deepEqual([s.tanks[3].in, s.many, s.W], [1, 3, 17]);
});

test('nothing gets faster than it may, and nobody drives through a wall', () => {
  const s = create(6, 77), minds = s.tanks.map((_, i) => ({ level: 1 + (i % 3), rand: i })), inputs = idle(s);
  while (!game.over(s)) {
    if (s.k % 8 === 0) minds.forEach((m, i) => { const b = inputs[i].b; inputs[i] = game.bot(s, i, m); inputs[i].hit = inputs[i].b & ~b; });
    game.step(s, inputs);
    for (const i of inputs) i.hit = 0;
    const f = game.fence(s);
    for (const b of s.shells) if (b.on) { assert.ok(Math.abs(b.vx * b.vx + b.vy * b.vy - SHOT * SHOT) < 0.01); assert.ok(b.x > SHELL / 2 && b.x < s.W && b.y > SHELL / 2 && b.y < s.H); }
    for (const t of s.tanks) if (t.in) assert.ok(!game.solid(s, t.x, t.y, f));
  }
});
