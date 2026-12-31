// Chinese Checkers: its rules for two to six, and what happens at a table of more than
// two when somebody gives up, runs out of time or leaves: the others go on.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test, { after, before } from 'node:test';
import game, { MOST, TURNED, homeOf, movesOf, pointOf, waysFrom } from '../../services/rooms/shared/games/chinese-checkers.js';
import { BOARD } from '../../services/rooms/shared/engines/chinese-checkers.js';
import { random, randomInt } from '../../services/rooms/shared/math.js';
import { sleep, startServer } from './server.mjs';
import { RUBBISH } from './tables-play.mjs';

const copy = (v) => JSON.parse(JSON.stringify(v));
const holes = (s, side) => s.board.filter((v) => v === side).length;
const best = (over) => over.places.filter((p) => p.place === 1).map((p) => p.seat);

test('the star: ten marbles each, every side has a point and its goal across', () => {
  for (const seats of [2, 3, 4, 5, 6]) {
    const s = game.create({ first: 1, seats, seed: 3 });
    assert.equal(game.turn(s), 1);
    assert.equal(new Set(Array.from({ length: seats }, (_, i) => pointOf(s, i + 1))).size, seats);
    for (let side = 1; side <= seats; side++) { assert.equal(holes(s, side), 10); assert.equal(homeOf(s, side), 0); }
    // The first moves are the same from every point: four marbles step, three jump, two ways each.
    for (let side = 1; side <= seats; side++) assert.equal(movesOf({ ...s, side }).length, 14);
    for (let n = 0; n < seats; n++) { assert.equal(game.move(s, game.turn(s), movesOf(s)[0]), null); }
    assert.equal(game.turn(s), 1);
  }
});

test('steps, long jumps, home stays home, and nothing but a move gets through', () => {
  const s = game.create({ first: 0, seats: 2, seed: 1 }), at = (x, z) => BOARD.nodes.findIndex((n) => n.x === x && n.z === z);
  s.board.fill(0);
  const from = at(0, 0);
  s.board[from] = 1; s.board[at(0, -1)] = 2; s.board[at(0, -3)] = 1; s.board[at(1, -4)] = 2;
  const far = waysFrom(s, from).find((m) => m.to === at(2, -4));
  assert.deepEqual(far.path, [from, at(0, -2), at(0, -4), at(2, -4)], 'three jumps in one move');
  const before = JSON.stringify(s);
  for (const m of [...RUBBISH, [from, from], [from, 200], [from, at(0, -1)], [at(0, -1), at(1, -1)], [from]]) for (const seat of [0, 1, -1, '0']) assert.equal(typeof game.move(s, seat, m), 'string');
  assert.equal(JSON.stringify(s), before);
  assert.equal(game.move(s, 0, [from, at(2, -4)]), null);
  assert.deepEqual(s.last, { side: 1, path: far.path });

  const home = game.create({ first: 0, seats: 2, seed: 1 });
  home.board.fill(0); home.board[at(2, -5)] = 1; home.board[at(0, 5)] = 2;
  assert.ok(waysFrom(home, at(2, -5)).every((m) => BOARD.nodes[m.to].z <= -5), 'a marble that is home stays there');
});

test('the goal is full: won, also when some of the others never left it', () => {
  const s = game.create({ first: 0, seats: 2, seed: 1 }), goal = BOARD.topTriangle;
  s.board.fill(0);
  goal.forEach((i, n) => { s.board[i] = n < 6 ? 1 : 2; });
  const last = goal.find((i) => BOARD.nodes[i].z === -5 && BOARD.adj[i].some((j) => BOARD.nodes[j].z === -4)), step = BOARD.adj[last].find((j) => BOARD.nodes[j].z === -4);
  s.board[last] = 0; s.board[step] = 1;
  const own = s.board.filter((v, i) => v === 1 && goal.includes(i)).length;
  assert.equal(game.move(s, 0, [step, last]), null);
  assert.deepEqual([own, s.end, best(game.over(s))], [5, 'home', [0]]);
  assert.equal(game.over(s).note, 'The goal is full, and 6 of the 10 marbles in it are theirs.');
  goal.forEach((i) => { s.board[i] = 1; });
  assert.equal(game.over(s).note, 'All ten marbles are home.');
});

test('games by chance end for every number of players, also with somebody who goes in the middle', (t) => {
  const row = { rand: 5 }, ends = {};
  for (let g = 0; g < (process.env.LONG ? 500 : 100); g++) {
    const seats = 2 + (g % 5), goes = seats > 2 && g % 2 ? 1 + randomInt(row, 60) : 0;
    let s = game.create({ first: g % seats, seats, seed: g }), n = 0;
    while (!game.over(s)) {
      const seat = game.turn(s), all = movesOf(s), z = (i) => BOARD.nodes[TURNED[pointOf(s, s.side)].indexOf(i)].z, ahead = all.filter(([a, b]) => z(b) < z(a));
      const from = ahead.length && random(row) < 0.8 ? ahead : all;
      assert.equal(game.move(s, seat, from[randomInt(row, from.length)]), null);
      if (++n === goes) { const who = randomInt(row, seats); game.out(s, who); game.out(s, who); assert.equal(s.board.filter(Boolean).length, 10 * (seats - 1)); assert.notEqual(game.turn(s), who); }
      if (n === 40) { assert.deepEqual(copy(s), s); s = copy(s); }
      assert.ok(n <= MOST * seats);
    }
    const over = game.over(s);
    assert.deepEqual(over.places.map((p) => p.seat), Array.from({ length: seats }, (_, i) => i));
    assert.ok(best(over).length >= 1);
    ends[s.end] = (ends[s.end] ?? 0) + 1;
  }
  t.diagnostic(JSON.stringify(ends));
});

test('the computer players come home, at every table', (t) => {
  let slow = 0;
  for (const seats of [2, 3, 4, 5, 6]) {
    const s = game.create({ first: 0, seats, seed: 11 }); let n = 0;
    while (!game.over(s)) { const seat = game.turn(s), before = JSON.stringify(s), began = performance.now(), m = game.bot(s, seat, 1 + (seat % 3)); slow = Math.max(slow, performance.now() - began); assert.equal(JSON.stringify(s), before); assert.equal(game.move(s, seat, m), null); n++; }
    assert.equal(s.end, 'home');
    t.diagnostic(`${seats} players: ${n} moves`);
  }
  assert.ok(slow < 400, `${slow} ms`);
});

// ── On the real server ──────────────────────────────────────────

let S;
before(async () => { S = await startServer({ env: { NODE_OPTIONS: `--import ${new URL('./tables-preload.mjs', import.meta.url).href}` } }); });
after(() => S.stop());

async function three(clock = '5+5') {
  const [a, b, c] = await Promise.all(['Ada', 'Ben', 'Cleo'].map((name) => S.player({ name })));
  a.send('open', { game: 'chinese-checkers', isOpen: true, watch: true, seats: 3, options: { clock } });
  await a.until(() => a.room);
  for (const p of [b, c]) { p.send('join', { code: a.room.id }); await p.until(() => p.room); }
  const all = [a, b, c];
  for (const p of all) p.send('ready', { on: true });
  await Promise.all(all.map((p) => p.until(() => p.playing && p.table)));
  return { all, at: (seat) => all.find((p) => p.seat === seat) };
}
const step = async ({ all, at }) => {
  const p = at(all.find((x) => x.room)?.table.turn), { n, view, turn } = p.table;
  p.send('move', { n, m: game.bot({ ...view, lot: 1 }, turn, 2) });
  await Promise.all(all.filter((x) => x.room).map((x) => x.until(() => x.table.n > n || x.result, 4000, `move ${n}`)));
  await sleep(60);
};

test('three at a table: one gives up, one leaves, the last one has won', async () => {
  const t = await three(), [a, b, c] = t.all;
  assert.equal(a.table.left.length, 3);
  assert.equal(a.begin.seats, 3);
  for (let i = 0; i < 4; i++) await step(t);
  const no = a.next('no');
  a.send('offer');
  assert.equal((await no).say, 'Only two can agree to a draw.');
  // Who gives up is on turn: the next one is.
  const on = a.table.turn, quits = t.at(on), n = a.table.n;
  quits.send('resign');
  await Promise.all(t.all.map((p) => p.until(() => p.table.view.out.length === 1)));
  assert.equal(a.result, null);
  assert.equal(a.room.status, 'playing');
  assert.deepEqual([a.table.turn, a.table.n], [(on + 1) % 3, n]);
  quits.send('resign');
  await step(t); await step(t); await step(t);
  assert.notEqual(a.table.turn, on);
  assert.equal(a.table.view.out.length, 1);
  // One of the others leaves while it is not their turn.
  const goes = t.all.find((p) => p !== quits && p.seat !== p.table.turn), stays = t.all.find((p) => p !== quits && p !== goes);
  goes.send('leave');
  await Promise.all([quits, stays].map((p) => p.until(() => p.result)));
  assert.deepEqual(best(stays.result), [stays.seat]);
  assert.equal(stays.result.note, 'Everybody else is out.');
  assert.deepEqual(stays.result.places.map((p) => p.place).sort(), [1, 2, 3]);
  assert.equal(stays.result.places.find((p) => p.seat === quits.seat).place, 3, 'who went first is last');
  // And again, with the two who are still here: the seats close up, the next one begins.
  for (const p of [quits, stays]) { p.result = p.table = null; p.send('ready', { on: true }); }
  await Promise.all([quits, stays].map((p) => p.until(() => p.table)));
  assert.equal(stays.table.view.seats, 2);
  assert.equal(stays.table.left.length, 2);
  for (const p of [a, b, c]) p.kill();
});

test('three at a table: the time of one runs out, the other two go on', async () => {
  const t = await three('0.05+0'), [a] = t.all, first = a.table.turn;
  await Promise.all(t.all.map((p) => p.until(() => p.table.view.out.length === 1, 6000)));
  assert.deepEqual([a.table.left[first], a.table.turn, a.result], [0, (first + 1) % 3, null]);
  await step(t);
  assert.equal(a.table.turn, (first + 2) % 3);
  await Promise.all(t.all.map((p) => p.until(() => p.result, 8000)));
  assert.deepEqual(best(a.result), [(first + 1) % 3]);
  for (const p of t.all) p.kill();
});

test('three at a table: a restart in the middle loses nothing', async () => {
  const t = await three(), [a, b, c] = t.all;
  for (let i = 0; i < 5; i++) await step(t);
  t.at(a.table.turn).send('resign');
  await a.until(() => a.table.view.out.length === 1);
  const { view, turn, n } = a.table, id = a.room.id;
  S.api.signal();
  await S.api.ended;
  assert.ok(!fs.existsSync(`${S.cwd}/data/rooms-running.json.tmp`));
  await S.start();
  await S.ready(2);
  const again = await Promise.all([a, b, c].map(async (p) => { const q = await S.player({ key: p.key }); q.send('join', { code: id, seat: p.token }); await q.until(() => q.table && q.playing, 20_000); return q; }));
  assert.deepEqual(again[0].table.view, view);
  assert.deepEqual([again[0].table.turn, again[0].table.n, again[0].table.left.length], [turn, n, 3]);
  await step({ all: again, at: (seat) => again.find((p) => p.seat === seat) });
  assert.equal(again[1].table.n, n + 1);
  for (const p of again) p.kill();
});
