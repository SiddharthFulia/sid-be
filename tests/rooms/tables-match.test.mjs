// The table games on the real server: whole games over the line, the clocks, a draw,
// giving up, time that runs out, moves that are refused, a line that breaks, watchers.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { STEP_MS } from '../../services/rooms/shared/protocol.js';
import { sleep, startServer, twoIn } from './server.mjs';
import { RUBBISH } from './tables-play.mjs';

const TABLES = ['chess', 'connect-four', 'reversi', 'checkers', 'nine-mens-morris'];
const rules = Object.fromEntries(await Promise.all(TABLES.map(async (id) => [id, (await import(`../../services/rooms/shared/games/${id}.js`)).default])));
let S;
before(async () => { S = await startServer({ env: { NODE_OPTIONS: `--import ${new URL('./tables-preload.mjs', import.meta.url).href}` } }); });
after(() => S.stop());

const seated = async (game, room) => {
  const { a, b, begun } = await twoIn(S, game, room);
  await begun();
  await Promise.all([a, b].map((p) => p.until(() => p.table)));
  const at = (seat) => (a.seat === seat ? a : b);
  return { a, b, at, turn: () => at(a.table.turn), wait: () => at(1 - a.table.turn) };
};
/** What the computer player would do. A page isn't told where that takes its chance from, so the test gives it something. */
const thought = (id, view, seat) => rules[id].bot({ ...structuredClone(view), seed: 1, lot: 1 }, seat, 1);
/** The move of the computer player of level 1, for whoever is on turn. */
const step = async (id, t) => {
  const p = t.turn(), { n, view, turn } = p.table;
  p.send('move', { n, m: thought(id, view, turn) });
  await Promise.all([t.a, t.b].map((x) => x.until(() => x.table.n > n || x.result, 4000, `move ${n} of ${id}`)));
  await sleep(90);                                       // nobody may send more than some messages a second
};
const left = (p, seat) => p.table.left[seat] - (p.table.turn === seat ? Math.max(0, p.now() - p.table.since) * STEP_MS : 0);

for (const id of TABLES) {
  test(`${id}: a whole game over the line, and the next one begins with the other side`, async () => {
    const t = await seated(id), { a, b } = t, first = a.table.view.first;
    assert.equal(a.table.turn, first);
    for (let i = 0; i < 400 && !a.result; i++) await step(id, t);
    await Promise.all([a, b].map((p) => p.until(() => p.result)));
    assert.deepEqual(a.table.view, b.table.view);
    assert.equal(a.table.turn, -1);
    const over = rules[id].over(a.table.view);
    assert.equal(a.result.note, over.note);
    for (const p of over.places) assert.equal(a.result.places.find((x) => x.seat === p.seat).place, p.place);
    for (const p of [a, b]) { p.result = p.table = null; p.send('ready', { on: true }); }
    await Promise.all([a, b].map((p) => p.until(() => p.table)));
    assert.equal(a.table.view.first, 1 - first);
    assert.equal(a.table.n, 0);
    a.kill(); b.kill();
  });

  test(`${id}: nothing but a move of who is on turn counts`, async () => {
    const t = await seated(id), { a, b } = t, good = thought(id, a.table.view, a.table.turn), before = JSON.stringify(a.table.view);
    const no = async (p, fields) => { const m = p.next('no'); p.send('move', fields); assert.equal((await m).to, 'move'); await sleep(110); };
    await no(t.wait(), { n: 0, m: good });
    await no(t.turn(), { n: 1, m: good });
    await no(t.turn(), { n: 7, m: good });
    for (const m of RUBBISH.slice(0, 8)) { t.turn().send('move', { n: 0, m }); await sleep(110); }
    assert.equal(JSON.stringify(a.table.view), before);
    assert.equal(a.room?.status, 'playing');
    await step(id, t);
    assert.equal(a.table.n, 1);
    a.kill(); b.kill();
  });

  test(`${id}: giving up, and a draw both want`, async () => {
    const t = await seated(id), { a, b } = t;
    await step(id, t);
    a.send('offer');
    await b.until(() => b.table.offer === a.seat);
    if (t.turn() === a) await step(id, t);
    await step(id, t);                                   // the other one moves instead: no
    assert.equal(a.table.offer, -1);
    b.send('offer');
    await a.until(() => a.table.offer === b.seat);
    a.send('offer');
    await Promise.all([a, b].map((p) => p.until(() => p.result)));
    assert.deepEqual(a.result.places.map((p) => p.place), [1, 1]);
    for (const p of [a, b]) { p.result = p.table = null; p.send('ready', { on: true }); }
    await Promise.all([a, b].map((p) => p.until(() => p.table && p.playing)));
    b.send('resign');
    await Promise.all([a, b].map((p) => p.until(() => p.result)));
    assert.deepEqual(a.result.places.filter((p) => p.place === 1).map((p) => p.seat), [a.seat]);
    assert.match(a.result.note, /gave up/);
    a.kill(); b.kill();
  });
}

test('the clocks: what a page works out is what the server says, and a move brings its seconds', async () => {
  const t = await seated('chess', { options: { clock: '3+2' } }), { a } = t;
  const seat = a.table.turn, begins = a.table.since;
  assert.deepEqual(a.table.left, [180_000, 180_000]);
  assert.ok(Math.abs(begins - a.begin.at) <= 1);
  await sleep(1500);
  const mine = left(a, seat), other = left(a, 1 - seat);
  assert.ok(mine < 178_800 && mine > 170_000, `${mine}`);
  assert.equal(other, 180_000);
  await step('chess', t);
  const said = a.table.left[seat];
  assert.ok(Math.abs(said - mine - 2000) < 900, `${mine} -> ${said}`);      // two seconds more, less the way of the move
  await sleep(700);
  assert.equal(a.table.left[seat], said);
  assert.ok(left(a, 1 - seat) < 179_500);
  a.kill(); t.b.kill();
});

test('a line that breaks: the clock runs on, the same seat and the same table come back, a watcher sees all', async () => {
  const t = await seated('checkers'), { a, b } = t;
  await step('checkers', t); await step('checkers', t); await step('checkers', t);
  const w = await S.player({ name: 'Cleo' });
  w.send('join', { code: a.room.id, watch: true });
  await w.until(() => w.table);
  assert.deepEqual(w.table.view, a.table.view);
  assert.equal(w.seat, -1);
  w.send('move', { n: w.table.n, m: [40, 33] });
  const gone = t.turn(), stays = t.wait(), { seat } = gone, was = stays.table.n, clock = [stays.table.left, stays.table.since];
  gone.kill();
  await stays.until(() => stays.room.seats[seat] && !stays.room.seats[seat].here);
  await sleep(600);
  const again = await S.player({ key: gone.key });
  again.send('join', { code: a.room?.id ?? stays.room.id, seat: gone.token });
  await again.until(() => again.table && again.playing);
  assert.equal(again.seat, seat);
  assert.deepEqual(again.table.view, stays.table.view);
  assert.equal(again.table.n, was);
  assert.deepEqual([again.table.left, again.table.since], clock); // it ran on meanwhile, for both the same
  const u = { a: again, b: stays, turn: () => (again.table.turn === again.seat ? again : stays) };
  await step('checkers', u);
  await w.until(() => w.table.n === was + 1);
  for (const p of [again, stays, w]) p.kill();
});

test('time runs out: the other one has won, or a draw when they could never checkmate', async () => {
  for (const id of TABLES) {
    const t = await seated(id, { options: { clock: '0.05+0' } }), { a, b } = t, loser = a.table.turn, begun = a.now();
    await Promise.all([a, b].map((p) => p.until(() => p.result, 6000)));
    const took = (a.now() - begun) * STEP_MS;
    assert.ok(took > 2800 && took < 5000, `${id}: ${took} ms`); // never early; late only as far as this PC is busy
    assert.equal(a.result.note, 'Time ran out.');
    assert.deepEqual(a.result.places.filter((p) => p.place === 1).map((p) => p.seat), [1 - loser]);
    assert.equal(b.table.left[loser], 0);
    a.kill(); b.kill();
  }
  const s = rules.chess.create({ first: 1, options: {}, seed: 1 });
  s.fen = '4k3/8/8/8/8/8/4q3/4K3 w - - 0 1';
  assert.deepEqual(rules.chess.flag(s, 0).places.map((p) => p.place), [1, 1]);        // White has only the king left
  assert.deepEqual(rules.chess.flag(s, 1).places.map((p) => p.place), [1, 2]);
});
