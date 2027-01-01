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
  cases: [
    { name: 'One lamp at the right end', in: { working: 1 } },
    { name: 'One lamp further left', in: { working: 16 } },
    { name: 'Only the lamp 1 is broken', in: { working: 14 } },
    { name: 'Every second lamp works', in: { working: 42 } },
    { name: 'Two lamps far apart', in: { working: 33 } },
    { name: 'All six lamps work', in: { working: 63 } },
    { name: 'A gap in the middle', in: { working: 51 } },
    { name: 'Four lamps far to the left', in: { working: 3840 } },
  ],
  large: [1000, 1000000, 1000000000],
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
