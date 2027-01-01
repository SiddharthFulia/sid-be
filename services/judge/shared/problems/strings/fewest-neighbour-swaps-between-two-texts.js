// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const shuffled = (r, n, letters) => { const word = r.word(n, letters); return { rail: r.shuffle([...word]).join(''), word } }
export default {
  level: 'hard',
  sections: ['sorting', 'range-queries'],
  call: {
    name: 'fewestMoves',
    takes: {
      rail: { type: 'string', label: 'Letters on the rail', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 8 },
      word: { type: 'string', label: 'Word they should spell', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 8 },
    },
    gives: 'long',
  },
  examples: [
    { in: { rail: 'gallery', word: 'largely' }, out: 7, why: 'Bring the first l to the front (2 moves), then the a (1), the r (3) and the e (1). By then g, the second l and y hang where they should.' },
    { in: { rail: 'santa', word: 'satan' }, out: 2, why: 'The t passes the n, then the last a passes it too.' },
    { in: { rail: 'tree', word: 'terr' }, out: -1, why: 'The word needs a second r, and there is a second e left over.' },
  ],
  hidden: [
    { name: 'A single letter', in: { rail: 'm', word: 'm' }, breaks: 'Looking for a neighbour that is not there. One letter that is right already needs no move.' },
    { name: 'One letter left over', in: { rail: 'boots', word: 'boot' }, breaks: 'Looking only at the letters of the word. All four are found at once, but the s has no place.', catches: ['Does not look whether the letters agree'] },
    { name: 'The same letters, other numbers', in: { rail: 'noon', word: 'nnon' }, breaks: 'Comparing only which letters there are. Both have n and o, but the rail has two n and the word needs three.', catches: ['Looks only at which letters there are', 'Does not look whether the letters agree'] },
    { name: 'Right already, with many equal letters', in: { rail: 'assesses', word: 'assesses' }, breaks: 'Giving the last s on the rail the first place for an s. Equal letters would pass each other for nothing.', catches: ['Pairs equal letters crosswise'] },
    { name: 'Back to front', in: { rail: 'stone', word: 'enots' }, breaks: 'Measuring the ways in the row as it hung at first. That gives 6, but everybody has to pass everybody: 10.', catches: ['Measures the ways in the first row', 'Counts the letters that hang wrong', 'Swaps letters that are no neighbours'] },
    { name: 'Two letters, far apart', in: { rail: 'zooooq', word: 'qooooz' }, breaks: 'Swapping the two ends in one move. Only neighbours may change places, and that makes 9 moves.', catches: ['Swaps letters that are no neighbours', 'Counts the letters that hang wrong', 'Measures the ways in the first row'] },
    { name: 'One letter walks to the front', in: { rail: 'eeeeex', word: 'xeeeee' }, breaks: 'Counting a move for every letter that hangs wrong. Here two letters hang wrong, and the x walks past five.', catches: ['Counts the letters that hang wrong', 'Swaps letters that are no neighbours', 'Pairs equal letters crosswise'] },
    { name: '20,000 letters, by chance', size: 20000, make: 'random', breaks: 'Adding up distances in the row as it hung at first. Each walk pushes others back, so the sum comes out too small.', catches: ['Measures the ways in the first row', 'Pairs equal letters crosswise'] },
    { name: 'Largest size, nothing to do', size: 200000, make: (r, n) => { const text = r.word(n, 'abcdefghijklmnopqrstuvwxyz'); return { rail: text, word: text } }, want: () => 0, breaks: 'Giving equal letters their places from the end. 200,000 letters hang right, and then they would all begin to walk.', catches: ['Pairs equal letters crosswise'] },
    { name: 'Largest size, one letter too many', size: 200000, make: (r, n) => { const rest = r.word(n - 1, 'abcdefghijklmnopqrstuvwxyz'); return { rail: `${rest}k`, word: `${rest}j` } }, want: () => -1, breaks: 'Noticing only at the very end that the last letter does not fit, or not at all.', catches: ['Looks only at which letters there are', 'Does not look whether the letters agree'] },
    { name: 'Largest size, two blocks change places', size: 200000, make: (r, n) => ({ rail: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)), word: 'b'.repeat(n - (n >> 1)) + 'a'.repeat(n >> 1) }), want: ({ rail }) => (rail.length >> 1) * (rail.length - (rail.length >> 1)), breaks: 'Making the moves one by one. Each of 100,000 b passes 100,000 a, which makes 10 billion.', catches: ['walk-the-letters', 'Counts in 32 bits'] },
    { name: 'Largest size, sorted and backwards', size: 200000, make: 'worst', want: ({ rail }) => { const sizes = [...new Set(rail)].map((c) => rail.lastIndexOf(c) - rail.indexOf(c) + 1); return (rail.length ** 2 - sizes.reduce((s, x) => s + x * x, 0)) / 2 }, breaks: 'The most moves there can be, over 19 billion. Any two letters that differ have to pass each other.', catches: ['walk-the-letters', 'Counts in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => { const front = [...r.word(n >> 1, 'abcdefghijklm')], back = [...r.word(n - (n >> 1), 'nopqrstuvwxyz')]; return { rail: [...front, ...back].join(''), word: [...r.shuffle(back), ...r.shuffle(front)].join('') } }, breaks: 'Walking step by step. The front half belongs behind and the back half in front, in any order. That makes over 10 billion moves.', catches: ['walk-the-letters', 'Counts in 32 bits'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 8) return shuffled(r, n, 'abcdefghijklmnopqrstuvwxyz')
    if (r.chance(0.12)) return { rail: r.word(n, 'ab'), word: r.word(r.int(1, 8), 'ab') }
    return shuffled(r, n, r.pick(['ab', 'abc', 'abcde', 'abcdefgh']))
  },
  worst(n) {
    const rail = range(0, n).map((i) => String.fromCharCode(97 + Math.floor((i * 26) / n)))
    return { rail: rail.join(''), word: rail.reverse().join('') }
  },
  approaches: [{ code: { js: `
function fewestMoves(rail, word) {
  if ([...rail].sort().join('') !== [...word].sort().join('')) {   //@ check
    return -1;                                           //@ stuck
  }
  const n = word.length, nearest = new Map(), after = new Array(n);   //@ chain
  for (let i = n - 1; i >= 0; i--) {                     //@ chain
    after[i] = nearest.get(word[i]) ?? -1;               //@ chain
    nearest.set(word[i], i);                             //@ chain
  }
  let order = [], moves = 0;                             //@ places
  for (const letter of rail) {                           //@ places
    order.push(nearest.get(letter));                     //@ places
    nearest.set(letter, after[nearest.get(letter)]);     //@ places
  }
  for (let width = 1; width < n; width *= 2) {
    const merged = new Array(n);
    for (let left = 0; left < n; left += 2 * width) {    //@ merge
      const middle = Math.min(left + width, n), end = Math.min(left + 2 * width, n);   //@ merge
      let i = left, j = middle, k = left;                //@ merge
      while (i < middle || j < end) {                    //@ merge
        if (j === end || (i < middle && order[i] < order[j])) {   //@ merge
          merged[k++] = order[i++];                      //@ merge
        } else {
          moves += middle - i;                           //@ jump
          merged[k++] = order[j++];                      //@ jump
        }
      }
    }
    order = merged;
  }
  return moves;                                          //@ end
}
` } }],
}
