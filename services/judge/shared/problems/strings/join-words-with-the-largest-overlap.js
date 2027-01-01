// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'medium',
  sections: ['advanced-strings'],
  call: {
    name: 'joinWords',
    takes: {
      first: { type: 'string', label: 'First word', least: 1, upTo: 50000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      second: { type: 'string', label: 'Second word', least: 1, upTo: 50000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'string',
  },
  examples: [
    { in: { first: 'banana', second: 'anatomy' }, out: 'bananatomy', why: '“ana” is the end of one word and the beginning of the other. A single a would fit too, but three letters are more.' },
    { in: { first: 'postcard', second: 'card' }, out: 'postcard', why: 'The whole second word lies on the end of the first. Nothing is left to be added.' },
    { in: { first: 'scarf', second: 'car' }, out: 'scarfcar', why: '“car” is inside of “scarf”, but behind it comes an f. No end of “scarf” is a beginning of “car”.' },
  ],
  cases: [
    { name: 'One letter each, equal', in: { first: 'k', second: 'k' } },
    { name: 'One letter each, different', in: { first: 'k', second: 'm' } },
    { name: 'The first word begins the second', in: { first: 'rain', second: 'rainbow' } },
    { name: 'The same word twice', in: { first: 'papa', second: 'papa' } },
    { name: 'Nothing may stay after the c', in: { first: 'aabaaca', second: 'aabaacb' } },
    { name: 'Only in the middle of a longer word', in: { first: 'tomatosalad', second: 'to' } },
    { name: 'One letter is lost, the rest fits', in: { first: 'caaab', second: 'aabd' } },
    { name: 'Falling back twice at one letter', in: { first: 'xaabaac', second: 'aabaaac' } },
    { name: 'A whole copy, then a shorter end', in: { first: 'cocoaco', second: 'cocoa' } },
    { name: 'Everything fits but the last letter', in: { first: 'aaaab', second: 'aaaaa' } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const abc = r.pick(['ab', 'aab', 'abc'])
    if (n) { const shared = r.word(r.int(0, n), abc); return { first: r.word(n - shared.length, abc) + shared, second: shared + r.word(n - shared.length, abc) } }
    const shared = r.word(r.int(0, 5), abc)
    return { first: r.word(r.int(shared ? 0 : 1, 5), abc) + shared, second: shared + r.word(r.int(shared ? 0 : 1, 5), abc) }
  },
  worst: (n) => ({ first: `${'a'.repeat(n - 1)}b`, second: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function joinWords(first, second) {
  const n = first.length, m = second.length;
  const border = new Array(m).fill(0);
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && second[i] !== second[k]) k = border[k - 1];
    if (second[i] === second[k]) k++;
    border[i] = k;                                 //@ table
  }
  let k = 0;
  for (let i = Math.max(0, n - m); i < n; i++) {
    while (k > 0 && first[i] !== second[k]) {      //@ back
      k = border[k - 1];                           //@ back
    }
    if (first[i] === second[k]) k++;               //@ fit grow
  }
  return first + second.slice(k);                  //@ done
}
` } }],
}
