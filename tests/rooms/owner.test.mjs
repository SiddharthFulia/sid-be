// What the owner sees and may do, behind the vault.
import '../ownFolder.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startServer, twoIn } from './server.mjs';

const S = await startServer();
after(() => S.stop());
const vault = { authorization: `Bearer ${jwt.sign({ scope: 'vault' }, 'test-secret')}` };
const ask = async (way, { method = 'GET', body, headers = vault } = {}) => {
  const res = await fetch(`${S.root}/api/admin/rooms${way}`, { method, headers: { ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  return { http: res.status, ...await res.json() };
};
const search = (body, how) => ask('/matches/search', { method: 'POST', body, ...how });

test('without the vault there is nothing', async () => {
  for (const [way, method] of [['', 'GET'], ['/matches', 'GET'], ['/matches/search', 'POST'], ['/days', 'GET'], ['/abc234', 'DELETE'], ['/names', 'POST']]) assert.equal((await ask(way, { method, headers: {}, ...(method === 'POST' && { body: { name: 'Ada' } }) })).http, 401);
});

test('running rooms without their keys, ending one, matches, days, and a name that has to go', async () => {
  const { a, b } = await (await twoIn(S, 'test-live', { options: { seconds: 1 }, isOpen: false })).begun();
  const { data } = await ask('');
  assert.deepEqual(Object.keys(data), ['on', 'tick', 'limits', 'connections', 'addresses', 'memory', 'rooms']);
  assert.deepEqual(Object.keys(data.tick), ['late50', 'late99', 'longest', 'load', 'thinking', 'rate']);
  assert.deepEqual(data.limits, { live: 60, people: 600 });
  assert.deepEqual([data.on, data.rooms.length, data.rooms[0].people, data.rooms[0].isOpen, data.rooms[0].status, data.rooms[0].seats[0].name], [true, 1, 2, false, 'playing', 'Ada']);
  const text = JSON.stringify(data);
  assert.ok(!text.includes(a.room.key) && !text.includes(a.token) && !text.includes('198.51.'));
  await a.until(() => a.result);
  const kept = await S.until('the match is there', async () => (await ask('/matches')).data.matches[0]);
  assert.deepEqual([kept.game, kept.players.map((p) => p.name)], ['test-live', ['Ada', 'Ben']]);
  assert.equal((await search({ q: 'be', game: 'test-live' })).data.matches.length, 1);
  assert.equal((await search({ q: 'nobody' })).data.matches.length, 0);
  for (const short of ['b', '\uFE0Fb', '\u200D']) assert.equal((await search({ q: short })).http, 400, short);
  assert.equal((await search({ q: 'be', day: 'tomorrow' })).http, 400); assert.equal((await search({ q: 7, offset: 'x' })).data.matches.length, 1); assert.equal((await search({ q: 'be', offset: 1 })).data.matches.length, 0);
  assert.equal((await ask('/matches?q=be')).data.matches.length, 1, 'a page that was open before still finds them');
  assert.equal((await ask('/matches?day=tomorrow')).http, 400);
  assert.equal((await search({ q: "' OR 1=1 --", offset: -5 })).data.matches.length, 0);
  const { data: days } = await ask('/days');
  assert.deepEqual([days.days.length, days.hours.length, days.hours.reduce((x, y) => x + y)], [1, 24, 1]);
  const hard = await S.until('the hardest ten seconds', async () => (await ask('/days')).data.hard[0]);
  assert.deepEqual(Object.keys(hard), ['hour', 'live', 'people', 'load', 'late99', 'longest', 'rate', 'memory']);
  assert.match(hard.hour, /^\d{4}-\d\d-\d\dT\d\d:00:00Z$/);
  assert.deepEqual([hard.live, hard.people], [1, 2]);
  assert.ok(hard.load >= 0 && hard.load <= 1 && hard.late99 <= hard.longest && [16, 32, 64].includes(hard.rate) && hard.memory > 3e7, JSON.stringify(hard));
  assert.equal((await ask('/days?from=1900-01-01&to=2100-01-01')).http, 200);

  assert.equal((await ask('/names', { method: 'POST', body: {} })).http, 400);
  assert.deepEqual((await ask('/names', { method: 'POST', body: { name: 'ben' } })).data, { removed: 2 });
  await b.until(() => b.room.seats[1].name === 'Player');
  assert.equal((await search({ q: 'ben' })).data.matches.length, 0);

  const { id } = a.room;
  assert.deepEqual((await ask(`/${id}`, { method: 'DELETE' })).data, { ended: 1 });
  await a.until(() => a.last('left')?.why === 'owner');
  assert.equal((await ask(`/${id}`, { method: 'DELETE' })).http, 404);
  a.kill(); b.kill();
});

test('a name that has to go while a match runs does not come back with its end', async () => {
  const { a, b } = await (await twoIn(S, 'test-live', { options: { seconds: 2 } })).begun();
  b.send('me', { name: 'Cleo' });
  await a.until(() => a.room.seats[1].name === 'Cleo');
  await a.until(() => a.result);
  for (const p of [a, b]) p.send('ready', { on: true });
  await a.until(() => a.playing && a.room.round === 2);
  a.result = null;
  assert.ok((await ask('/names', { method: 'POST', body: { name: 'cleo' } })).data.removed >= 1);
  await a.until(() => a.result);
  assert.deepEqual(a.result.places.map((p) => p.name).sort(), ['Ada', 'Player']);
  await S.until('both matches are there', async () => (await search({ q: 'ada' })).data.matches.length >= 2);
  assert.equal((await search({ q: 'cleo' })).data.matches.length, 0);
  // The result that still stands in the room.
  assert.ok((await ask('/names', { method: 'POST', body: { name: 'Ada' } })).data.removed >= 1);
  await b.until(() => b.room.seats[0].name === 'Player');
  assert.deepEqual(b.room.result.places.map((p) => p.name), ['Player', 'Player']);
  // Typed without the joiner that belongs to it.
  a.send('me', { name: 'علی\u200cرضا' });
  await b.until(() => b.room.seats[0].name === 'علی\u200cرضا');
  assert.equal((await ask('/names', { method: 'POST', body: { name: 'علیرضا' } })).data.removed, 1);
  await b.until(() => b.room.seats[0].name === 'Player');
  const table = await twoIn(S, 'test-table');
  await table.begun();
  table.a.send('resign');
  await table.b.until(() => table.b.room.result);
  assert.match(table.b.room.result.note, /^Ada /);
  await ask('/names', { method: 'POST', body: { name: 'ada' } });
  await table.b.until(() => /^Player /.test(table.b.room.result.note));
  for (const p of [a, b, table.a, table.b]) p.kill();
});

// The name somebody played under is the one in the row of the match, and only that one can be found and taken out.
test('a new name in the middle of a match does not get into its last sentence', async () => {
  for (const [what, note] of [['resign', 'Ada gave up.'], ['leave', 'Ada left the table.']]) {
    const { a, b } = await (await twoIn(S, 'test-table')).begun(), seats = [a, b];
    for (let n = 0; n < 2; n++) {
      await b.until(() => b.table?.n === n);
      seats[b.table.turn].send('move', { n, m: { take: 1 } });
    }
    await b.until(() => b.table.n === 2);
    a.send('me', { name: 'Dora' });
    await b.until(() => b.room.seats[0].name === 'Dora');
    a.send(what);
    await b.until(() => b.result);
    assert.equal(b.result.note, note);
    await S.until('it is written down', async () => (await search({ q: 'ada' })).data.matches[0]?.note === note);
    await ask('/names', { method: 'POST', body: { name: 'Ada' } });
    assert.match((await ask('/matches')).data.matches[0].note, /^Player /);
    for (const p of seats) p.kill();
  }
});

test('while the rooms are being started the page still opens', async () => {
  process.kill(S.pid(), 'SIGKILL');
  await S.until('the API knows', () => /next one starts/.test(S.log));
  const { http, data } = await ask('');
  assert.deepEqual([http, data], [200, { on: false, tick: null, limits: null, connections: 0, addresses: true, memory: 0, rooms: [] }]);
  assert.equal((await ask('/abc234', { method: 'DELETE' })).http, 503);
  assert.equal((await ask('/matches')).http, 200);
});
