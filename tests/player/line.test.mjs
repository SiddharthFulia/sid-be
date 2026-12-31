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
const { browser, close, hashing } = await import('./stand.mjs');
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
});
