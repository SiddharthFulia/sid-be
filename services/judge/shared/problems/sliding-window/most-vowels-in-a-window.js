// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'mostVowels',
    takes: {
      text: { type: 'string', label: 'Text', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 12 },
      k: { type: 'int', label: 'Letters in the piece k', min: 1, max: 200000, most: 12 },
    },
    gives: 'int',
    valid: ({ text, k }) => (k > text.length ? `Letters in the piece k: the text has only ${text.length}, so k can be ${text.length} at most.` : undefined),
  },
  examples: [
    { in: { text: 'layoutidea', k: 4 }, out: 3, why: 'The piece “ayou” has a, o and u. “outi” and “idea” have three vowels as well, and no piece has four.' },
    { in: { text: 'crispyonion', k: 5 }, out: 3, why: 'In “onion” the vowels are o, i and o. The same vowel may count more than once.' },
    { in: { text: 'crypt', k: 2 }, out: 0, why: 'The word has no a, e, i, o or u at all, so every piece has 0.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'y', k: 1 }, breaks: 'Taking y for a vowel. The task names five, and y is not among them.', catches: ['Takes y for a vowel'] },
    { name: 'The same vowel four times', in: { text: 'baaaab', k: 3 }, breaks: 'Counting how many different vowels there are. The three a in the window are three vowels.', catches: ['Counts different vowels', 'Makes the window one too wide'] },
    { name: 'Vowels and others take turns', in: { text: 'banana', k: 5 }, breaks: 'Looking for vowels that stand directly side by side. No two do here, but “anana” has three.', catches: ['Looks for vowels side by side'] },
    { name: 'The best piece comes first', in: { text: 'aeixxoxx', k: 3 }, breaks: 'Comparing only once the window has moved. “aei” stands at the very beginning and does not come back.', catches: ['Forgets the first piece'] },
    { name: 'The best piece comes last', in: { text: 'oxxexxooa', k: 3 }, breaks: 'A loop that ends one piece too early and never sees “ooa”.', catches: ['Stops before the last piece'] },
    { name: 'The whole text', in: { text: 'museum', k: 6 }, breaks: 'A loop that never runs when k is the length of the text. There is one piece, with three vowels.', catches: ['Stops before the last piece', 'Forgets the first piece'] },
    { name: 'One vowel just outside', in: { text: 'zoazzuez', k: 4 }, breaks: 'A window that is one letter too wide. Five letters can hold three of these vowels, four only two.', catches: ['Makes the window one too wide', 'Never lets a letter go'] },
    { name: 'Largest size, twenty letters', size: 200000, make: (r, n) => ({ text: r.word(n, 'aeioubcdfghjklmnpqrstvwxyz'), k: Math.min(20, n) }), breaks: 'Small slips at the edges of the window. The best of nearly 200,000 pieces has to be exact.', catches: ['Takes y for a vowel', 'Never lets a letter go'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Reading 100,000 letters again for each of the 100,001 pieces.', catches: ['read-each-piece', 'Never lets a letter go'] },
    { name: 'Largest size, vowels at the end', size: 200000, make: (r, n, k = n >> 1) => ({ text: 'n'.repeat(k) + 'o'.repeat(k), k }), want: ({ k }) => k, breaks: 'Code that stops as soon as the count has not grown for a while, or that drops the last piece.', catches: ['read-each-piece', 'Stops before the last piece', 'Counts different vowels'] },
    { name: 'Largest size, one piece', size: 200000, make: (r, n, pairs = n >> 1) => ({ text: 'ab'.repeat(pairs), k: 2 * pairs }), want: ({ k }) => k / 2, breaks: 'A window that lets a letter go before it is full. Here it never has to move.', catches: ['Looks for vowels side by side'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ text: r.word(n, n > 12 ? 'abcdefghijklmnopqrstuvwxyz' : r.pick(['aeiouyxz', 'aeixy', 'abcdeyo'])), k: n > 12 ? n >> 1 : r.int(1, n) }),
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => 'abcdefghijklmnopqrstuvwxyz'[(i * 7) % 26]).join(''), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function mostVowels(text, k) {
  let count = 0, best = 0;                           //@ begin
  for (let i = 0; i < text.length; i++) {
    if ('aeiou'.includes(text[i])) count++;          //@ enter plus
    if (i >= k && 'aeiou'.includes(text[i - k])) count--;  //@ leave minus
    if (i >= k - 1 && count > best) best = count;    //@ best
  }
  return best;                                       //@ end
}
` } }],
}
