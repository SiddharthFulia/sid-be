import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import game from '../../services/rooms/shared/games/glass-hockey.js';
import { TPS } from '../../services/rooms/shared/protocol.js';
import { Track } from '../../services/rooms/shared/track.js';

const { W, L, PUCK, MALLET, POST, DROP, CHEER, HOLD, MOST } = game.look;
const picture = (s) => { const w = new Writer(); game.write(s, w); return w.bytes().slice(); };

/** A whole match of computer players. `each(s, step)` may replace the state. */
function play(levels, seed, { goals = 7, each } = {}) {
  let s = game.create({ options: { goals }, seats: levels.length, seed }), n = 0;
  const tracks = levels.map(() => new Track(game.input.neutral)), minds = levels.map((level, i) => ({ level, rand: seed * 31 + i }));
  while (!game.over(s)) {
    if (n % 8 === 0) levels.forEach((level, i) => tracks[i].push(n, game.bot(s, i, minds[i])));
    game.step(s, tracks.map((t) => t.take(n)));
    n++;
    s = each?.(s, n) || s;
    assert.ok(n < TPS * 1200, 'a match ends');
  }
  return { s, n, result: game.over(s) };
}
/** A table with nobody near the puck, which flies as told. */
function table(puck, seats = 2) {
  const s = game.create({ options: { goals: 7 }, seats, seed: 1 });
  s.wait = 0;
  Object.assign(s.puck, { x: 0, y: 0, vx: 0, vy: 0, w: 0 }, puck);
  return s;
}
const nobody = [null, null];

test('the same inputs give the same match, bit by bit, also when it is saved and read again on the way', () => {
  const rows = [[], []];
  play([2, 3], 5, { each: (s, n) => { if (n % 50 === 0) rows[0].push(JSON.stringify(s)); } });
  play([2, 3], 5, { each: (s, n) => { if (n % 50 === 0) rows[1].push(JSON.stringify(s)); if (n % 333 === 0) return JSON.parse(JSON.stringify(s)); } });
  assert.ok(rows[0].length > 100);
  assert.deepEqual(rows[0], rows[1]);
});

test('a picture says enough to go on with: a third of a second later all is where it should be, unless a hit made a tiny difference larger', () => {
  const calm = [], after = [], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  play([2, 2, 3, 3], 9, {
    each(s, n) {
      if (n % 97) return;
      const real = JSON.parse(JSON.stringify(s)), page = game.read(new Reader(picture(s)));
      assert.deepEqual([page.score, page.wait, page.goals, page.by, page.side, page.m.length], [s.score, s.wait, s.goals, s.by, s.side, 4]);
      for (let i = 0; i < 42; i++) { game.step(real, [null, null, null, null]); game.step(page, [null, null, null, null]); }
      const mallets = Math.max(...real.m.map((m, i) => far(m, page.m[i])));
      (real.hits === s.hits ? calm : after).push([far(real.puck, page.puck), mallets]);
    },
  });
  const share = (list, puck, mallet) => list.filter((d) => d[0] < puck && d[1] < mallet).length / list.length;
  assert.ok(calm.length > 100 && after.length > 50, `${calm.length} ${after.length}`);
  assert.ok(share(calm, 0.001, 0.001) > 0.98, `calm ${share(calm, 0.001, 0.001)}`);
  assert.ok(share(after, 0.06, 0.005) > 0.9, `after a hit ${share(after, 0.06, 0.005)}`);
});

test('nothing but two numbers or "go home" is accepted as an input', () => {
  const read = (...bytes) => game.input.read(new Reader(Uint8Array.from(bytes)));
  assert.deepEqual(read(1, 0, 255, 255), { x: 1, y: 65535, home: 0 });
  assert.deepEqual(read(0), { x: 0, y: 0, home: 1 });
  for (const bad of [[], [1], [1, 2], [1, 2, 3], [1, 2, 3, 4, 5]]) assert.equal(read(...bad), null);
  for (const input of [game.input.neutral, { x: 700, y: 9, home: 0 }]) {
    const w = new Writer();
    game.input.write(input, w);
    assert.deepEqual(game.input.read(new Reader(w.bytes())), input);
  }
});

test('a wish goes there and back between the page and the table', () => {
  for (const seat of [0, 1]) {
    const s = table({ x: 0.4, y: 0 }), e = seat ? 1 : -1;
    s.wait = 200;
    for (let i = 0; i < 90; i++) game.step(s, seat ? [null, game.wishFor(1, 0.2, 0.3)] : [game.wishFor(0, 0.2, -0.3), null]);
    assert.ok(Math.hypot(s.m[seat].x - 0.2, s.m[seat].y - 0.3 * e) < 0.001);
  }
});

test('a mallet has a highest speed and never leaves its half', () => {
  const s = table({ x: 0.45, y: 0 });
  s.wait = 250;
  let last = { ...s.m[0] }, fastest = 0;
  for (let i = 0; i < 240; i++) {
    game.step(s, [{ x: (i >> 5) % 2 ? 65535 : 0, y: (i >> 6) % 2 ? 65535 : 0, home: 0 }, null]);
    const m = s.m[0];
    fastest = Math.max(fastest, Math.hypot(m.x - last.x, m.y - last.y) * TPS);
    assert.ok(Math.abs(m.x) <= W - MALLET + 1e-9 && m.y <= -MALLET + 1e-9 && m.y >= MALLET - L - 1e-9);
    last = { ...m };
  }
  assert.ok(fastest > 3 && fastest < 4.6, String(fastest));
});

test('the puck leaves the table through a goal only, however fast and from wherever it comes', () => {
  let goals = 0;
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * 2 * Math.PI, s = table({ x: ((i * 37) % 80) / 100 - 0.4, y: ((i * 53) % 150) / 100 - 0.75, vx: Math.cos(a) * MOST, vy: Math.sin(a) * MOST, w: (i % 7) * 20 - 60 });
    s.m.forEach((m) => { m.on = i % 3 === 0; });
    for (let n = 0; n < 500 && !s.wait; n++) {
      game.step(s, nobody);
      const { x, y } = s.puck, ax = Math.abs(x), ay = Math.abs(y);
      assert.ok(ax <= W - PUCK + 1e-6, `out at the side ${x} ${y}`);
      if (!s.wait && ay > L - PUCK + 0.001) assert.ok(ax < game.goalOf(s) + POST, `through the end wall ${x} ${y}`);
      assert.ok(Math.hypot(s.puck.vx, s.puck.vy) < MOST + 0.1);
    }
    if (s.score[0] + s.score[1]) goals++;
  }
  assert.ok(goals > 100 && goals < 720);
});

test('the fastest puck does not pass through a mallet that comes to meet it', () => {
  for (let i = 0; i < 200; i++) {
    const s = table({ x: ((i % 21) - 10) * 0.009, y: 0.3, vy: -MOST, w: 0 }), m = s.m[0];
    s.m[1].on = false;
    Object.assign(m, { x: 0, y: -0.3 - i * 0.0007, vx: 0, vy: 4.4 });
    let front = true;
    for (let n = 0; n < 28; n++) {
      game.step(s, [game.wishFor(0, 0, 0), null]);
      if (s.puck.y < m.y && Math.abs(s.puck.x - m.x) < 0.03) front = false;
      assert.ok(Math.hypot(s.puck.x - m.x, s.puck.y - m.y) > PUCK + MALLET - 0.012);
    }
    if (Math.abs(((i % 21) - 10) * 0.009) < 0.05) assert.ok(front && s.puck.vy > 0, `way ${i}`);
  }
});

test('spin bends the way, and a wall and a mallet change it', () => {
  const ways = [-40, 0, 40].map((w) => { const s = table({ y: -0.5, vy: 1.5, w }); s.m.forEach((m) => { m.on = false; }); for (let i = 0; i < 60; i++) game.step(s, nobody); return s.puck.x; });
  assert.ok(ways[0] > 0.05 && Math.abs(ways[1]) < 1e-9 && ways[2] < -0.05, ways.join(' '));
  const s = table({ x: 0.3, y: 0, vx: 1.5, vy: 1.5 });
  while (s.puck.vx > 0) game.step(s, nobody);
  assert.ok(Math.abs(s.puck.w) > 2);
});

test('the puck flies a little slower towards a slow line, and equally fast between equal ones', () => {
  const way = (seen, vy) => {
    const s = table({ x: 0.3, y: -0.2 * Math.sign(vy), vy });
    s.m.forEach((m) => { m.x = m.tx = -0.4; });
    s.late = [...seen];
    for (let i = 0; i < 20; i++) game.step(s, seen.map((n) => ({ ...game.input.neutral, hit: 0, seen: n })));
    assert.deepEqual(s.late, seen);
    return Math.abs(s.puck.y - -0.2 * Math.sign(vy));
  };
  const full = way([6, 6], 3);
  assert.ok(Math.abs(full - way([24, 24], -3)) < 1e-9);
  assert.ok(way([6, 24], 3) < full * 0.85 && way([6, 24], 3) > full * 0.6);
  assert.ok(Math.abs(way([6, 24], -3) - full) < 1e-9, 'the other way it is as fast as ever');
  assert.ok(way([6, 24], 0.5) > way([6, 6], 0.5) * 0.93, 'a slow puck stays as it is');
});

test('a pinned puck stays whole, and after seven seconds the others get it', () => {
  for (const x of [0.46, -0.46, 0.3, 0.17]) {
    const s = table({ x, y: -0.6 });
    let n = 0;
    while (s.side === -1 || n < 5) {
      game.step(s, [game.wishFor(0, x * 2, -0.86), null]);
      assert.ok(Math.abs(s.puck.x) <= W - PUCK + 1e-6 && Number.isFinite(s.puck.x + s.puck.vx + s.m[0].x));
      if (s.wait) break;
      assert.ok(++n <= HOLD + 60, 'somebody else gets it');
    }
    assert.equal(s.score[0], 0);
  }
  const s = table({ x: 0.2, y: 0.3 });
  for (let i = 0; i < HOLD + 5; i++) game.step(s, nobody);
  assert.ok(s.puck.y < 0 && s.wait > 0);
});

test('a goal counts once, stops the play for a moment and gives the puck to the side that let it in', () => {
  const s = table({ y: -0.7, vy: -3 });
  s.m[0].on = false;
  while (!s.wait) game.step(s, nobody);
  assert.deepEqual([s.score, s.wait], [[0, 1], CHEER]);
  s.m[0].on = true;
  for (let i = 0; i < CHEER - DROP; i++) game.step(s, nobody);
  assert.ok(s.puck.y < 0 && s.puck.vy === 0 && s.wait === DROP);
  for (let i = 0; i < DROP + 20; i++) game.step(s, nobody);
  assert.deepEqual([s.score, s.wait], [[0, 1], 0]);
});

test('somebody who leaves takes the mallet along, and a side without anybody loses', () => {
  const s = table({}, 4);
  game.leave(s, 1);
  assert.equal(game.over(s), null);
  game.leave(s, 3);
  assert.deepEqual(game.over(s).places.map((p) => p.place), [1, 2, 1, 2]);
  assert.equal(game.over(s).note, 'The other side left');
});

test('two hundred matches of computer players end, and the better ones win', () => {
  let better = 0, seconds = 0;
  for (let i = 0; i < 200; i++) {
    const levels = [[1, 2], [3, 1], [2, 3], [1, 2, 1, 2]][i % 4], { s, n, result } = play(levels, 100 + i, { goals: 5 });
    const won = result.places.find((p) => p.place === 1).seat & 1;
    assert.equal(result.places.length, levels.length);
    assert.equal(s.score[won] > s.score[1 - won], true);
    if (levels[won] > levels[1 - won]) better++;
    seconds += n / TPS;
  }
  assert.ok(better > 150, `the better ones won ${better} of 200`);
  assert.ok(seconds / 200 > 60 && seconds / 200 < 300, `a match takes ${Math.round(seconds / 200)} s`);
});
