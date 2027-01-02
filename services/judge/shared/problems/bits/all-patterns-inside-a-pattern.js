// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const bitsOf = (x, width) => [...x.toString(2).padStart(width, '0')].map(Number)
const worthOf = (width) => range(0, width).map((c) => 2 ** (width - 1 - c))
const lampsOf = (x) => { const row = bitsOf(x, 31); return worthOf(31).filter((_, c) => row[c]) }
const onesOf = (x) => lampsOf(x).length
export default {
  level: 'easy',
  sections: ['backtracking', 'dp-advanced'],
  call: {
    name: 'allSignals',
    takes: { working: { type: 'int', label: 'Working lamps', min: 0, max: 1000000000, most: 63 } },
    gives: 'int[]',
    valid: ({ working }) => (onesOf(working) > 14 ? `Working lamps: at most 14 lamps may work, and in this number it would be ${onesOf(working)}.` : undefined),
  },
  examples: [
    { in: { working: 38 }, out: [38, 36, 34, 32, 6, 4, 2, 0], why: '38 is 32 + 4 + 2. Each of these three lamps can be on or off, and that makes 2 · 2 · 2 = 8 signals.' },
    { in: { working: 5 }, out: [5, 4, 1, 0], why: 'The lamps 4 and 1 work. 3 and 2 would need the lamp 2.' },
    { in: { working: 7 }, out: [7, 6, 5, 4, 3, 2, 1, 0], why: 'All three lamps work, so every number from 7 down to 0 can be shown.' },
    { in: { working: 0 }, out: [0], why: 'Nothing works any more. The mast stays dark, and that is the signal 0.' },
  ],
  hidden: [
    { name: 'One lamp at the right end', in: { working: 1 }, breaks: 'Code that forgets the dark mast.', catches: ['Forgets the dark mast', 'Returns the signals from small to large'] },
    { name: 'One lamp further left', in: { working: 16 }, breaks: 'Code that lists every number up to the largest signal.', catches: ['Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'Only the lamp 1 is broken', in: { working: 14 }, breaks: 'Code that puts out one lamp after the other.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'Every second lamp works', in: { working: 42 }, breaks: 'Code that returns the signals from small to large.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'Two lamps far apart', in: { working: 33 }, breaks: 'Code that lists every number up to the largest signal, or that puts out one lamp after the other.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'All six lamps work', in: { working: 63 }, breaks: 'Code that forgets the dark mast, or that returns the signals from small to large.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Returns the signals from small to large'] },
    { name: 'A gap in the middle', in: { working: 51 }, breaks: 'Code that lists every number up to the largest signal, or that puts out one lamp after the other.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'Four lamps far to the left', in: { working: 3840 }, breaks: 'Code that forgets the dark mast, or that returns the signals from small to large.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'The first 14 lamps work', in: { working: 16383 }, breaks: 'Code that puts out one lamp after the other. Here every number below 16,384 is a signal.', catches: ['Puts out one lamp after the other', 'Forgets the dark mast', 'Returns the signals from small to large'] },
    { name: 'Random, size 1,000,000,000', size: 1000000000, make: 'random', breaks: 'Ways that are right but too slow. “Test every number on the way down” runs out of time here in Python.', catches: ['test-every-number: python', 'Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'] },
    { name: 'Hardest, size 1,000,000,000', size: 1000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Test every number on the way down” runs out of time here in Python.', catches: ['test-every-number: python', 'Puts out one lamp after the other', 'Forgets the dark mast', 'Lists every number up to the largest signal', 'Returns the signals from small to large'], near: ['test-every-number: js, java, cpp'] },
  ],
  random(r, n) {
    if (!n) return { working: r.int(0, 63) }
    let working = r.int(Math.ceil(n / 2), n)
    while (onesOf(working) > 12) working -= r.pick(lampsOf(working).slice(1))
    return { working }
  },
  worst(n) {
    if (onesOf(n) > 12) return { working: n }
    const top = Math.floor(Math.log2(n)), places = Math.min(14, top), row = range(0, places).map((k) => top - 1 - Math.floor((k * top) / places))
    return { working: row.reduce((sum, place) => sum + 2 ** place, 0) }
  },
  approaches: [{ code: { js: `
function allSignals(working) {
  let signal = working;
  const found = [signal];                         //@ begin
  while (signal > 0) {
    const less = signal - 1;                      //@ less
    signal = less & working;                      //@ mask
    found.push(signal);                           //@ mask
  }
  return found;                                   //@ done
}
` } }],
}
