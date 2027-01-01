// What the PC says, read word by word: nothing but the words of the lists comes through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLines, cleanState, createState } from '../../services/pc/state.js';
import { NAMES, program } from './fakePc.mjs';

const WALL = Date.UTC(2027, 0, 1);
const SECRET = 'C:\\Users\\somebody\\a photo of me.png and a prompt';

test('a whole state comes through as it was said, its times in our clock', () => {
  const state = cleanState({ watcher: true, began: 4900, startsWithWindows: false, now: 5000, programs: [program('learning', { since: 4940, restarts: 2, work: [{ kind: 'training', progress: 0.5 }, { kind: 'training', progress: null }], waitsFor: 'heat', state: 'waiting' })], card: { temperature: 61, memoryUsed: 4e9, memoryTotal: 34e9, load: 97 } }, WALL);
  assert.deepEqual(state, { watcher: true, began: new Date(WALL - 100_000).toISOString(), startsWithWindows: false, programs: [{ name: 'learning', state: 'waiting', since: new Date(WALL - 60_000).toISOString(), restarts: 2, memory: 5e8, work: [{ kind: 'training', progress: 0.5 }, { kind: 'training', progress: null }], waitsFor: 'heat' }], card: { temperature: 61, memoryUsed: 4e9, memoryTotal: 34e9, load: 97 } });
});

test('a PC whose clock is years off says the same', () => {
  for (const now of [0, 86_400 * 365 * 80]) assert.equal(cleanState({ now: now + 90, programs: [program('sound', { since: now })] }, WALL).programs[0].since, new Date(WALL - 90_000).toISOString());
  assert.equal(cleanState({ now: 10, programs: [program('sound', { since: 500 })] }, WALL).programs[0].since, new Date(WALL).toISOString(), 'never in the future');
});

test('no text of the PC gets through, wherever it stands', () => {
  const bad = {
    watcher: SECRET, startsWithWindows: SECRET, now: SECRET, prompt: SECRET,
    programs: [program('learning', { since: SECRET, restarts: SECRET, memory: SECRET, waitsFor: SECRET, label: SECRET, path: SECRET, work: [{ kind: SECRET, progress: 1 }, { kind: 'video', progress: SECRET, prompt: SECRET, file: SECRET }] }), program(SECRET), program('sound', { state: SECRET }), SECRET, null, [SECRET]],
    card: { temperature: SECRET, memoryUsed: SECRET, memoryTotal: SECRET, load: SECRET, name: SECRET },
    log: [{ i: 1, program: SECRET, step: 'started', at: SECRET, text: SECRET }, { i: 2, program: 'sound', step: SECRET }, SECRET, { i: SECRET, step: 'started' }],
  };
  const clean = JSON.stringify([cleanState(bad, WALL), cleanLines(bad, WALL)]);
  assert.doesNotMatch(clean, /somebody|photo|prompt|Users/);
  assert.deepEqual(cleanState(bad, WALL).programs, [{ name: 'learning', state: 'running', since: null, restarts: 0, memory: null, work: [{ kind: 'video', progress: null }], waitsFor: null }]);
  assert.deepEqual(cleanLines(bad, WALL), [{ i: 1, n: null, name: null, step: 'started', at: null }]);
});

test('nonsense in every place is no fault', () => {
  for (const body of [undefined, null, 0, '', 'x', [], [[]], { programs: {} }, { programs: 'all' }, { programs: [[], 7, null], card: [] }, { card: 'hot', log: {} }, { programs: [{ name: '__proto__', state: 'running' }, { name: 'constructor', state: 'running' }, { name: ['learning'], state: ['running'] }] }]) {
    assert.deepEqual(cleanState(body, WALL), { watcher: false, began: null, startsWithWindows: null, programs: [], card: body && body.card && !Array.isArray(body.card) && typeof body.card === 'object' ? {} : null });
    assert.deepEqual(cleanLines(body, WALL), []);
  }
  const wild = cleanState({ now: 1, programs: [program('sound', { since: -1, restarts: -3, memory: 1e300, work: Array.from({ length: 50 }, () => ({ kind: 'sound', progress: 7 })) })], card: { temperature: 1e9, load: -1 } }, WALL);
  assert.deepEqual([wild.programs[0].since, wild.programs[0].restarts, wild.programs[0].memory, wild.programs[0].work.length, wild.card], [null, 0, null, 2, { temperature: null, memoryUsed: null, memoryTotal: null, load: null }]);
});

test('the page always gets all six programs, and a line that came twice stands there once', () => {
  let changes = 0, wall = WALL;
  const state = createState({ wall: () => wall, onChange: () => { changes += 1; } });
  assert.deepEqual(state.programs().map((p) => p.name), NAMES);
  const body = { watcher: true, now: 10, programs: [program('sound')], log: [{ i: 1, program: 'sound', step: 'started', at: 10 }] };
  assert.equal(state.put('a', 'script', body).length, 1);
  assert.equal(state.put('a', 'script', body).length, 0);
  wall += 900;
  state.put('a', 'script', body);
  wall = WALL;
  assert.equal(changes, 1, 'the same once more is no news, also when it took a little longer to get here');
  assert.deepEqual(state.log(), [{ at: new Date(WALL).toISOString(), name: 'sound', step: 'started', say: 'Sound: started.' }]);
  assert.equal(state.put('b', 'script', body).length, 1, 'another window counts from one again');
  for (let i = 2; i < 300; i += 1) state.put('b', 'script', { ...body, log: [{ i, program: 'sound', step: 'started', at: 10 }] });
  assert.equal(state.log().length, 60);
});

test('work has the time it was first heard of, and the next piece of the same kind a new one', () => {
  let wall = WALL;
  const state = createState({ wall: () => wall }), put = (work) => { state.put('a', 'script', { now: 1, programs: [program('pictures', { work })] }); return state.work(); };
  put([{ kind: 'video', progress: 0.1 }]);
  wall += 30_000;
  assert.equal(put([{ kind: 'video', progress: 0.9 }])[0].startedAt, new Date(WALL).toISOString());
  assert.equal(put([{ kind: 'video', progress: 0 }])[0].startedAt, new Date(WALL + 30_000).toISOString());
  assert.deepEqual(put([]), []);
});

test('of two trainings at once each keeps its id, also when the other one ends', () => {
  const state = createState({ wall: () => WALL }), put = (...done) => { state.put('a', 'script', { now: 1, programs: [program('learning', { work: done.map((progress) => ({ kind: 'training', progress })) })] }); return Object.fromEntries(state.work().map((w) => [w.progress, w.id])); };
  const first = put(0.2, 0.5);
  assert.notEqual(first[0.2], first[0.5]);
  const second = put(0.21, 0.52);
  assert.deepEqual([second[0.21], second[0.52]], [first[0.2], first[0.5]]);
  assert.equal(put(0.53)[0.53], first[0.5], 'the first one ended');
  const third = put(0.54, 0);
  assert.equal(third[0.54], first[0.5]);
  assert.ok(!Object.values(first).includes(third[0]), 'a new one gets a new id');
});

test('when it began: a line that is quicker once is no news, another script three seconds later is', () => {
  const state = createState({ wall: () => WALL }), began = (id, ago) => { state.put(id, 'script', { now: 100, began: 100 - ago, programs: [program('sound', { since: 100 - ago })] }); return [state.get().began, state.programs().find((p) => p.name === 'sound').since]; };
  const first = new Date(WALL - 10_000).toISOString(), second = new Date(WALL - 7000).toISOString();
  assert.deepEqual(began('a', 10), [first, first]);
  assert.deepEqual(began('a', 9), [first, first]);
  assert.deepEqual(began('b', 7), [second, second]);
});

test('the small starter only knows whether there is a window: what the script said stands until there is none', () => {
  const state = createState({ wall: () => WALL });
  state.put('a', 'script', { now: 1, began: 1, programs: [program('sound')] });
  const starter = (window, alive) => { state.put('5', 'starter', { now: 1, window, startsWithWindows: true, programs: [] }, alive); return [state.window(), state.programs().find((p) => p.name === 'sound').state, state.get().startsWithWindows]; };
  assert.deepEqual(starter('open', true), ['open', 'running', true]);
  assert.deepEqual(starter('hangs', false), ['hangs', 'running', true]);
  assert.deepEqual(starter('C:/x', true), [null, 'running', true]);
  assert.deepEqual(starter('none', true), ['none', 'running', true], 'while the script speaks itself, it knows better');
  assert.deepEqual(starter('none', false), ['none', 'stopped', true]);
  assert.equal(state.saidBy(), 'a');
});
