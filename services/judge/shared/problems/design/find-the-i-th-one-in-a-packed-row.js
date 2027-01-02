// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LONG = 1000000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const measured = (pieces) => { const length = [1, 1], ones = [0, 1]; for (const [a, b] of pieces) { length.push(length[a] + length[b]); ones.push(ones[a] + ones[b]) } return { length, ones } }
function spine(n, next) {
  const pieces = [[0, 1]]
  let length = 2
  while (pieces.length < n) { const x = pieces.length + 1, pair = next(x, length); pieces.push(pair); length = pair[0] === pair[1] ? 2 * length : length + 1 }
  return pieces
}
function trillion(r, n) {
  const size = Math.max(1, Math.floor((n - 12) / 39)), pieces = range(0, size).map(() => [r.int(0, 1), r.int(0, 1)]), starts = [2]
  for (let k = 2; k <= 39 && pieces.length + size + 12 <= n; k++) { const from = starts.at(-1); starts.push(pieces.length + 2); for (let i = 0; i < size; i++) pieces.push([from + r.int(0, size - 1), from + r.int(0, size - 1)]) }
  let row = starts.at(-1), length = 2 ** starts.length
  for (let k = starts.length - 1; k > 0; k--) if (length + 2 ** k <= LONG) { pieces.push([row, starts[k - 1]]); row = pieces.length + 1; length += 2 ** k }
  while (pieces.length < n && length < LONG) { pieces.push([0, row]); row = pieces.length + 1; length++ }
  const { length: all, ones } = measured(pieces)
  return { pieces, calls: range(0, Math.max(1, Math.floor(n / 10))).map((i) => (i % 2 ? ['find', r.int(1, ones.at(-1) + 1)] : ['ones', i ? r.int(0, all.at(-1)) : all.at(-1)])) }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'strings'],
  call: {
    kind: 'class',
    name: 'PackedRow',
    takes: {
      pieces: { type: 'int[][]', label: 'Two earlier pieces for each', min: 0, max: 200000, least: 1, upTo: 200000, most: 7 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: LONG, least: 1, upTo: 20000, most: 6 },
    },
    does: { ones: { takes: { place: 'long' }, gives: 'long' }, find: { takes: { i: 'long' }, gives: 'long' } },
    valid({ pieces, calls }) {
      if (pieces.some((p, i) => p.length !== 2 || p[0] >= i + 2 || p[1] >= i + 2)) return 'Every piece consists of two earlier pieces.'
      const { length } = measured(pieces)
      if (length.some((n) => n > LONG)) return 'No piece is longer than 1,000,000,000,000 places.'
      for (const [verb, x] of calls) {
        if (verb === 'ones' && x > length.at(-1)) return 'A place is at most the length of the row.'
        if (verb === 'find' && x < 1) return '`i` is at least 1.'
      }
    },
  },
  examples: [
    { in: { pieces: [[1, 0], [0, 2], [3, 1], [4, 1], [0, 5], [6, 2]], calls: [['ones', 5], ['find', 4], ['find', 5], ['find', 1], ['ones', 8]] }, out: [2, 6, -1, 2, 4], why: 'Piece 2 is `10`, piece 3 is `010`, piece 4 is `0101`, piece 5 is `01011`, piece 6 is `001011`. So the row, piece 7, is `00101110`. Before place 5 stand `00101` with two ones. The four ones stand at the places 2, 4, 5 and 6.' },
    { in: { pieces: [[1, 1], [2, 2], [0, 3], [4, 4]], calls: [['find', 5], ['ones', 5], ['ones', 6], ['ones', 0]] }, out: [6, 4, 4, 0], why: 'Piece 4 is `01111`, and the row is this piece twice: `0111101111`. A piece can be used as often as you like, also twice in the same pair.' },
  ],
  hidden: [
    { name: 'The shortest row', in: { pieces: [[0, 1]], calls: [['ones', 1]] }, breaks: 'Counting the place itself. Before place 1 there is only the zero, and the one stands at place 1.', catches: ['Counts the place itself as well'] },
    { name: 'Two digits, all questions', in: { pieces: [[1, 0]], calls: [['ones', 0], ['ones', 1], ['ones', 2], ['find', 1], ['find', 2]] }, breaks: 'Mixing up the two halves. The one comes first here, and there is no second one.', catches: ['Puts the second piece in front', 'Counts the ones from 0'] },
    { name: 'A row without ones', in: { pieces: [[0, 0], [2, 2], [3, 0]], calls: [['find', 1], ['ones', 5], ['ones', 3]] }, breaks: 'Going down although there is nothing to find. The answer is -1, and not the place of some zero.', catches: ['Does not notice that there are too few ones'] },
    { name: 'Ones in the second half only', in: { pieces: [[0, 0], [0, 1], [2, 3], [4, 3]], calls: [['find', 1], ['find', 2], ['ones', 4], ['ones', 6]] }, breaks: 'Comparing `i` with the length of the first half. It has enough places, but not enough ones.', catches: ['Looks at the length when it searches a one'] },
    { name: 'Past three first halves', in: { pieces: [[0, 1], [2, 2], [3, 2], [4, 3], [5, 4]], calls: [['ones', 15], ['find', 7], ['find', 5], ['ones', 11]] }, breaks: 'Forgetting what lies to the left. Whoever goes on in the second half has passed the whole first half.', catches: ['Does not take the first half off'] },
    { name: 'Pieces that nobody uses', in: { pieces: [[1, 1], [2, 2], [3, 3], [0, 1], [5, 0]], calls: [['ones', 3], ['find', 1], ['find', 2], ['ones', 1]] }, breaks: 'Gluing all pieces together. Only the last one is the row, and here it is `010`, without the eight ones of piece 4.', catches: ['Does not notice that there are too few ones', 'Counts the place itself as well'] },
    { name: 'The same piece twice', in: { pieces: [[0, 1], [2, 1], [3, 3], [4, 4]], calls: [['find', 8], ['find', 5], ['find', 9], ['ones', 6], ['ones', 7]] }, breaks: 'Counting the ones from 0. The eighth one is the very last digit, and the ninth does not exist.', catches: ['Counts the ones from 0', 'Does not take the first half off'] },
    { name: 'Doubled 38 times', size: 39, make: (r, n) => ({ pieces: [[0, 1], ...range(2, n + 1).map((x) => [x, x])], calls: [['find', 2 ** (n - 2)], ['find', 2 ** (n - 1)], ['ones', 2 ** (n - 1) + 7], ['find', 2 ** (n - 1) + 1]] }), want: () => [2 ** 38 - 1, 2 ** 39 - 1, 2 ** 37 + 3, -1], breaks: 'Keeping lengths in 32 bits. This row has 2^39 places, and its last one stands at place 549,755,813,887.', catches: ['Keeps the lengths in 32 bits', 'unpack'] },
    { name: 'A single one, far away', size: 34, make: (r, n) => ({ pieces: [[0, 0], ...range(2, n - 1).map((x) => [x, x]), [n - 1, 1], [n - 1, n]], calls: [['find', 1], ['ones', 2 ** (n - 1)], ['ones', 2 ** (n - 1) + 1], ['find', 2]] }), want: () => [2 ** 33, 0, 1, -1], breaks: 'Keeping lengths in 32 bits. Billions of zeros come first, and the only one is the last digit.', catches: ['Keeps the lengths in 32 bits', 'unpack'] },
    { name: 'Zeros around a doubled piece', size: 37, make: (r, n) => ({ pieces: [[1, 0], ...range(2, n - 1).map((x) => [x, x]), [0, n - 1], [n, 0]], calls: [['find', 5 * 2 ** (n - 7)], ['ones', 5 * 2 ** (n - 6) + 1], ['ones', 2 ** (n - 2) + 2], ['find', 1]] }), want: () => [5 * 2 ** 31 - 1, 5 * 2 ** 30, 2 ** 34, 1], breaks: 'Numbers beyond 32 bits again, now as the question. More than five billion ones come before the place that is asked for.', catches: ['Keeps the lengths in 32 bits', 'unpack'] },
    { name: 'Largest size, one digit at the end', size: 200000, make: (r, n) => ({ pieces: spine(n, (x) => [x, r.int(0, 1)]), calls: range(0, Math.max(1, Math.floor(n / 10))).map((i) => (i % 2 ? ['find', r.int(1, 2 + (n >> 9))] : ['ones', r.int(0, 2 + (n >> 9))])) }), breaks: 'Going down piece by piece. Every piece adds one digit to the one before, and the questions are about the very first digits.', catches: ['walk-down'] },
    { name: 'Largest size, digits on both sides', size: 200000, make: 'worst', breaks: 'Going down piece by piece. The digits are added now in front, now behind, and the middle of the row lies 200,000 steps deep.', catches: ['walk-down'] },
    { name: 'Largest size, hardly any ones', size: 200000, make: (r, n) => { const half = n >> 1; return { pieces: [[0, 0], ...range(2, n).map((x) => (x <= half ? [0, x] : [x, 0])), [n, 1]], calls: range(0, Math.max(1, Math.floor(n / 10))).map((i) => (i % 100 === 50 ? ['find', r.int(1, 2)] : ['ones', i % 100 ? Math.max(0, half - r.int(0, 50)) : n + 1])) } }, breaks: 'Taking the half with more ones as the heir, and not the longer one. This row is all zeros up to its last place, so the ones do not say where to leap.', catches: ['walk-down'] },
    { name: 'Largest size, halves of equal length', size: 200000, make: (r, n) => trillion(r, n), breaks: 'Unpacking the row. It has a trillion digits, although only 200,000 pairs describe it.', catches: ['unpack'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going down piece by piece, or unpacking. Most pieces add a digit, and about 15 times the row is doubled.', catches: ['unpack: python, js, java', 'walk-down'], near: ['unpack: cpp'] },
  ],
  random(r, n = r.int(1, 7)) {
    const pieces = n <= 7 ? range(0, n).map((i) => [r.int(Math.max(0, i - 3), i + 1), r.int(Math.max(0, i - 2), i + 1)]) : spine(n, (x, length) => (r.chance(15 / n) && 2 * length + n < LONG ? [x, x] : r.chance(0.5) ? [x, r.int(0, 1)] : [r.int(0, 1), x]))
    const { length, ones } = measured(pieces)
    return { pieces, calls: r.list(n <= 7 ? r.int(1, 5) : Math.max(1, Math.floor(n / 10)), () => (r.chance(0.5) ? ['ones', r.int(0, length.at(-1))] : ['find', r.int(1, ones.at(-1) + 2)])) }
  },
  worst(n) {
    let before = 0
    const pieces = spine(n, (x) => { const digit = (x * 5) % 3 ? 1 : 0; if ((x * 7919) % 13 < 6) { before++; return [digit, x] } return [x, digit] }), { ones } = measured(pieces), middle = Math.max(1, ones.at(-1) >> 1)
    return { pieces, calls: range(0, Math.max(1, Math.floor(n / 10))).map((i) => (i % 2 ? ['find', Math.max(1, middle - (i % 40))] : ['ones', Math.max(0, before - (i % 40))])) }
  },
  approaches: [{ code: { js: `
class PackedRow {
  constructor(pieces) {
    this.pieces = pieces;
    this.size = [[1, 1], [0, 1]];                //@ sizes
    this.lead = [[0, 0], [0, 0]];
    this.heir = [0, 1];
    this.leap = [0, 1];
    const depth = [0, 0], { size, lead, leap } = this;
    for (const [a, b] of pieces) {
      const h = size[0][a] >= size[0][b] ? a : b;   //@ heir
      for (let w = 0; w < 2; w++) {
        lead[w].push(h === a ? lead[w][h] : lead[w][h] + size[w][a]);   //@ heir
        size[w].push(size[w][a] + size[w][b]);   //@ sizes
      }
      const j = leap[h], far = depth[h] - depth[j] === depth[j] - depth[leap[j]];   //@ leap
      leap.push(far ? leap[j] : h);              //@ leap
      this.heir.push(h);                         //@ heir
      depth.push(depth[h] + 1);
    }
  }
  ones(place) {
    return place > 0 ? this.walk(place, 0) : 0;   //@ zero
  }
  find(i) {
    return i <= this.size[1][this.pieces.length + 1] ? this.walk(i, 1) : -1;   //@ few
  }
  walk(k, w) {
    const size = this.size[w], lead = this.lead[w], other = this.lead[1 - w];
    let x = size.length - 1, total = 0;
    while (x > 1) {
      let y = this.leap[x], skip = lead[x] - lead[y];   //@ far
      if (k <= skip || k > skip + size[y]) {     //@ far
        y = this.heir[x];                        //@ near
        skip = lead[x] - lead[y];                //@ near
      }
      if (k > skip && k <= skip + size[y]) {
        total += other[x] - other[y];            //@ go
        k -= skip;                               //@ go
        x = y;                                   //@ go
        continue;
      }
      const [a, b] = this.pieces[x - 2];
      if (k <= size[a]) x = a;                   //@ first
      else {
        total += this.size[1 - w][a];            //@ second
        k -= size[a];                            //@ second
        x = b;                                   //@ second
      }
    }
    return w === 0 ? total + x : total;          //@ digit
  }
}
` } }],
}
