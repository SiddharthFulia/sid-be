// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'firstDark',
    takes: { dark: { type: 'bool[]', label: 'Is this lamp dark?', least: 0, upTo: 100000, most: 10 } },
    gives: 'int',
    valid: ({ dark }) => dark.some((d, i) => i && !d && dark[i - 1]) ? 'Is this lamp dark?: behind a dark lamp no lamp can burn, so no false may come after a true.' : undefined,
  },
  examples: [
    { in: { dark: [false, false, false, false, true, true, true, true] }, out: 4, why: 'Lamps 0 to 3 burn, lamps 4 to 7 are dark. The break is just before lamp 4.' },
    { in: { dark: [false, false, false, false, false] }, out: 5, why: 'All five lamps burn. The answer is 5, the place just behind the last one.' },
    { in: { dark: [true, true, true] }, out: 0, why: 'Even the first lamp is dark, so the break is right at the start.' },
  ],
  hidden: [
    { name: 'No lamps', in: { dark: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One lamp, burning', in: { dark: [false] }, breaks: 'Code that takes the last lamp for a dark one without looking.', catches: ['Takes the last lamp for a dark one without looking'] },
    { name: 'One lamp, dark', in: { dark: [true] }, breaks: 'Code that takes the first lamp for a burning one without looking.', catches: ['Takes the first lamp for a burning one without looking'] },
    { name: 'Only the last is dark', in: { dark: [false, false, false, false, false, false, true] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Only the first burns', in: { dark: [false, true, true, true, true, true] }, breaks: 'Code that stops at the first yes it happens to meet.', catches: ['Stops at the first yes it happens to meet'] },
    { name: 'Break in the middle of ten', in: { dark: [false, false, false, false, false, true, true, true, true, true] }, breaks: 'Code that stops at the first yes it happens to meet.', catches: ['Stops at the first yes it happens to meet'] },
    { name: 'All of nine burn', in: { dark: Array(9).fill(false) }, breaks: 'Code that takes the last lamp for a dark one without looking.', catches: ['Takes the last lamp for a dark one without looking'] },
    { name: 'All of ten are dark', in: { dark: Array(10).fill(true) }, breaks: 'Code that takes the first lamp for a burning one without looking, or that stops at the first yes it happens to meet.', catches: ['Stops at the first yes it happens to meet', 'Takes the first lamp for a burning one without looking'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that stops at the first yes it happens to meet.', catches: ['Stops at the first yes it happens to meet'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random: (r, n = r.int(0, 10)) => { const first = r.int(0, n); return { dark: range(0, n).map((i) => i >= first) } },
  worst: (n) => ({ dark: range(0, n).map((i) => i === n - 1) }),
  approaches: [{ code: { js: `
function firstDark(dark) {
  let lo = -1, hi = dark.length;              //@ begin
  while (hi - lo > 1) {
    const middle = (lo + hi) >> 1;
    if (dark[middle]) hi = middle;            //@ yes
    else lo = middle;                         //@ no
  }
  return hi;                                  //@ done
}
` } }],
}
