// What holds up everybody for a moment doesn't do it twenty times in a row: helpers/apart.js.
import assert from 'node:assert/strict';
import { ChildProcess } from 'node:child_process';
import test from 'node:test';
import '../ownFolder.mjs';
import { apart } from '../../helpers/apart.js';
import { ask, supported } from '../../services/care/script.js';
import { probeClip } from '../../services/ffmpeg/probe.js';

/** The turn of the event loop in which each of them began. `begin(said)` calls said() at that moment. */
async function turnsOf(begin) {
  let turn = 0, over = false;
  const next = () => { turn += 1; if (!over) setImmediate(next); };
  setImmediate(next);
  const began = [];
  try { await begin(() => began.push(turn)); } finally { over = true; }
  return began;
}
const allDifferent = (turns, many) => assert.deepEqual([turns.length, new Set(turns).size], [many, many], turns.join(' '));

test('who waits goes on in a turn of its own, in the order they came', async () => {
  const order = [];
  allDifferent(await turnsOf((said) => Promise.all(Array.from({ length: 20 }, (_, i) => apart().then(() => { said(); order.push(i); })))), 20);
  assert.deepEqual(order, Array.from({ length: 20 }, (_, i) => i));
});

test('the programs for twenty clips and for the page of the settings begin one after the other', async () => {
  const real = ChildProcess.prototype.spawn;
  try {
    const turns = await turnsOf((said) => {
      ChildProcess.prototype.spawn = function (...all) { said(); return real.apply(this, all); };
      return Promise.all([...Array.from({ length: 20 }, () => probeClip('no such film')), ...(supported() ? [1, 2, 3].map(() => ask(['nothing it knows']).catch(() => null)) : [])]);
    });
    allDifferent(turns, supported() ? 23 : 20);
  } finally { ChildProcess.prototype.spawn = real; }
});
