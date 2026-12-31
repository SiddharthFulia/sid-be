// A live game for the tests: figures on a line, a button that counts. `trouble` lets
// it stumble in the place of that name.
import { clamp, random } from '../../../services/rooms/shared/math.js';
import { DT, ticks } from '../../../services/rooms/shared/protocol.js';

const trip = (s, where) => { if (s.trouble === where && s.n > 40) throw new Error(`trouble in ${where}`); };

export default {
  id: 'test-live',
  create: ({ options, seats, seed }) => ({ n: 0, goal: options.goal, end: ticks(options.seconds), trouble: options.trouble, rand: seed | 0, x: Array(seats).fill(0), points: Array(seats).fill(0), seen: Array(seats).fill(0), here: Array(seats).fill(true) }),
  join(s, seat) { s.here[seat] = true; s.points[seat] = 0; },
  leave(s, seat) { s.here[seat] = false; },
  step(s, inputs) {
    s.n++;
    trip(s, 'step');
    if (s.trouble === 'hang' && s.n > 40) for (;;);
    inputs.forEach((input, i) => {
      if (!input || !s.here[i]) return;
      s.x[i] = clamp(s.x[i] + input.dir * 10 * DT, -100, 100);
      if (input.hit & 1) { s.points[i]++; s.seen[i] = input.seen; }
      if (s.trouble === 'out' && i === 1) s.points[i] = 100;
    });
  },
  over(s) {
    if (s.n < s.end && Math.max(...s.points) < s.goal) return null;
    return { places: s.points.map((score, seat) => ({ seat, score, place: 1 + s.points.filter((p) => p > score).length })), note: 'Counted.' };
  },
  isOut: (s, seat) => s.points[seat] === 100,
  write(s, w) { trip(s, 'write'); w.u16(s.n & 0xffff).u8(s.x.length); s.x.forEach((x, i) => w.fix(x, 300).u8(s.points[i]).u8(s.seen[i]).u8(s.here[i] ? 1 : 0)); },
  read(r) {
    const s = { n: r.u16(), x: [], points: [], seen: [], here: [] };
    for (let i = r.u8(); i; i--) { s.x.push(r.fix(300)); s.points.push(r.u8()); s.seen.push(r.u8()); s.here.push(r.u8() === 1); }
    return s;
  },
  input: {
    neutral: { dir: 0, b: 0 },
    write: (i, w) => w.i8(i.dir).u8(i.b),
    read: (r) => { const dir = r.i8(), b = r.u8(); return dir < -1 || dir > 1 || b > 1 ? null : { dir, b }; },
  },
  bot(s, seat, mind) { trip(s, 'bot'); return { dir: random(mind) < 0.5 ? -1 : 1, b: random(mind) < 0.1 * mind.level ? 1 : 0 }; },
};
