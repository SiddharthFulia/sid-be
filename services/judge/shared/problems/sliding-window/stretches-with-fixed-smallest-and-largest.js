// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['arrays'],
  call: {
    name: 'countPassages',
    takes: {
      notes: { type: 'int[]', label: 'Notes', min: 1, max: 100, least: 1, upTo: 100000, most: 10 },
      low: { type: 'int', label: 'Lowest note', min: 1, max: 100 },
      high: { type: 'int', label: 'Highest note', min: 1, max: 100 },
    },
    gives: 'long',
    valid: ({ low, high }) => (low > high ? 'Lowest note: it may not be above the highest one.' : undefined),
  },
  examples: [
    { in: { notes: [4, 2, 6, 3, 2, 8, 6, 5, 2], low: 2, high: 6 }, out: 8, why: 'Seven lie in front of the 8: from place 0 or 1 up to 2, 3 or 4, and from 2 up to 4. Behind the 8 only 6, 5, 2 has both. No passage may hold the 8 itself.' },
    { in: { notes: [5, 5, 3, 5], low: 5, high: 5 }, out: 4, why: 'Lowest and highest are the same, so only 5s are allowed: three single ones and the pair at the beginning.' },
    { in: { notes: [3, 9, 4, 7, 4], low: 3, high: 7 }, out: 0, why: 'Both notes occur, but the 9 always lies between them.' },
  ],
  cases: [
    { name: 'One note, the right one', in: { notes: [3], low: 3, high: 3 } },
    { name: 'One note, two wanted', in: { notes: [3], low: 3, high: 4 } },
    { name: 'All notes the same', in: { notes: [7, 7, 7, 7, 7], low: 7, high: 7 } },
    { name: 'The highest never comes', in: { notes: [2, 3, 2, 4], low: 2, high: 5 } },
    { name: 'High before low', in: { notes: [9, 5, 5, 1], low: 1, high: 9 } },
    { name: 'A low note cuts it', in: { notes: [4, 8, 1, 8, 4], low: 4, high: 8 } },
    { name: 'Forbidden at both ends', in: { notes: [1, 3, 5, 3, 9], low: 3, high: 5 } },
    { name: 'Neighbouring values', in: { notes: [1, 2, 1, 2, 2, 1], low: 1, high: 2 } },
    { name: 'Everything is allowed', in: { notes: [50, 1, 100, 99], low: 1, high: 100 } },
    { name: 'One note is both', in: { notes: [1, 1, 1], low: 1, high: 1 } },
  ],
  large: [1000, 20000, 100000],
  random(r, n = r.int(1, 10)) {
    if (n > 10) return { notes: r.list(n, () => (r.chance(0.0005) ? r.pick([4, 97]) : r.int(5, 96))), low: 5, high: 96 }
    const low = r.int(1, 4), high = low + r.int(0, 3)
    return { notes: r.list(n, () => (r.chance(0.12) ? r.int(1, 9) : r.pick([low, high, r.int(low, high)]))), low, high }
  },
  worst: (n) => ({ notes: Array.from({ length: n }, (_, i) => (i % 2 ? 60 : 10)), low: 10, high: 60 }),
  approaches: [{ code: { js: `
function countPassages(notes, low, high) {
  let lastLow = -1, lastHigh = -1, wrong = -1, count = 0;
  for (let end = 0; end < notes.length; end++) {
    const note = notes[end];
    if (note < low || note > high) wrong = end;            //@ wrong
    if (note === low) lastLow = end;                       //@ low
    if (note === high) lastHigh = end;                     //@ high
    const from = Math.min(lastLow, lastHigh);
    count += Math.max(0, from - wrong);                    //@ add
  }
  return count;                                            //@ end
}
` } }],
}
