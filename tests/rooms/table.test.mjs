// Table games: moves, clocks, a draw, giving up, a computer that thinks elsewhere.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { sleep, startServer, twoIn } from './server.mjs';

const S = await startServer();
after(() => S.stop());
const no = async (p, t, fields) => { const said = p.next('no'); p.send(t, fields); const { code, say } = await said; return [code, say]; };
/** Both at the table; `one` begins. */
async function table(room = {}) {
  const { a, b, begun } = await twoIn(S, 'test-table', room);
  await begun();
  await Promise.all([a, b].map((p) => p.until(() => p.table)));
  return a.table.turn === a.seat ? { one: a, two: b } : { one: b, two: a };
}
const take = async (p, n) => { const { n: before } = p.table; p.send('move', { n: before, m: { take: n } }); await p.until(() => p.table.n > before || p.result); };

test('moves in turn, clocks with their extra seconds, hidden cards, the end', async () => {
  const { one, two } = await table();
  assert.deepEqual([one.table.n, one.table.left, one.table.since, one.table.offer, one.table.last], [0, [300_000, 300_000], one.begin.at, -1, null]);
  assert.deepEqual([one.table.view.card, two.table.view.card], [7 + one.seat, 7 + two.seat], 'everybody sees their own card');
  assert.equal((await no(two, 'move', { n: 0, m: { take: 1 } }))[1], 'It is not your turn.');
  assert.deepEqual(await no(one, 'move', { n: 0, m: { take: 4 } }), ['MOVE', 'Take one to three.']);
  assert.equal((await no(one, 'move', { n: 5, m: { take: 1 } }))[0], 'MOVE');
  await sleep(700);
  await take(one, 2);
  await two.until(() => two.table.n === 1);
  assert.deepEqual([two.table.turn, two.table.view.left, two.table.last], [two.seat, 19, { take: 2 }]);
  const left = two.table.left[one.seat];
  assert.ok(left > 300_000 + 3000 - 2500 && left < 300_000 + 3000 - 600, `${left} ms left`);
  // A move that makes the rules stumble costs nobody the match.
  two.send('move', { n: 1, m: { trip: true } });
  await sleep(200);
  for (const p of [two, one, two, one, two, one]) { await p.until(() => p.table.turn === p.seat); await take(p, 3); }
  await two.until(() => two.table.turn === two.seat);
  assert.equal(two.table.view.left, 1);
  await take(two, 1);
  await one.until(() => one.result);
  assert.deepEqual(one.result.places.map((p) => [p.seat, p.place]), [[two.seat, 1], [one.seat, 2]]);
  // Once more: now the other one begins.
  const first = one.seat;
  one.send('ready', { on: true }); two.send('ready', { on: true });
  await one.until(() => one.room.round === 2 && one.table.n === 0);
  assert.equal(one.table.turn, 1 - first);
  one.kill(); two.kill();
});

test('a draw is offered, declined with a move, and accepted', async () => {
  const { one, two } = await table();
  one.send('offer');
  await two.until(() => two.table.offer === one.seat);
  assert.equal((await no(one, 'offer'))[0], 'MOVE');
  await take(one, 1);                         // the own move leaves the offer on the table
  await two.until(() => two.table.n === 1);
  assert.equal(two.table.offer, one.seat);
  await take(two, 1);
  assert.equal(two.table.offer, -1);
  two.send('offer');
  await one.until(() => one.table.offer === two.seat);
  one.send('offer');
  await two.until(() => two.result);
  assert.deepEqual([two.result.places.map((p) => p.place), two.result.note, two.room.seats.map((s) => s.wins)], [[1, 1], 'Both agreed to a draw.', [0, 0]]);
  one.kill(); two.kill();
});

test('giving up, and a clock that runs out', async () => {
  const { one, two } = await table();
  two.send('resign');
  await one.until(() => one.result);
  assert.deepEqual([one.result.places[0].seat, one.result.note], [one.seat, `${two.room.seats[two.seat].name} gave up.`]);
  one.kill(); two.kill();
  const quick = await table({ options: { clock: '0.05+0' } });
  const from = Date.now();
  await quick.two.until(() => quick.two.result, 6000);
  assert.ok(Date.now() - from < 4500);
  assert.deepEqual([quick.two.result.places[0].seat, quick.two.result.note, quick.two.table.left[quick.one.seat]], [quick.two.seat, 'The time is up.', 0]);
  quick.one.kill(); quick.two.kill();
});

test('somebody leaves the table: early it is called off, later the other one has won', async () => {
  const early = await table();
  early.one.send('leave');
  await early.two.until(() => early.two.room.status === 'gather');
  assert.equal(early.two.result, null);
  const { one, two } = await table();
  await take(one, 1);
  await two.until(() => two.table.turn === two.seat);
  await take(two, 1);
  const { name } = one.room.seats[one.seat];
  one.send('leave');
  await two.until(() => two.result);
  assert.deepEqual([two.result.places[0].seat, two.result.note], [two.seat, `${name} left the table.`]);
  for (const p of [early.one, early.two, one, two]) p.kill();
});

const withComputer = async (options = {}) => {
  const a = await S.player({ name: 'Ada' });
  a.send('open', { game: 'test-table', options });
  a.send('bot', { add: 2 });
  a.send('ready', { on: true });
  await a.until(() => a.playing && a.table);
  return a;
};
test('a computer player answers, but not at once', async () => {
  const a = await withComputer();
  if (a.table.turn !== 0) await a.until(() => a.table.turn === 0);
  assert.equal((await no(a, 'offer'))[1], 'The computer wants to play on.');
  const from = Date.now(), { n } = a.table;
  await take(a, 1);
  await a.until(() => a.table.n === n + 2);
  assert.ok(Date.now() - from > 500, `${Date.now() - from} ms`);
  a.kill();
});

test('a computer that makes a wrong move or never comes back gives up, and the clock of the others runs on', async () => {
  const live = await (await twoIn(S)).begun(), fine = await withComputer();
  const wrong = await withComputer({ trouble: 'wrong' }), endless = await withComputer({ trouble: 'endless' }), from = live.a.tick;
  if (wrong.table.turn === 0) await take(wrong, 1);
  if (endless.table.turn === 0) await take(endless, 1);
  await wrong.until(() => wrong.result);
  assert.equal(wrong.result.note, 'Computer gave up.');
  await endless.until(() => endless.result, 12_000);
  assert.equal(endless.result.note, 'Computer gave up.');
  assert.ok(live.a.tick - from > 256);
  // The others play on, in a new thread.
  await fine.until(() => fine.table.turn === 0, 12_000);
  const { n } = fine.table;
  await take(fine, 1);
  await fine.until(() => fine.table.n === n + 2, 12_000);
  for (const p of [live.a, live.b, wrong, endless, fine]) p.kill();
});
