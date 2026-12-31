import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import game, { BACK, DOWN, DROP, LEFT, RIGHT, TURN } from '../../services/rooms/shared/games/row-rush.js';
import { Track } from '../../services/rooms/shared/track.js';

const { W, TOP, ROWS, RUBBLE, GROUND, NONE, WARN } = game.look, still = { b: 0, hit: 0, col: 0, seen: 0 };
const picture = (s) => { const w = new Writer(); game.write(s, w); return w.bytes().slice(); };
const start = (seats = 2, seed = 7) => game.create({ options: {}, seats, seed });
/** Steps with what the first player presses, the others do nothing. */
const run = (s, steps, input = still) => { for (let i = 0; i < steps; i++) game.step(s, s.wells.map((_, seat) => (seat ? still : { ...still, ...input, hit: i ? 0 : input.hit ?? input.b ?? 0 }))); return s; };
const falling = (s, kind) => { const w = s.wells[0]; while (w.kind === NONE) run(s, 1); if (kind !== undefined) { w.kind = kind; [w.x, w.y] = game.START[kind]; w.turn = 0; } return w; };
const fill = (w, y, holes) => { for (let x = 0; x < W; x++) w.cells[y * W + x] = holes.includes(x) ? 0 : 1; };

function match(levels, seed, each) {
  const s = game.create({ options: {}, seats: levels.length, seed }), tracks = levels.map(() => new Track(game.input.neutral)), minds = levels.map((level, i) => ({ level, rand: seed * 97 + i }));
  let n = 0;
  while (!game.over(s)) {
    n++;
    if (n % 8 === 0) minds.forEach((mind, i) => tracks[i].push(n, { ...game.bot(s, i, mind), seen: 0 }));
    game.step(s, tracks.map((t) => t.take(n)));
    each?.(s, n, tracks);
    assert.ok(n < 128 * 260, 'it ends');
  }
  return { s, seconds: n / 128, result: game.over(s) };
}

test('the pieces are the same for all, and each of the nine comes once before one comes again', () => {
  const seen = [[], []];
  match([3, 3], 5, (s) => s.wells.forEach((w, i) => { if (w.kind !== NONE) seen[i][w.n] = w.kind; }));
  const [a, b] = seen.map((list) => list.slice(1)), both = Math.min(a.length, b.length);
  assert.ok(both > 50);
  assert.deepEqual(a.slice(0, both), b.slice(0, both));
  for (let bag = 0; (bag + 1) * 9 <= b.length; bag++) assert.deepEqual(b.slice(bag * 9, bag * 9 + 9).sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.notDeepEqual(b.slice(0, 9), b.slice(9, 18));
});

test('a held key moves once, waits, then goes on; of two keys the later one counts', () => {
  const s = start(), w = falling(s, 3), x = w.x;
  run(s, 1, { b: RIGHT });
  assert.equal(w.x, x + 1);
  run(s, 20, { b: RIGHT, hit: 0 });
  assert.equal(w.x, x + 1);
  run(s, 30, { b: RIGHT, hit: 0 });
  assert.equal(w.x, W - 2);
  run(s, 1, { b: RIGHT | LEFT, hit: LEFT });
  run(s, 60, { b: RIGHT | LEFT, hit: 0 });
  assert.equal(w.x, 0);
});

test('a finger pulls the middle of the piece under it, a flick lets it fall to the ground', () => {
  const s = start(), w = falling(s, 0);
  run(s, 20, { col: 9 });
  assert.equal(w.x, W - 3);
  run(s, 20, { col: 1 });
  assert.equal(w.x, 0);
  run(s, 1, { b: DROP });
  assert.deepEqual(w.cells.slice(-W), [1, 1, 1, 0, 0, 0, 0, 0, 0]);
});

test('what is pressed between two pieces is not lost', () => {
  const s = start(), w = falling(s, 3);
  run(s, 1, { b: DROP });
  assert.equal(w.kind, NONE);
  w.next[0] = 6;
  run(s, 1, { b: TURN | LEFT });
  while (w.kind === NONE) run(s, 1);
  assert.equal(w.turn, 1);
  assert.equal(w.x, game.START[6][0] - 1);
});

test('nobody can hold a piece in the air by turning and moving it', () => {
  for (const kind of [0, 2, 5, 6]) {
    const s = start(), w = falling(s, kind), { n } = w;
    let steps = 0;
    while (w.n === n && steps < 128 * 40) { steps += 4; run(s, 2, { b: [TURN, LEFT, BACK, RIGHT][(steps / 4) % 4] }); run(s, 2); }
    assert.ok(steps < 128 * 24, `${kind}: ${steps / 128} s`);                  // 18 rows of 0.8 s, and what a piece may lie
  }
});

test('one row gives nothing, more give rubble, and it goes around', () => {
  const s = start(3), w = falling(s, 2);
  const make = (rows) => { w.cells.fill(0); for (let k = 1; k <= rows; k++) fill(w, ROWS - k, [0]); falling(s, 2); run(s, 1, { b: TURN }); run(s, 12, { col: 1 }); run(s, 1, { b: DROP }); w.streak = 0; };
  make(1);
  assert.deepEqual([w.rows, w.sent, w.aim], [1, 0, 1]);
  make(2);
  assert.deepEqual([w.rows, w.sent, w.aim, s.wells[1].due[0][0]], [3, 1, 2, 1]);
  make(4);
  assert.deepEqual([w.rows, w.sent, w.aim, s.wells[2].due[0][0]], [7, 5, 1, 4]);
  assert.equal(s.wells[1].due[0][0], 1);
});

test('rubble waits for its time, comes with a piece that makes no row, and own rows take it away first', () => {
  const s = start(), w = falling(s, 3);
  w.due.push([3, s.n + WARN, 4]);
  run(s, 1, { b: DROP });
  assert.ok(!w.cells.includes(RUBBLE));
  falling(s, 3); run(s, WARN);
  falling(s, 3); run(s, 1, { b: DROP });
  assert.equal(w.cells.filter((c) => c === RUBBLE).length, 3 * (W - 1));
  assert.equal(w.cells[(ROWS - 1) * W + 4], 0);
  assert.equal(w.due.length, 0);

  w.cells.fill(0); fill(w, ROWS - 1, [0]); fill(w, ROWS - 2, [0]);
  w.due.push([1, s.n, 4], [1, s.n, 5], [1, s.n, GROUND + 2]);
  falling(s, 2); run(s, 1, { b: TURN }); run(s, 12, { col: 1 }); run(s, 1, { b: DROP });
  assert.deepEqual(w.due.map((d) => d[2]), [GROUND + 2]);                       // the ground can't be taken away
  assert.equal(s.wells[1].due.length, 0);
});

test('out is who has no room left; the others go on, and practice changes nothing', () => {
  const s = start(3), w = falling(s, 3);
  for (let y = TOP; y < ROWS; y++) fill(w, y, [y % W]);
  run(s, 1, { b: DROP }); run(s, 40);
  assert.equal(w.place, 3);
  assert.equal(game.over(s), null);
  assert.ok(s.wells.every((o, i) => i === 0 || o.aim !== 0));
  run(s, game.look.SWEEP);
  assert.equal(w.cells.filter(Boolean).length, 0);
  falling(s, 2);
  for (let k = 1; k <= 4; k++) fill(w, ROWS - k, [0]);
  run(s, 1, { b: TURN }); run(s, 12, { col: 1 }); run(s, 1, { b: DROP });
  assert.equal(w.rows, 4);
  assert.ok(s.wells[1].due.length === 0 && s.wells[2].due.length === 0);
  game.leave(s, 1);
  const { places } = game.over(s);
  assert.deepEqual(places.map((p) => p.place), [3, 2, 1]);
  assert.deepEqual([places[0].score, w.rows], [0, 4]);                         // rows of the practice don't count
  assert.deepEqual([0, 1, 2].map((i) => game.isOut(s, i)), [true, true, false]);
});

test('the page works out its own well exactly, 50 steps ahead', () => {
  let compared = 0, wrong = 0;
  const waiting = [];
  const me = ({ kind, turn, x, y, cells, rows, place }) => JSON.stringify([kind, turn, x, y, cells, rows, place]);
  match([3, 2, 2, 3], 9, (s, n, tracks) => {
    for (const w of waiting) game.step(w.state, [{ ...tracks[0].now }, null, null, null]);    // the same own inputs, nothing of the others
    while (waiting[0]?.n === n) { compared++; if (me(waiting.shift().state.wells[0]) !== me(s.wells[0])) wrong++; }
    if (n % 40 === 0) waiting.push({ n: n + 50, state: game.read(new Reader(picture(s))) });
  });
  assert.ok(compared > 400);
  assert.ok(wrong <= 6, `${wrong} of ${compared}`);                                // somebody else was out just then: a step quicker
});

test('a match lasts less than four and a half minutes, and the better one wins', () => {
  const wins = [0, 0, 0, 0];
  for (let i = 0; i < 12; i++) {
    const levels = i & 1 ? [1, 2] : [2, 1], { seconds, result } = match(levels, 40 + i);
    assert.ok(seconds < 250);
    wins[levels[result.places.find((p) => p.place === 1).seat]]++;
  }
  assert.ok(wins[2] >= 9, `${wins}`);
  const { seconds } = match([3, 3], 3);
  assert.ok(seconds > 120 && seconds < 250, `${seconds} s`);
});
