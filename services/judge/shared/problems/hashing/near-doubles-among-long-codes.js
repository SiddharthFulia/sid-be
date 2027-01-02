// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const HEX = '0123456789abcdef'
const A = '3f2091ac07bed45a', B = '95d37e08c16fb024', C = '6c4ae5719d80f3b6'
const turned = (code, ...bits) => { const d = [...code]; for (const b of bits) d[b >> 2] = HEX[parseInt(d[b >> 2], 16) ^ (8 >> (b & 3))]; return d.join('') }
const bitsOf = (x) => { let sum = 0; for (let y = x; y; y &= y - 1) sum++; return sum }
const rolled = (r) => r.word(16, HEX)
const someBits = (r, count) => r.shuffle(range(0, 64)).slice(0, count)
const fixed = (n) => { let x = 20011; const next = () => { x = (x * 48271) % 2147483647; return ((x >> 7) & 65535).toString(16).padStart(4, '0') }; return range(0, n).map(() => next() + next() + next() + next()) }
function album(r, n, sizes, most) {
  const cards = sizes.flatMap((size, g) => range(0, size).map((m) => [g, m])), first = sizes.map(() => rolled(r))
  while (cards.length < n) cards.push([-1, 0])
  return { codes: r.shuffle(cards).map(([g, m]) => (g < 0 ? rolled(r) : m ? turned(first[g], ...someBits(r, r.int(0, most))) : first[g])) }
}
function bySorting({ codes }) {
  const pieces = codes.map((code) => { const out = [0, 0, 0, 0]; for (let d = 0; d < 16; d++) { const x = parseInt(code[d], 16); for (let p = 0; p < 4; p++) out[p] |= ((x >> p) & 1) << d } return out }), pairs = []
  for (let p = 0; p < 4; p++) {
    const line = range(0, codes.length).sort((i, j) => pieces[i][p] - pieces[j][p] || i - j)
    for (let s = 0; s < line.length; s++) {
      for (let t = s + 1; t < line.length && pieces[line[t]][p] === pieces[line[s]][p]; t++) {
        const x = pieces[line[s]], y = pieces[line[t]]
        let wrong = 0, whole = -1
        for (let q = 3; q >= 0; q--) { const d = x[q] ^ y[q]; if (d) wrong += bitsOf(d); else whole = q }
        if (wrong <= 3 && whole === p) pairs.push([line[s], line[t]])
      }
    }
  }
  return pairs
}
const LONG = 100000
export default {
  level: 'hard',
  sections: ['bits', 'offline-methods'],
  call: {
    name: 'nearDoubles',
    takes: { codes: { type: 'string[]', label: 'Codes of the photos', letters: '0-9a-f', lettersSay: 'only digits from 0 to 9 and from a to f', least: 2, upTo: LONG, most: 8 } },
    gives: 'int[][]',
    valid: ({ codes }) => (codes.every((code) => code.length === 16) ? undefined : 'Each code has exactly 16 digits.'),
  },
  same: 'any order',
  examples: [
    { in: { codes: [A, turned(A, 15, 34, 63), '39e091ac55120b7d', turned('39e091ac55120b7d', 59)] }, out: [[0, 1], [2, 3]], why: 'The codes at the places 0 and 1 differ in three bits: 0 and 1, 0 and 2, a and b are one bit apart each. The codes at 2 and 3 differ in one bit, 7 and 6. All four have 91ac in common, but that alone makes no near doubles.' },
    { in: { codes: ['0000000000000000', '000000000000000f', '0000000000000007'] }, out: [[0, 2], [1, 2]], why: 'From 0 to f all four bits of the digit change, and that is one too many. 7 is three bits away from 0 and one bit away from f.' },
  ],
  hidden: [
    { name: 'Two codes', in: { codes: [A, turned(A, 0, 20, 63)] }, breaks: 'Cutting into three pieces. There is one wrong bit in each third of the code, so no third is whole.', catches: ['Cuts the codes into three pieces', 'Only compares codes that begin alike'] },
    { name: 'A bit for each quarter', in: { codes: [B, turned(B, 5, 22, 40, 60), turned(B, 5, 22, 40)] }, breaks: 'Letting a fourth wrong bit pass. The first two codes differ in four bits, one in each quarter.', catches: ['Puts doubles of doubles into one group'] },
    { name: 'The same code three times', in: { codes: [C, C, C] }, breaks: 'Returning a pair each time it is found. Equal codes have all four pieces in common.', catches: ['Returns a pair once for each whole piece'] },
    { name: 'At the far end', in: { codes: ['8000000000000000', '800000000000000f', '8000000000000100', '800000000000001f'] }, breaks: 'Reading the code as one plain number in JavaScript. Beyond 53 bits the last ones are rounded away, and 0 and f look equal.', catches: ['Reads a code as one plain number', 'Counts digits instead of bits'] },
    { name: 'Equal second halves', in: { codes: ['ffff000012345678', '0000ffff12345678', 'fff0000012345678', 'f0ff000012345678'] }, breaks: 'Using ^ on numbers with more than 32 bits. JavaScript drops the upper half, where all the differences are.', catches: ['Reads a code as one plain number'] },
    { name: 'Three digits', in: { codes: [A, turned(A, 8, 9, 10, 11, 32, 33, 34, 35, 60, 61, 62, 63), turned(A, 8, 9)] }, breaks: 'Counting digits. Three digits differ here, and behind them are twelve bits.', catches: ['Counts digits instead of bits'] },
    { name: 'A chain', in: { codes: [B, turned(B, 1, 30, 50), turned(B, 1, 30, 50, 12, 33, 61), turned(B, 1, 30, 50, 12, 33, 61, 7)] }, breaks: 'Taking doubles of doubles as doubles. Each code is near the next one, but the first and the third are six bits apart.', catches: ['Puts doubles of doubles into one group'] },
    { name: 'The first bit', in: { codes: [C, '9a00112233445566', turned(C, 0), 'b71c00ffee123456'] }, breaks: 'Sorting and comparing neighbours. The first bit differs, so two other codes stand between the two doubles.', catches: ['Sorts and compares neighbours', 'Only compares codes that begin alike'] },
    { name: 'Each piece whole once', in: { codes: [A, turned(A, 17, 34, 51), B, turned(B, 2, 35, 50), C, turned(C, 3, 18, 49), '0123456789abcdef', turned('0123456789abcdef', 1, 21, 42)] }, breaks: 'Leaving out one of the four pieces. In each of the four pairs another piece is the only whole one.', catches: ['Only compares codes that begin alike', 'Cuts the codes into three pieces'] },
    { name: 'Largest size, by chance', size: LONG, make: 'random', want: bySorting, breaks: 'Comparing each code with all others, which takes 5 billion comparisons.', catches: ['each-with-each'] },
    { name: 'Largest size, nothing alike', size: LONG, make: (r, n) => ({ codes: r.list(n, () => rolled(r)) }), want: bySorting, breaks: 'Comparing all pairs although there is not one to be found. 100,000 codes were rolled, and the answer is most likely empty.', catches: ['each-with-each'] },
    { name: 'Largest size, three of each', size: LONG, make: (r, n) => album(r, n, n < 12 ? [Math.min(4, n)] : [4, 2, ...Array(Math.floor((n - 7) / 3)).fill(3)], 1), want: bySorting, breaks: 'Comparing all pairs, or returning them more than once. Nearly each motif has three photos here, and there are 100,000 pairs.', catches: ['each-with-each', 'Returns a pair once for each whole piece'] },
    { name: 'Largest size, one motif 300 times', size: LONG, make: (r, n) => album(r, n, [Math.min(300, n)], 3), want: bySorting, breaks: 'Joining everything that hangs together. 300 photos of one motif have up to six wrong bits between each other.', catches: ['each-with-each', 'Puts doubles of doubles into one group'] },
  ],
  random: (r, n = 0) => {
    if (!n) {
      const first = r.list(r.int(1, 3), () => rolled(r))
      return { codes: r.list(r.int(2, 8), () => { const code = r.pick(first); return r.chance(0.1) ? code.slice(0, 8) + rolled(r).slice(8) : turned(code, ...someBits(r, r.int(0, 3))) }) }
    }
    const codes = []
    while (codes.length < n) codes.push(codes.length && r.chance(0.3) ? turned(r.pick(codes), ...someBits(r, r.int(0, 5))) : rolled(r))
    return { codes }
  },
  worst: (n) => ({ codes: fixed(n) }),
  approaches: [{ code: { js: `
function nearDoubles(codes) {
  const cut = (code) => [0, 4, 8, 12].map((at) => parseInt(code.slice(at, at + 4), 16));   //@ begin
  const pieces = codes.map(cut), pairs = [], ones = new Uint8Array(65536);         //@ begin
  for (let x = 1; x < 65536; x++) ones[x] = ones[x >> 1] + (x & 1);        //@ begin
  for (let piece = 0; piece < 4; piece++) {
    const drawer = new Map();
    for (let j = 0; j < codes.length; j++) {
      const mine = pieces[j], key = mine[piece];   //@ look
      if (!drawer.has(key)) drawer.set(key, []);   //@ look
      const earlier = drawer.get(key);             //@ look
      for (const i of earlier) {
        const diff = mine.map((x, q) => x ^ pieces[i][q]);         //@ check
        const wrong = diff.reduce((sum, x) => sum + ones[x], 0);   //@ check
        if (wrong <= 3 && diff.indexOf(0) === piece) {     //@ check
          pairs.push([i, j]);                      //@ add
        }
      }
      earlier.push(j);                             //@ keep
    }
  }
  return pairs;                                    //@ end
}
` } }],
}
