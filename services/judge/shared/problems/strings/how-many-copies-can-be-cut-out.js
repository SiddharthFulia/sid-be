// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'mostCopies',
    takes: {
      strip: { type: 'string', label: 'Strip', least: 1, upTo: 50000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      word: { type: 'string', label: 'Word', least: 1, upTo: 25000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { strip: 'ppapapapa', word: 'papa' }, out: 2, why: 'The word stands at the places 1, 3 and 5. The middle copy shares letters with both others. Leave it, and you get two.' },
    { in: { strip: 'sunmoonsun', word: 'sun' }, out: 2, why: 'One at each end. They do not touch, so both can be cut out.' },
    { in: { strip: 'melon', word: 'lemon' }, out: 0, why: 'All five letters are there, but not in this order. Cutting out single letters does not count.' },
  ],
  cases: [
    { name: 'One letter each', in: { strip: 'k', word: 'k' } },
    { name: 'The word is longer than the strip', in: { strip: 'pan', word: 'panda' } },
    { name: 'The word is the whole strip', in: { strip: 'lamp', word: 'lamp' } },
    { name: 'All letters equal, one is left over', in: { strip: 'aaaaaaa', word: 'aaa' } },
    { name: 'Copies that touch', in: { strip: 'gogogo', word: 'go' } },
    { name: 'Neighbours share one letter', in: { strip: 'nananan', word: 'nan' } },
    { name: 'A copy begins in a false start', in: { strip: 'aaab', word: 'aab' } },
    { name: 'A false start that keeps nothing', in: { strip: 'aabaacabaacd', word: 'aabaacd' } },
    { name: 'Falling back twice at one letter', in: { strip: 'aacabaab', word: 'aab' } },
    { name: 'The copy begins late in a false start', in: { strip: 'cococoa', word: 'cocoa' } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const long = n ?? r.int(1, 10), piece = r.word(n ? r.int(3, 20) : r.int(1, 4), 'aab')
    let strip = ''
    while (strip.length < long) strip += r.chance(0.7) ? piece : r.word(r.int(1, 3), 'ab')
    return { strip: strip.slice(0, long), word: r.chance(0.3) ? piece + piece.slice(0, n ? 9 : 2) : piece }
  },
  worst: (n) => ({ strip: 'a'.repeat(n), word: `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b` }),
  approaches: [{ code: { js: `
function mostCopies(strip, word) {
  const m = word.length;
  const border = new Array(m).fill(0);
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && word[i] !== word[k]) k = border[k - 1];
    if (word[i] === word[k]) k++;
    border[i] = k;                                   //@ table
  }
  let k = 0, count = 0;
  for (const letter of strip) {
    while (k > 0 && letter !== word[k]) {            //@ back
      k = border[k - 1];                             //@ back
    }
    if (letter === word[k]) k++;                     //@ fit grow
    if (k === m) {
      count++;                                       //@ cut
      k = 0;                                         //@ cut
    }
  }
  return count;                                      //@ end
}
` } }],
}
