// What every live game has to keep to, whichever it is (section "A game" of services/rooms/README.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Reader, Writer } from '../../services/rooms/shared/codec.js';
import { GAMES, cleanOptions } from '../../services/rooms/shared/games/list.js';
import { REWIND } from '../../services/rooms/shared/protocol.js';
import { Track } from '../../services/rooms/shared/track.js';

const DIR = new URL('../../services/rooms/shared/games/', import.meta.url);
const live = Object.entries(GAMES).filter(([id, g]) => g.kind === 'live' && fs.existsSync(new URL(`${id}.js`, DIR)));
const dice = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const numbers = (v, at = 's') => {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${at} is ${v}`);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) numbers(v[k], `${at}.${k}`);
};

/** Refuses what doesn't fit into its place on the wire: a page would get another number without a word. */
class Strict extends Writer {
  fits(v, least, most) { assert.ok(v >= least && v <= most, `${v} does not fit between ${least} and ${most}, at byte ${this.n}`); }
  u8(v) { this.fits(v, 0, 255.99); return super.u8(v); }
  i8(v) { this.fits(v, -128, 127); return super.i8(v); }
  u16(v) { this.fits(v, 0, 65535); return super.u16(v); }
  i16(v) { this.fits(v, -32768, 32767); return super.i16(v); }
  fix(v, scale) { this.fits(v * scale, -32767.5, 32767.5); return super.fix(v, scale); }
}
// Written coarser on purpose, or only while they count: [field, how far off it may be].
const COARSE = {
  'glass-hockey': [[/\.held$/, 4]],
  'ribbon-arena': [[/\.(calm|back)$/, Infinity], [/\.lights\.\d+$/, 0.13]],
  'thin-floor': [[/\.when\.\d+$/, Infinity]],
  'row-rush': [[/\.(seed|ground)$/, Infinity]],   // a page isn't told which pieces come later
};
/** The numbers of a match beside those a page read from its picture. An angle may come back a whole turn away. */
function same(a, b, at, coarse = []) {
  if (typeof a === 'number') {
    const off = Math.abs(a - b), most = coarse.find(([field]) => field.test(at))?.[1] ?? 0.011;
    assert.ok(off <= most || Math.abs(off - 2 * Math.PI) < 0.011, `${at} is ${a}, the page has ${b}`);
  } else if (a && typeof a === 'object') for (const k of Object.keys(a)) if (b && k in b && k !== 'rand') same(a[k], b[k], `${at}.${k}`, coarse);
}

for (const [id, info] of live) {
  const { default: game } = await import(new URL(`${id}.js`, DIR));
  const picture = (s) => { const w = new Strict(); game.write(s, w); return w.bytes().slice(); };
  const start = (seats, seed, pick = 0) => game.create({ options: Object.fromEntries(Object.entries(info.options).map(([k, v]) => [k, v[pick % v.length]])), seats, seed });

  // Bytes a stranger could send become inputs through the game's own door, for some steps each.
  function script(seats, seed, steps) {
    const r = dice(seed), out = [];
    for (let n = 1; n < steps; n += 1 + Math.floor(r() * 12)) {
      const size = new Writer(64);
      game.input.write(game.input.neutral, size);
      const input = game.input.read(new Reader(Uint8Array.from({ length: size.n }, () => r() * 256)));
      if (input) out.push({ tick: n, seat: Math.floor(r() * seats), input: { ...input, seen: Math.floor(r() * (REWIND + 1)) } });
    }
    return out;
  }
  function run(s, inputs, seats, steps, { each, chunk = 1 } = {}) {
    const tracks = Array.from({ length: seats }, () => new Track(game.input.neutral));
    let k = 0;
    // However many steps the loop catches up at once, an input is used at its own step.
    for (let from = 1; from <= steps; from += chunk) {
      for (; k < inputs.length && inputs[k].tick < from + chunk; k++) tracks[inputs[k].seat].push(inputs[k].tick, inputs[k].input);
      for (let n = from; n < from + chunk && n <= steps; n++) { game.step(s, tracks.map((t) => t.take(n))); each?.(s, n); }
    }
    return s;
  }

  test(`${id}: the same inputs give the same match, bit by bit, however the loop is woken`, () => {
    for (const seats of info.seats) {
      const inputs = script(seats, 11 + seats, 4000);
      const a = JSON.stringify(run(start(seats, 5), inputs, seats, 4000));
      assert.equal(JSON.stringify(run(start(seats, 5), inputs, seats, 4000, { chunk: 7 })), a);
      assert.equal(JSON.stringify(run(start(seats, 5), inputs, seats, 4000, { chunk: 32 })), a);
    }
  });

  test(`${id}: goes on the same after it was written down and read again`, () => {
    const seats = info.seats[0], inputs = script(seats, 3, 3000);
    let s = start(seats, 8), t = start(seats, 8);
    run(s, inputs, seats, 3000);
    const tracks = Array.from({ length: seats }, () => new Track(game.input.neutral));
    for (const i of inputs) tracks[i.seat].push(i.tick, i.input);
    for (let n = 1; n <= 3000; n++) { if (n % 500 === 0) t = JSON.parse(JSON.stringify(t)); game.step(t, tracks.map((x) => x.take(n))); }
    assert.equal(JSON.stringify(t), JSON.stringify(s));
  });

  test(`${id}: any input at all leaves numbers behind, and a picture can be read and stepped on`, () => {
    for (const seats of info.seats) {
      const s = start(seats, 21, seats);
      let largest = 0;
      run(s, script(seats, 77, 6000), seats, 6000, { each: (now, n) => {
        if (n % 200) return;
        numbers(now);
        const bytes = picture(now), copy = game.read(new Reader(bytes));
        largest = Math.max(largest, bytes.length);
        for (let i = 0; i < 40; i++) game.step(copy, Array(seats).fill(null));
        numbers(copy);
      } });
      assert.ok(largest < 8192, `${largest} bytes`);
    }
  });

  test(`${id}: a page reads what the server wrote, at every number of players`, () => {
    for (const seats of info.seats) {
      const s = start(seats, 9 + seats, seats), minds = Array.from({ length: seats }, (_, i) => ({ level: 1 + (i % 3), rand: seats * 10 + i })), tracks = minds.map(() => new Track(game.input.neutral));
      for (let n = 1; n < 5000 && !game.over(s); n++) {
        if (n % 8 === 0) minds.forEach((m, i) => tracks[i].push(n, { ...game.bot(s, i, m), seen: 0 }));
        game.step(s, tracks.map((t) => t.take(n)));
        if (n % 37 === 1) same(s, game.read(new Reader(picture(s))), `${seats} players, step ${n}: s`, COARSE[id]);
      }
    }
  });

  test(`${id}: rubbish is refused or made harmless`, () => {
    const r = dice(13);
    for (let i = 0; i < 2000; i++) {
      const bytes = Uint8Array.from({ length: Math.floor(r() * 12) }, () => r() * 256);
      let input = null;
      try { input = game.input.read(new Reader(bytes)); } catch (err) { assert.ok(err instanceof RangeError); }
      if (input) numbers(input);
    }
  });

  test(`${id}: computer players bring every match to an end, with everybody in a place`, () => {
    const wins = {};
    for (let round = 0; round < 6; round++) {
      const seats = info.seats[round % info.seats.length], s = start(seats, round * 31 + 1, 1);
      const minds = Array.from({ length: seats }, (_, i) => ({ level: 1 + ((i + round) % 3), rand: round * 100 + i }));
      const tracks = minds.map(() => new Track(game.input.neutral));
      let n = 0, result = null;
      while (!(result = game.over(s))) {
        n++;
        assert.ok(n < 128 * 60 * 20, 'a match of more than 20 minutes');
        if (n % 8 === 0) minds.forEach((m, i) => tracks[i].push(n, { ...game.bot(s, i, m), seen: 0 }));
        game.step(s, tracks.map((t) => t.take(n)));
      }
      assert.deepEqual(result.places.map((p) => p.seat).sort(), Array.from({ length: seats }, (_, i) => i));
      assert.ok(result.places.some((p) => p.place === 1));
      assert.equal(typeof result.note, 'string');
      numbers(result);
      const w = minds[result.places.find((p) => p.place === 1).seat].level;
      wins[w] = (wins[w] || 0) + 1;
    }
  });

  test(`${id}: somebody leaves and somebody comes in the middle`, () => {
    const seats = info.seats[0], s = start(seats, 4), idle = Array.from({ length: seats }, () => ({ ...game.input.neutral, hit: 0, seen: 0 }));
    for (let n = 1; n < 2000; n++) {
      if (n === 300) game.leave(s, 0);
      if (n === 900 && info.late) game.join(s, 0);
      game.step(s, idle);
    }
    numbers(s);
    picture(s);
  });
}

test('the options of a host are cleaned', () => {
  assert.deepEqual(cleanOptions('ribbon-arena', { minutes: 5, more: 1 }), { minutes: 5 });
  assert.deepEqual(cleanOptions('ribbon-arena', { minutes: 1e9 }), { minutes: 3 });
  assert.deepEqual(cleanOptions('ribbon-arena', null), { minutes: 3 });
});

test('Ribbon Arena: a page that plays ahead sees that its own ribbon is still safe', async () => {
  const { default: game } = await import(new URL('ribbon-arena.js', DIR));
  const s = game.create({ options: cleanOptions('ribbon-arena', {}), seats: 2, seed: 4 }), still = Array(2).fill({ ...game.input.neutral, hit: 0 });
  game.step(s, still);
  const w = new Writer(20_000);
  game.write(s, w);
  const page = game.read(new Reader(w.bytes()));
  for (let i = 0; i < 40; i++) { game.step(s, still); game.step(page, [still[0], null]); }
  assert.ok(s.ribbons[0].calm && page.ribbons[0].calm);
});
