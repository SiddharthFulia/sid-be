import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import game, { MAPS, WHOLE, CRACKING, GONE, RETURNS } from '../../services/rooms/shared/games/thin-floor.js';
import { TPS, ticks } from '../../services/rooms/shared/protocol.js';
import { Track } from '../../services/rooms/shared/track.js';

const { RUN, WIND, COOL, STUN, SLOT, CRACK } = game.look;
const picture = (s) => { const w = new Writer(); game.write(s, w); return w.bytes().slice(); };
const still = { x: 0, y: 0, b: 0, hit: 0, seen: 0 };

/** A whole match of computer players. `each(s, step)` may replace the state. */
function play(map, levels, seed, { rounds = 1, each } = {}) {
  let s = game.create({ options: { map, rounds }, seats: levels.length, seed }), n = 0;
  const tracks = levels.map(() => new Track(game.input.neutral)), minds = levels.map((level, i) => ({ level, rand: seed * 31 + i }));
  while (!game.over(s)) {
    if (n % 8 === 0) levels.forEach((level, i) => tracks[i].push(n, game.bot(s, i, minds[i])));
    game.step(s, tracks.map((t) => t.take(n)));
    n++;
    s = each?.(s, n) || s;
    assert.ok(n < TPS * 100 * rounds, 'a round ends');
  }
  return { s, n, result: game.over(s) };
}
/** Two players on the harbour after the start, one step before they may move. */
function start(map = 'harbour', seats = 2) {
  const s = game.create({ options: { map, rounds: 1 }, seats, seed: 1 });
  while (s.t < s.go) game.step(s, Array(seats).fill(still));
  return s;
}
const put = (s, seat, tile, dx = 0, dz = 0) => {
  const [x, z] = game.middleOf(game.floorOf(s.map, s.people.length), tile, s.t);
  Object.assign(s.people[seat], { x: x + dx, y: 0, z: z + dz, vx: 0, vy: 0, vz: 0, ground: 1, late: 0 });
};
const run = (s, steps, ...inputs) => { for (let i = 0; i < steps; i++) game.step(s, inputs.map((input, seat) => ({ ...still, ...input, hit: i ? 0 : input?.hit ?? 0, seat }))); };

test('the same inputs give the same match, bit by bit, also when it is saved and read again on the way', () => {
  for (const map of MAPS) {
    const rows = [[], []];
    play(map, [1, 2, 3], 5, { rounds: 3, each: (s, n) => { if (n % 50 === 0) rows[0].push(JSON.stringify(s)); } });
    play(map, [1, 2, 3], 5, { rounds: 3, each: (s, n) => { if (n % 50 === 0) rows[1].push(JSON.stringify(s)); if (n % 333 === 0) return JSON.parse(JSON.stringify(s)); } });
    assert.ok(rows[0].length > 50);
    assert.deepEqual(rows[0], rows[1]);
  }
});

test('a picture says enough to go on with', () => {
  for (const map of MAPS) {
    const off = [];
    play(map, [2, 3, 1, 2], 9, {
      each(s, n) {
        if (n % 61) return;
        const real = JSON.parse(JSON.stringify(s)), page = game.read(new Reader(picture(s))), nobody = [null, null, null, null];
        assert.deepEqual([page.t, page.go, page.end, page.round, page.won, page.map, page.tile, page.grown], [s.t, s.go, s.end, s.round, s.won, s.map, s.tile, s.grown]);
        s.tile.forEach((kind, i) => { if (kind === CRACKING || kind === RETURNS) assert.ok(page.when[i] === s.when[i] || s.when[i] < s.t / SLOT, `tile ${i}: ${page.when[i]} for ${s.when[i]}`); });
        for (let i = 0; i < 36; i++) { game.step(real, nobody); game.step(page, nobody); }
        real.people.forEach((p, i) => { if (p.in && page.people[i].in) off.push(Math.hypot(p.x - page.people[i].x, p.y - page.people[i].y, p.z - page.people[i].z)); });
      },
    });
    assert.ok(off.length > 30);
    assert.ok(off.filter((d) => d < 0.03).length / off.length > 0.95, `${map}: ${off.filter((d) => d >= 0.03).length} of ${off.length}`);
  }
});

test('rubbish is not an input', () => {
  const read = (...bytes) => game.input.read(new Reader(Uint8Array.from(bytes)));
  assert.deepEqual(read(127, 129, 3), { x: 127, y: -127, b: 3 });
  for (const bad of [[], [1], [1, 2], [1, 2, 3, 4], [1, 2, 4], [1, 2, 255], [128, 0, 0], [0, 128, 0]]) assert.equal(read(...bad), null);
});

test('a tile that was stepped on falls a moment later, and nobody runs faster than allowed', () => {
  const s = start(), floor = game.floorOf('harbour', 2), at = s.people[0].start;
  run(s, 2, {}, {});
  assert.equal(s.tile[at], CRACKING);
  run(s, CRACK * SLOT + SLOT, {}, {});
  assert.equal(s.tile[at], GONE);
  run(s, 30, {}, {});
  assert.ok(s.people[0].y < -0.1 && s.people[0].in);
  const t = start('clockwork'), p = t.people[0];
  let fastest = 0;
  for (let i = 0; i < 80; i++) { const x = p.x, z = p.z; run(t, 1, { x: 127, y: 127 }, {}); if (p.y === 0) fastest = Math.max(fastest, Math.hypot(p.x - x, p.z - z) * TPS); }
  assert.ok(fastest < RUN + 1.6, String(fastest));
  assert.equal(floor.tiles.length, s.tile.length);
});

test('a jump still works a moment after the edge and a moment before the ground', () => {
  const jumps = (wait) => {
    const s = start(), floor = game.floorOf('harbour', 2), tile = floor.tiles.findIndex((t) => t.level === 0 && !floor.tiles.some((o) => o.level === 0 && Math.abs(o.z - t.z) < 0.1 && o.x > t.x));
    put(s, 0, tile);
    let left = 0;
    while (s.people[0].ground) run(s, 1, { x: 127 }, {});
    for (; left < wait; left++) run(s, 1, { x: 127 }, {});
    run(s, 1, { x: 127, b: 1, hit: 1 }, {});
    return s.people[0].vy > 5;
  };
  assert.deepEqual([jumps(0), jumps(10), jumps(20)], [true, true, false]);
  const lands = (early) => {
    const s = start(), p = s.people[0];
    p.y = 0.6; p.ground = 0;
    let n = 0;
    const probe = JSON.parse(JSON.stringify(s));
    while (!probe.people[0].ground) { run(probe, 1, {}, {}); n++; }
    run(s, n - early, {}, {});
    run(s, early + 2, { b: 1, hit: 1 }, {});
    return p.vy > 5;
  };
  assert.deepEqual([lands(10), lands(25)], [true, false]);
});

test('a push winds up for everybody to see, then moves the one in front, and not the one who jumped away', () => {
  const meet = (away) => {
    const s = start(), tile = s.people[0].start;
    put(s, 0, tile);
    put(s, 1, tile, 0, 0.9);
    s.people[0].a = 0;
    run(s, 1, { b: 2, hit: 2 }, {});
    assert.equal(s.people[0].cool, COOL);
    run(s, WIND - 2, { b: 2 }, away ? { y: -127 } : {});
    assert.equal(s.people[1].stun, 0);
    run(s, 3, { b: 2 }, away ? { y: -127 } : {});
    return s.people[1];
  };
  const hit = meet(false);
  assert.ok(hit.vz > 5 && hit.vy > 1 && hit.stun > STUN - 4 && hit.by === 0);
  const gone = meet(true);
  assert.ok(gone.stun === 0 && gone.by === -1, 'whoever sees it and runs is not hit');
});

test('stones of the orchard come back once', () => {
  const s = start('orchard'), kinds = [];
  put(s, 1, 0);
  const at = s.people[0].start;
  for (let i = 0; i < ticks(9); i++) {
    if (s.people[0].y < 0 || s.tile[at] === WHOLE) put(s, 0, at);
    if (s.tile[at] >= GONE) { s.people[0].y = 3; s.people[0].vy = 0; }
    s.people[1].y = 3; s.people[1].vy = 0;
    run(s, 1, {}, {});
    if (kinds.at(-1) !== s.tile[at]) kinds.push(s.tile[at]);
  }
  assert.deepEqual(kinds, [CRACKING, RETURNS, WHOLE, CRACKING, GONE]);
});

test('somebody standing on a ring of the clockwork is carried along and stays on the tile', () => {
  const s = start('clockwork'), floor = game.floorOf('clockwork', 2), p = s.people[0], at = p.start;
  const [x0, z0] = [p.x, p.z];
  run(s, 60, {}, {});
  const [x, z] = game.middleOf(floor, at, s.t);
  assert.ok(Math.hypot(p.x - x, p.z - z) < 0.05 && Math.hypot(x - x0, z - z0) > 0.2);
});

test('everybody starts on a tile of their own, on all floors and for every number of players', () => {
  for (const map of MAPS) for (let seats = 2; seats <= 8; seats++) {
    const s = game.create({ options: { map, rounds: 3 }, seats, seed: 4 }), floor = game.floorOf(map, seats);
    assert.equal(new Set(s.people.map((p) => p.start)).size, seats);
    for (const p of s.people) assert.equal(floor.tiles[p.start].level, 0);
    assert.ok(floor.tiles.every((t) => t.falls > ticks(20) && t.falls < ticks(79)));
    run(s, game.look.READY + 20, ...Array(seats).fill({}));
    assert.ok(s.people.every((p) => p.ground && p.y === 0), `${map} ${seats}`);
  }
});

test('a round ends within ninety seconds, also when nobody can fall off a tile they stood on', () => {
  for (const map of MAPS) {
    const s = start(map);
    // Two who never touch the ground: only the clock can end it.
    while (!s.end && s.t - s.go < ticks(90)) { for (const p of s.people) if (s.tile.some((k) => k < GONE)) { p.y = 2; p.vy = 0; } run(s, 1, {}, {}); }
    assert.ok(s.end && s.t - s.go < ticks(84), `${map} after ${(s.t - s.go) / TPS} s`);
  }
});

test('whoever wins a round stands on a tile and cheers, also when they were falling already', () => {
  let falling = 0;
  for (let i = 0; i < 60; i++) {
    let was = 0;
    const { s } = play(MAPS[i % 3], [2, 3, 1, 2].slice(0, 2 + (i % 3)), 900 + i, { each(s) { if (s.end && !was) { was = 1; if (s.won >= 0 && s.people[s.won].stun > 30) falling++; } } });
    if (s.won < 0) continue;
    const p = s.people[s.won];
    assert.ok(p.in && p.ground && p.place === 1, `${s.map} ${i}: ${JSON.stringify(p)}`);
  }
  assert.ok(falling > 5, String(falling));
});

test('rounds, wins and places: a match ends when nobody can catch up, and leaving counts as falling', () => {
  const { s, result } = play('harbour', [1, 1, 1, 1], 3, { rounds: 5 });
  assert.deepEqual(result.places.map((p) => p.seat).sort(), [0, 1, 2, 3]);
  assert.equal(result.places[0].place, 1);
  assert.ok(result.places.every((p, i, all) => !i || p.score <= all[i - 1].score));
  assert.equal(result.places[0].score, Math.max(...s.people.map((p) => p.wins)));
  const t = start('orchard', 3);
  game.leave(t, 1);
  assert.equal(game.over(t), null);
  game.leave(t, 2);
  assert.equal(game.over(t).places[0].seat, 0);
  assert.equal(game.over(t).note, 'The others left');
});

test('two hundred matches of computer players end with numbers that make sense, and level one wins least', () => {
  const wins = [0, 0, 0, 0];
  let seconds = 0;
  for (let i = 0; i < 200; i++) {
    const levels = [[1, 2, 3], [3, 1, 2], [2, 3, 1]][i % 3], { s, n, result } = play(MAPS[i % 3], levels, 500 + i);
    for (const p of s.people) assert.ok(Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz + p.a));
    assert.equal(result.places.length, 3);
    const first = result.places.filter((p) => p.place === 1);
    if (first.length === 1) wins[levels[first[0].seat]]++;
    seconds += n / TPS;
  }
  assert.ok(wins[1] < wins[2] && wins[1] < wins[3], wins.join(' '));
  assert.ok(seconds / 200 > 15 && seconds / 200 < 60, String(seconds / 200));
});
