// Every live game plays by itself before the first visitor comes, and nothing of it stays.
import '../ownFolder.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, loadGames, rulesOf } from '../../services/rooms/games.js';
import { clock, lateStats, measured } from '../../services/rooms/loop.js';
import { liveNow, rooms } from '../../services/rooms/room.js';
import { warmUp } from '../../services/rooms/warm.js';

const games = await loadGames(), live = games.filter((id) => GAMES[id].kind === 'live');
/** Calls run() and gives back how many matches of each live game were made meanwhile. */
async function made(run) {
  const count = {}, before = live.map((id) => rulesOf(id).play.create);
  for (const id of live) { const { play } = rulesOf(id), { create } = play; count[id] = 0; play.create = (o) => { count[id]++; return create(o); }; }
  try { await run(); } finally { live.forEach((id, i) => { rulesOf(id).play.create = before[i]; }); }
  return count;
}

test('every live game plays, for the time that was given', async () => {
  const from = performance.now(), count = await made(() => warmUp(games, undefined, 240)), took = performance.now() - from;
  assert.ok(live.length >= 6 && live.every((id) => count[id] > 0), JSON.stringify(count));
  assert.ok(took >= 200 && took < 1500, `${took} ms`);
});

test('no room, no player, no step of the clock and no figure of it stays behind', async () => {
  await warmUp(games, undefined, 120);
  assert.equal(rooms.size, 0);
  assert.deepEqual(Object.values(liveNow()), [0, 0, 0]);
  assert.deepEqual([clock.tick, measured(), lateStats().longest], [0, 0, null]);
});

test('told to end, it begins nothing more', async () => {
  let asked = 0;
  const count = await made(() => warmUp(games, () => ++asked > 1, 60));
  assert.equal(Object.values(count).filter(Boolean).length, 1);
  assert.deepEqual(Object.values(await made(() => warmUp(games, () => true, 60))).filter(Boolean), []);
});

test('a game that fails does not keep the others from it', async () => {
  const [first] = live, { play } = rulesOf(first), { create } = play;
  play.create = () => { throw new Error('broken'); };
  try { assert.ok(Object.entries(await made(() => warmUp(games, undefined, 60))).every(([id, n]) => n > 0 || id === first)); } finally { play.create = create; }
});
