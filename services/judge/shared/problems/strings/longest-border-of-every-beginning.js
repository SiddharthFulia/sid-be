// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['advanced-strings'],
  call: {
    name: 'longestBorders',
    takes: { word: { type: 'string', label: 'Word', least: 1, upTo: 20000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { word: 'cocoacococ' }, out: [0, 0, 1, 2, 0, 1, 2, 3, 4, 3], why: 'The last number belongs to the whole word, which starts and ends with “coc”. The 4 before it belongs to “cocoacoco”, with “coco” on both sides.' },
    { in: { word: 'planet' }, out: [0, 0, 0, 0, 0, 0], why: 'The letter p does not come a second time. So no end can look like a start.' },
    { in: { word: 'aaaa' }, out: [0, 1, 2, 3], why: '“aaaa” starts with “aaa” and ends with “aaa”. The copies share two letters, and that is allowed.' },
  ],
  cases: [
    { name: 'One letter', in: { word: 'm' } },
    { name: 'Two equal letters', in: { word: 'oo' } },
    { name: 'Two different letters', in: { word: 'ox' } },
    { name: 'Falling back twice', in: { word: 'aabaaacaabaa' } },
    { name: 'Falling back to nothing', in: { word: 'aabaac' } },
    { name: 'Falling back, then a fit', in: { word: 'abacabab' } },
    { name: 'The same piece three times', in: { word: 'tartartar' } },
    { name: 'Only the ends are equal', in: { word: 'window' } },
    { name: 'Capital letters', in: { word: 'AnanAn' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 10)) {
    if (n < 5 || r.chance(0.4)) return { word: r.word(n, r.pick(['ab', 'aab', 'aaabc'])) }
    // one piece again and again, with a few letters changed
    const piece = r.word(r.int(1, n > 20 ? 40 : 4), 'aab'), word = [...piece.repeat(Math.ceil(n / piece.length)).slice(0, n)]
    word[r.int(n >> 1, n - 1)] = r.pick(['a', 'b', 'c'])
    return { word: word.join('') }
  },
  worst: (n) => ({ word: n < 3 ? 'a'.repeat(n) : `${'a'.repeat(n >> 1)}b${'a'.repeat(n - (n >> 1) - 1)}` }),
  approaches: [{ code: { js: `
function longestBorders(word) {
  const n = word.length;
  const border = new Array(n).fill(0);           //@ start
  let k = 0;                                     //@ start
  for (let i = 1; i < n; i++) {
    while (k > 0 && word[i] !== word[k]) {       //@ back
      k = border[k - 1];                         //@ back
    }
    if (word[i] === word[k]) k++;                //@ fit
    border[i] = k;                               //@ write
  }
  return border;                                 //@ done
}
` } }],
}
