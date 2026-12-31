// Passwords and live matches share two processors. While people play a live game only
// one password is computed at a time, and the line goes on when that changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import child_process from 'node:child_process';
import { EventEmitter } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';
// The process of the rooms is one of ours that only says how many live matches there are.
const rooms = Object.assign(new EventEmitter(), { pid: 1, connected: true, send: (_, done) => done?.(), kill() {} });
child_process.fork = () => rooms; syncBuiltinESMExports();
const { browser, close, db, hashing, player, rowOf, unanswered, until } = await import('./stand.mjs');
const { roomsFigures, startRooms } = await import('../../services/rooms/handover.js');
process.env.ROOMS = 'on'; startRooms();
const playing = (matches, live = matches) => rooms.emit('message', { t: 'beat', figures: { live, playing: matches } });
test.after(close);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** How many have got a place so far, running or in the line: each is counted at that moment (oneHash in services/player/limits.js). */
const places = () => db.prepare("SELECT COALESCE(SUM(count), 0) FROM swarm_rate WHERE bucket LIKE '%hash:ip:%'").pluck().get();

test('two at once, one while a live match runs, two again after it, and everybody gets an answer', async () => {
  const open = []; let begun = 0;
  hashing.before = () => { begun += 1; return new Promise((go) => { open.push(go); }); };
  const now = async (n) => { await until(`${n} have begun`, () => begun >= n); await wait(60); assert.equal(begun, n, 'and no more'); };
  const endOne = () => open.shift()();
  assert.equal(roomsFigures(), null, 'nothing known about the rooms: two');
  const all = Array.from({ length: 9 }, (_, i) => browser().login(`nobody${i}`, 'not this one'));
  await now(2); await until('all nine have a place', () => places() === 9);
  playing(1); endOne(); await now(2);                  // the second one still runs, so no other begins
  endOne(); await now(3); endOne(); await now(4);      // one after the other
  playing(3); endOne(); await now(5);
  playing(0, 1); endOne(); await now(7);               // the match is over, though somebody is still in the room: two begin
  endOne(); await now(8); endOne(); await now(9);
  endOne(); endOne();
  assert.deepEqual((await Promise.all(all)).map((a) => a.http), Array(9).fill(401));

  playing(1); hashing.before = null;
  assert.equal((await browser().login('nobody1', 'not this one')).http, 401, 'the line is empty again');
  playing(0);
});

/** Passwords stop at a gate until it is opened, at the latest when the test ends: one that fails must not take the next ones along. */
function gate(t) {
  let open; const shut = new Promise((r) => { open = r; }), me = { open: () => { hashing.before = null; open(); } };
  hashing.before = () => shut; t.after(me.open);
  return me;
}

for (const [who, from] of [['one address has', () => '10.77.0.1'], ['a customer with 256 addresses of IPv6 has', (i) => `2001:db8:5:${(i << 8).toString(16)}::1`]]) test(`${who} four places in the line, and the rest is there for others`, async (t) => {
  const at = gate(t), before = places(), guess = (i, b = browser({ from: from(i) })) => b.login(`nobody${i}`, 'not this one');
  const running = [guess(0, browser()), guess(1, browser())]; await until('two run', () => places() === before + 2);
  const told = [], many = Array.from({ length: 12 }, (_, i) => guess(i)); for (const one of many) one.then((a) => told.push(a));
  await until('all twelve have a place or an answer', () => places() - before - 2 + told.length === 12);
  assert.deepEqual([told.length, ...new Set(told.map((a) => a.code))], [8, 'BUSY']);
  const others = Array.from({ length: 16 }, (_, i) => guess(i, browser())); await until('twenty in line', () => places() === before + 22);
  // Full. Whoever comes from elsewhere takes a place of the four, until everybody has one and nobody has two.
  for (const [n, left] of [[9, 3], [10, 2], [11, 1]]) { others.push(guess(90 + n, browser())); await until(`${left} are left of the four`, () => told.length === n); }
  assert.equal(places(), before + 22, 'who has lost a place was not counted'); assert.deepEqual([...new Set(told.map((a) => a.code))], ['BUSY']);
  assert.equal((await guess(99, browser())).code, 'BUSY', 'twenty in line, each from somewhere else: full for everybody');
  assert.equal((await guess(98)).code, 'BUSY');
  at.open();
  assert.deepEqual([...new Set((await Promise.all([...running, ...others])).map((a) => a.http))], [401]);
  assert.equal((await Promise.all(many)).filter((a) => a.http === 401).length, 1);
});

test('six addresses that ask for all they can get do not shut out a seventh, and it is not the last one', async (t) => {
  let shut = []; const before = places(), done = [], wrong = () => db.prepare("SELECT COALESCE(SUM(count), 0) FROM swarm_rate WHERE bucket LIKE '%wrong:ip:%'").pluck().get(), was = wrong();
  hashing.before = () => new Promise((go) => { shut.push(go); }); t.after(() => { hashing.before = null; for (const go of shut) go(); });
  playing(1);                                            // one at a time, so that the order is seen
  const from = Array.from({ length: 6 }, (_, i) => `10.78.0.${i + 1}`), asked = [];
  const ask = (who, where) => { const a = browser({ from: where }).login(`nobody${asked.length}`, 'not this one').then((r) => { done.push([who, r.code]); }); asked.push(a); return a; };
  ask('first'); await until('one runs', () => places() === before + 1);
  for (const where of from.slice(0, 5)) { for (let i = 0; i < 4; i++) ask(where, where); await until('its four stand in line', () => places() + done.length === before + 1 + 4 * (1 + from.indexOf(where))); }
  // The sixth comes when the line is full, and takes from those with four until it has three itself.
  for (let i = 0; i < 4; i++) ask(from[5], from[5]); await until('the sixth has asked four times', () => done.length === 4);
  assert.deepEqual([done.filter(([who]) => who === from[5]).length, new Set(done.map(([who]) => who)).size, ...new Set(done.map(([, code]) => code))], [1, 4, 'BUSY']);
  const seventh = ask('seventh'); await until('one more had to go', () => done.length === 5);
  assert.notEqual(done[4][0], 'seventh'); done.length = 0;
  const endOne = async () => { const n = done.length; shut.shift()(); await until('it is answered', () => done.length > n); };
  for (let i = 0; i < 8; i++) { await until('the next one runs', () => shut.length === 1); await endOne(); }
  assert.deepEqual(done.map(([who]) => who), ['first', ...from, 'seventh'], 'one of each address, then the seventh, and only then the rest');
  await seventh; playing(0); hashing.before = null; for (const go of shut) go(); shut = [];
  await Promise.all(asked); assert.ok(done.every(([, code]) => code === 'WRONG'));
  assert.equal(places(), before + 21); assert.equal(wrong(), was + 21, 'who had to go has lost no try');
});

test('who hangs up leaves the line, and no password is computed for them', async (t) => {
  const n = hashing.n, before = places(), at = gate(t), running = [browser().login('nobody1', 'x'), browser().login('nobody2', 'x')]; await until('two run', () => places() === before + 2);
  const bye = new AbortController(), gone = Array.from({ length: 20 }, (_, i) => browser().post('/login', { id: `nobody${i}`, password: 'x' }, { signal: bye.signal }).catch(() => 'gone'));
  await until('twenty in line', () => places() === before + 22); assert.equal((await browser().login('nobody3', 'x')).code, 'BUSY');
  bye.abort(); assert.deepEqual([...new Set(await Promise.all(gone))], ['gone']); await until('the server has noticed all twenty', () => unanswered() === 2);
  const ada = browser().login('nobody3', 'x'); await until('there is a place again', () => places() === before + 23);
  at.open(); assert.equal((await ada).http, 401, 'there is room for others at once');
  await Promise.all(running); assert.equal(hashing.n - n, 3, 'the two that ran, and the one after');
});

test('an account whose maker has hung up is not made, and nothing else is changed for them', async (t) => {
  const eve = await player(), after = async (f) => {
    const n = hashing.n, at = gate(t), bye = new AbortController(), asked = f({ signal: bye.signal }).catch(() => 'gone');
    await until('its password is computed', () => hashing.n === n + 1);
    bye.abort(); assert.equal(await asked, 'gone'); await until('the server has noticed it', () => unanswered() === 0);
    at.open(); await wait(80);      // time enough for what must not happen
  };
  await after((opts) => browser().post('/join', { id: 'half.made', name: 'Ada', password: 'quiet otters swim' }, opts));
  assert.equal(rowOf('half.made'), undefined);
  assert.equal((await browser().join('half.made')).http, 201, 'so the same ID can be asked for once more');
  await after((opts) => browser().post('/recover', { id: eve.id, code: eve.code, password: 'other otters swim' }, opts));
  assert.equal((await browser().login(eve.id)).http, 200);
  assert.equal((await browser().post('/recover', { id: eve.id, code: eve.code, password: 'other otters swim' })).http, 200, 'the code is still good');
});
