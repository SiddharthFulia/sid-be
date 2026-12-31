// Passwords and live matches share two processors. While people play a live game only
// one password is computed at a time, and the line goes on when that changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import child_process from 'node:child_process';
import { EventEmitter } from 'node:events';
import { syncBuiltinESMExports } from 'node:module';
// The process of the rooms is one of ours that only says how many live rooms there are.
const rooms = Object.assign(new EventEmitter(), { pid: 1, connected: true, send: (_, done) => done?.(), kill() {} });
child_process.fork = () => rooms; syncBuiltinESMExports();
const { browser, close, hashing, player, rowOf } = await import('./stand.mjs');
const { roomsFigures, startRooms } = await import('../../services/rooms/handover.js');
process.env.ROOMS = 'on'; startRooms();
const playing = (live) => rooms.emit('message', { t: 'beat', figures: { live } });
test.after(close);

test('two at once, one while a live match runs, two again after it, and everybody gets an answer', async () => {
  const open = []; let begun = 0;
  hashing.before = () => { begun += 1; return new Promise((go) => { open.push(go); }); };
  const until = async (n) => { for (let i = 0; i < 100 && begun < n; i++) await new Promise((r) => { setTimeout(r, 10); }); await new Promise((r) => { setTimeout(r, 60); }); assert.equal(begun, n); };
  const endOne = () => open.shift()();
  assert.equal(roomsFigures(), null, 'nothing known about the rooms: two');
  const all = Array.from({ length: 9 }, (_, i) => browser().login(`nobody${i}`, 'not this one'));
  await until(2);
  playing(1); endOne(); await until(2);                  // the second one still runs, so no other begins
  endOne(); await until(3); endOne(); await until(4);    // one after the other
  playing(3); endOne(); await until(5);
  playing(0); endOne(); await until(7);                  // the match is over: two begin
  endOne(); await until(8); endOne(); await until(9);
  endOne(); endOne();
  assert.deepEqual((await Promise.all(all)).map((a) => a.http), Array(9).fill(401));

  playing(1); hashing.before = null;
  assert.equal((await browser().login('nobody1', 'not this one')).http, 401, 'the line is empty again');
  playing(0);
});

/** Passwords stop at a gate until it is opened. */
function gate() {
  let open; const shut = new Promise((r) => { open = r; }), me = { open: () => { hashing.before = null; open(); } };
  hashing.before = () => shut;
  return me;
}
const wait = (ms = 80) => new Promise((r) => { setTimeout(r, ms); });

for (const [who, from] of [['one address has', () => '10.77.0.1'], ['a customer with 256 addresses of IPv6 has', (i) => `2001:db8:5:${(i << 8).toString(16)}::1`]]) test(`${who} four places in the line, and the rest is there for others`, async () => {
  const at = gate(), guess = (i, b = browser({ from: from(i) })) => b.login(`nobody${i}`, 'not this one');
  const running = [guess(0, browser()), guess(1, browser())]; await wait();
  const many = Array.from({ length: 12 }, (_, i) => guess(i));
  const told = await Promise.all((await Promise.all(many.map((a) => Promise.race([a, wait(300)])))).filter(Boolean));
  assert.deepEqual([told.length, ...new Set(told.map((a) => a.code))], [8, 'BUSY']);
  const others = Array.from({ length: 16 }, (_, i) => guess(i, browser())); await wait();
  assert.equal((await guess(99, browser())).code, 'BUSY', 'twenty in line: full for everybody');
  at.open();
  assert.deepEqual([...new Set((await Promise.all([...running, ...others])).map((a) => a.http))], [401]);
  assert.equal((await Promise.all(many)).filter((a) => a.http === 401).length, 4);
});

test('who hangs up leaves the line, and no password is computed for them', async () => {
  const n = hashing.n, at = gate(), running = [browser().login('nobody1', 'x'), browser().login('nobody2', 'x')]; await wait();
  const bye = new AbortController(), gone = Array.from({ length: 20 }, (_, i) => browser().post('/login', { id: `nobody${i}`, password: 'x' }, { signal: bye.signal }).catch(() => 'gone'));
  await wait(); assert.equal((await browser().login('nobody3', 'x')).code, 'BUSY');
  bye.abort(); assert.deepEqual([...new Set(await Promise.all(gone))], ['gone']); await wait();
  const ada = browser().login('nobody3', 'x'); await wait();
  at.open(); assert.equal((await ada).http, 401, 'there is room for others at once');
  await Promise.all(running); assert.equal(hashing.n - n, 3, 'the two that ran, and the one after');
});

test('an account whose maker has hung up is not made, and nothing else is changed for them', async () => {
  const eve = await player(), after = async (f) => {
    const at = gate(), bye = new AbortController(), asked = f({ signal: bye.signal }).catch(() => 'gone');
    await wait(); bye.abort(); assert.equal(await asked, 'gone'); await wait(); at.open(); await wait();
  };
  await after((opts) => browser().post('/join', { id: 'half.made', name: 'Ada', password: 'quiet otters swim' }, opts));
  assert.equal(rowOf('half.made'), undefined);
  assert.equal((await browser().join('half.made')).http, 201, 'so the same ID can be asked for once more');
  await after((opts) => browser().post('/recover', { id: eve.id, code: eve.code, password: 'other otters swim' }, opts));
  assert.equal((await browser().login(eve.id)).http, 200);
  assert.equal((await browser().post('/recover', { id: eve.id, code: eve.code, password: 'other otters swim' })).http, 200, 'the code is still good');
});
