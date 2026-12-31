import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import game, { FREE, GAP, HIGH, JUMP, LEFT, LOW, RIGHT, SLIDE, WALL, courseOf } from '../../services/rooms/shared/games/marigold-mile.js';
import { Track } from '../../services/rooms/shared/track.js';

const { LENGTH } = game.look, still = { b: 0, hit: 0, seen: 0 };
const picture = (s) => { const w = new Writer(); game.write(s, w); return w.bytes().slice(); };
const start = (seats = 1, seed = 3) => game.create({ options: {}, seats, seed });
const step = (s, ...hits) => game.step(s, s.runners.map((_, i) => ({ ...still, hit: hits[i] || 0 })));
/** One runner just before the first row with this in a lane, at full speed. */
function before(kind, metres = 0.05) {
  for (let seed = 1; ; seed++) {
    const { rows } = courseOf(seed), at = rows.findIndex((row) => row.lanes.includes(kind));
    if (at < 0) continue;
    const s = start(1, seed), r = s.runners[0];
    Object.assign(r, { d: rows[at].d - metres, v: 9, lane: rows[at].lanes.indexOf(kind), at, gust: 99 });
    return { s, r, row: rows[at] };
  }
}
/** Somebody who makes no mistakes, but sees only the next row and has a hand like anybody: one press in a tenth of a second. */
function perfect(s, seat, hand) {
  const r = s.runners[seat], row = courseOf(s.seed).rows[r.at];
  if (!row || r.time || s.n < (hand.free || 0)) return 0;
  const press = (b) => { hand.free = s.n + 13; return b; };
  const order = [0, 1, 2].filter((l) => row.lanes[l] !== WALL).sort((a, b) => Math.abs(a - r.lane) - Math.abs(b - r.lane) || row.lanes[a] - row.lanes[b]);
  if (order[0] !== r.lane) return press(order[0] > r.lane ? RIGHT : LEFT);
  const what = row.lanes[r.lane], time = (row.d - r.d) / Math.max(r.v, 4);
  if (what === FREE || hand.at === r.at || time > (what === GAP ? 0.12 : 0.28)) return 0;
  hand.at = r.at;
  return press(what === HIGH ? SLIDE : JUMP);
}
function race(levels, seed, each) {
  const s = start(levels.length, seed), minds = levels.map((level, i) => ({ level, rand: seed * 97 + i })), tracks = levels.map(() => new Track(game.input.neutral));
  let n = 0;
  while (!game.over(s)) {
    n++;
    if (n % 8 === 0) minds.forEach((mind, i) => tracks[i].push(n, { ...game.bot(s, i, mind), seen: 0 }));
    game.step(s, tracks.map((t) => t.take(n)));
    each?.(s, n, tracks);
    assert.ok(n < 128 * 130, 'it ends');
  }
  return { s, seconds: n / 128, result: game.over(s) };
}

test('every course can be run without a mistake, seeing only the next row', () => {
  for (let seed = 0; seed < 400; seed++) {
    const s = start(1, seed * 7919), hand = {};
    while (!game.over(s)) step(s, perfect(s, 0, hand));
    assert.equal(s.runners[0].hits, 0, `seed ${seed * 7919}`);
    assert.ok(s.runners[0].time > 57000 && s.runners[0].time < 68000, `${s.runners[0].time}`);
  }
});

test('a course is the same for the same seed, has a way through every row, and room between the rows', () => {
  assert.notDeepEqual(courseOf(1), courseOf(2));
  for (let seed = 0; seed < 300; seed++) {
    const { rows, gusts } = courseOf(seed);
    assert.ok(rows.length < 255 && gusts.length < 255);
    rows.forEach((row, i) => {
      assert.ok(row.lanes.some((what) => what !== WALL));
      assert.ok(i === 0 || row.d - rows[i - 1].end > 6.5);
    });
    assert.ok(gusts.every((g, i) => i === 0 || g.d > gusts[i - 1].d));
    assert.ok(gusts.every((g) => g.d > 0 && g.d < LENGTH));
    assert.ok(rows.at(-1).end < LENGTH - 2);
  }
});

test('jump over what is low, slide under what hangs, and nothing else helps', () => {
  for (const [kind, right, wrong] of [[LOW, JUMP, SLIDE], [HIGH, SLIDE, JUMP]]) {
    for (const [press, hits] of [[right, 0], [wrong, 1], [0, 1]]) {
      const { s, r } = before(kind, 2);
      step(s, press);
      for (let i = 0; i < 60; i++) step(s);
      assert.equal(r.hits, hits, `${kind} with ${press}`);
      if (hits) assert.equal(r.by, kind);
    }
  }
});

test('a wall throws nobody back: they stumble into a lane that is open', () => {
  const { s, r, row } = before(WALL);
  for (let i = 0; i < 5; i++) step(s);
  assert.deepEqual([r.hits, r.by], [1, WALL]);
  assert.notEqual(row.lanes[r.lane], WALL);
  const { d } = r;
  for (let i = 0; i < 64; i++) step(s);
  assert.ok(r.d > d + 1.5);
});

test('a press at the last moment gets around a wall, and beside a wall nobody runs into it', () => {
  const { s, r, row } = before(WALL, 0.08), open = row.lanes.findIndex((what, l) => what === FREE && Math.abs(l - r.lane) === 1);
  assert.ok(open >= 0);
  const wall = r.lane;
  step(s, open > wall ? RIGHT : LEFT);
  for (let i = 0; i < 6; i++) step(s);
  assert.equal(r.hits, 0);
  step(s, open > wall ? LEFT : RIGHT);
  assert.deepEqual([r.lane, r.bumps, r.hits], [open, 1, 0]);
  while (r.d < row.end + 0.1) step(s);
  step(s, open > wall ? LEFT : RIGHT);
  assert.deepEqual([r.lane, r.bumps], [wall, 1]);
});

test('who misses the edge of a roof is thrown up on the next one', () => {
  const { s, r, row } = before(GAP);
  while (!r.hits) step(s);
  assert.equal(r.by, GAP);
  while (r.y > 0 || r.vy > 0) step(s);
  assert.ok(r.d > row.end - 0.4, `${row.end - r.d} m short`);
  assert.equal(r.hits, 1);
});

test('a jump pressed just before the landing is not lost, a slide in the air brings one down', () => {
  const s = start(), r = s.runners[0];
  step(s, JUMP);
  while (r.vy > -6) step(s);
  step(s, JUMP);
  assert.equal(r.jumps, 1);
  let ground = 0;
  while (r.jumps < 2) { step(s); if (r.y <= 0) ground++; }
  assert.ok(ground <= 1, 'the next jump begins at once');
  step(s, SLIDE);
  let n = 0;
  while (r.y > 0) { step(s); n++; }
  step(s);
  assert.ok(n < 20 && r.slide > s.n);
});

test('a mistake costs about half a second', () => {
  const seconds = [LOW, HIGH, WALL, GAP].map((kind) => {
    const time = (miss) => {
      const s = start(1, 11), hand = {}, { rows } = courseOf(11), at = rows.findIndex((row, i) => i > 8 && row.lanes.includes(kind));
      while (!game.over(s)) {
        const r = s.runners[0];
        if (miss && r.at === at && !r.hits) { if (rows[at].d - r.d < 3) r.lane = rows[at].lanes.indexOf(kind); step(s); } else step(s, perfect(s, 0, hand));
      }
      assert.equal(s.runners[0].hits, miss ? 1 : 0);
      return s.runners[0].time / 1000;
    };
    return time(true) - time(false);
  });
  for (const cost of seconds) assert.ok(cost > 0.25 && cost < 0.8, `${seconds.map((x) => x.toFixed(2))}`);
});

test('close behind somebody there is less wind, but a better runner still wins', () => {
  const s = start(2), [a, b] = s.runners;
  Object.assign(a, { d: 10, lane: 1 }); Object.assign(b, { d: 14, lane: 1 });
  assert.deepEqual([game.lee(s, 0), game.lee(s, 1)], [1, 0]);
  b.lane = 2;
  assert.equal(game.lee(s, 0), 0);
  b.d = 200;
  assert.equal(game.lee(s, 0), 1);
  const wins = [0, 0, 0, 0];
  for (let i = 0; i < 20; i++) {
    const levels = i & 1 ? [1, 3, 1, 2] : [2, 1, 3, 1];
    race(levels, 60 + i).result.places.forEach((p) => { if (p.place === 1) wins[levels[p.seat]]++; });
  }
  assert.ok(wins[3] >= 16 && wins[1] <= 1, `${wins}`);
});

test('the first one in ends the race for all soon, also for somebody who does nothing', () => {
  const s = start(3), hand = {};
  let first = 0;
  while (!game.over(s)) { step(s, perfect(s, 0, hand)); if (!first && s.runners[0].time) first = s.n; }
  assert.ok(s.n - first <= game.look.LAST_CALL);
  const { places, note } = game.over(s);
  assert.equal(places[0].place, 1);
  assert.match(places[0].text, /^\d\d\.\d\d s$/);
  assert.match(places[1].text, /^\d{3} m$/);
  assert.equal(note, `{0} was in after ${places[0].text}`);
  assert.deepEqual(places.slice(1).map((p) => p.place).sort(), [2, 3]);
  const idle = start(2);
  while (!game.over(idle)) step(idle);
  assert.ok(idle.n < 128 * 115, `${idle.n / 128} s`);
});

test('who leaves comes last, and the others run on', () => {
  const s = start(3);
  for (let i = 0; i < 500; i++) step(s);
  s.runners[2].d += 50;
  game.leave(s, 2);
  while (!game.over(s)) step(s);
  const places = game.over(s).places.map((p) => p.place);
  assert.equal(places[2], 3);
  assert.equal(Math.min(...places), 1);
});

test('the page works out its own runner exactly enough, 50 steps ahead', () => {
  const waiting = [];
  let compared = 0, most = 0, other = 0;
  race([2, 1, 3, 2], 9, (s, n, tracks) => {
    for (const w of waiting) game.step(w.state, [{ ...tracks[0].now }, null, null, null]);
    while (waiting[0]?.n === n) {
      const mine = waiting.shift().state.runners[0], real = s.runners[0];
      compared++;
      most = Math.max(most, Math.abs(mine.d - real.d));
      if (mine.lane !== real.lane || mine.hits !== real.hits || mine.jumps !== real.jumps) other++;
    }
    if (n % 40 === 0) waiting.push({ n: n + 50, state: game.read(new Reader(picture(s))) });
  });
  assert.ok(compared > 180);
  assert.ok(most < 0.25, `${most} m`);
  assert.ok(other <= 1, `${other} of ${compared}`);
});
