// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const L = 'abcdefghijklmnopqrstuvwxyz'
const fullRow = (got, drums, k) => typeof got === 'string' && got.length === drums ** k + k - 1 && [...got].every((c) => c >= 'a' && L.indexOf(c) < drums) && new Set(upTo(drums ** k).map((i) => got.slice(i, i + k))).size === drums ** k
const sizes = (most) => upTo(25).map((i) => { const drums = i + 2; let k = 1; while (k < 16 && drums ** (k + 1) <= most) k++; return { drums, k } }).filter(({ drums, k }) => drums ** k <= most)
export default {
  level: 'hard',
  sections: ['advanced-strings'],
  call: {
    name: 'drumExercise',
    takes: {
      drums: { type: 'int', label: 'Drums', min: 1, max: 26, most: 3 },
      k: { type: 'int', label: 'Strokes in a pattern', min: 1, max: 16, most: 3 },
    },
    gives: 'string',
    valid({ drums, k }) {
      if (drums ** k > 100000) return `${drums} drums and ${k} strokes make more than 100,000 patterns. Take fewer.`
    },
  },
  same: (got, want, { drums, k }) => fullRow(got, drums, k),
  examples: [
    { in: { drums: 2, k: 3 }, out: 'aaababbbaa', why: 'The patterns come up in this order: aaa, aab, aba, bab, abb, bbb, bba, baa. Each begins one stroke later than the one before it.' },
    { in: { drums: 3, k: 2 }, out: 'aabacbbcca', why: 'All nine patterns of two strokes: aa, ab, ba, ac, cb, bb, bc, cc and ca.' },
    { in: { drums: 3, k: 1 }, out: 'abc', why: 'A pattern is a single stroke here, so it is enough to play each drum once. Any other order is right as well.' },
  ],
  hidden: [
    { name: 'One drum and one stroke', in: { drums: 1, k: 1 }, breaks: 'Code that builds on the codes that are one shorter: with one stroke these are empty.' },
    { name: 'One drum only', in: { drums: 1, k: 16 }, breaks: 'Code that forgets that the row does not close to a ring.', catches: ['Forgets that the row does not close to a ring'] },
    { name: 'All 26 drums, single strokes', in: { drums: 26, k: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two drums, pairs', in: { drums: 2, k: 2 }, breaks: 'Code that hangs the patterns on in alphabetical order, overlapping where it can.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Hangs the patterns on in alphabetical order, overlapping where it can', 'Keeps a for last, but begins with the last drum'] },
    { name: 'Patterns of four strokes', in: { drums: 2, k: 4 }, breaks: 'Code that takes the first drum that fits and stops when none does.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Hangs the patterns on in alphabetical order, overlapping where it can', 'Keeps a for last, but begins with the last drum'] },
    { name: 'Patterns of five strokes', in: { drums: 2, k: 5 }, breaks: 'Code that keeps a for last, but begins with the last drum.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Hangs the patterns on in alphabetical order, overlapping where it can', 'Keeps a for last, but begins with the last drum'] },
    { name: 'Four drums, three strokes', in: { drums: 4, k: 3 }, breaks: 'Code that hangs the patterns on in alphabetical order, overlapping where it can.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Hangs the patterns on in alphabetical order, overlapping where it can', 'Keeps a for last, but begins with the last drum'] },
    { name: 'Five drums, pairs', in: { drums: 5, k: 2 }, breaks: 'Code that takes the first drum that fits and stops when none does.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Hangs the patterns on in alphabetical order, overlapping where it can', 'Keeps a for last, but begins with the last drum'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that keeps a for last, but begins with the last drum.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Hangs the patterns on in alphabetical order, overlapping where it can', 'Keeps a for last, but begins with the last drum'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that forgets that the row does not close to a ring, or that takes the first drum that fits and stops when none does.', catches: ['Takes the first drum that fits and stops when none does', 'Forgets that the row does not close to a ring', 'Keeps a for last, but begins with the last drum'] },
  ],
  random(r, n) {
    if (n === undefined) { const drums = r.int(1, 3); return { drums, k: r.int(1, drums === 3 ? 2 : 3) } }
    return r.pick(sizes(n))
  },
  worst: (n) => sizes(n).reduce((a, b) => (b.drums ** b.k > a.drums ** a.k ? b : a)),
  approaches: [{ code: { js: `
function drumExercise(drums, k) {
  const points = drums ** (k - 1);
  const left = Array(points).fill(drums);
  const row = Array(k - 1).fill('a');
  let point = 0;                               //@ begin
  while (left[point] > 0) {                    //@ stop
    left[point]--;
    const drum = left[point];                  //@ stroke
    row.push(String.fromCharCode(97 + drum));
    point = (point * drums + drum) % points;   //@ go
  }
  return row.join('');                         //@ end
}
` } }],
}
