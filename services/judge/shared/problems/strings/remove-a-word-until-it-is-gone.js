// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    name: 'removeWord',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      word: { type: 'string', label: 'Word to remove', least: 1, upTo: 1000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'string',
  },
  examples: [
    { in: { text: 'stteaeaun', word: 'tea' }, out: 'sun', why: 'At first there is only one “tea”, at place 2. When it is gone, a t and “ea” come together and make the next one.' },
    { in: { text: 'banana', word: 'ana' }, out: 'bna', why: '“ana” begins at place 1 and at place 3. The first one goes, and with it the a at place 3. Without its first letter the second one is no copy any more.' },
    { in: { text: 'stream', word: 'tea' }, out: 'stream', why: 'The letters t, e and a are there in this order, but an r stands in between. That is no copy.' },
  ],
  cases: [
    { name: 'One letter each', in: { text: 'k', word: 'k' } },
    { name: 'The word is longer than the text', in: { text: 'no', word: 'noon' } },
    { name: 'Three copies inside each other', in: { text: 'ttteaeaea', word: 'tea' } },
    { name: 'A word of one letter', in: { text: 'banana', word: 'a' } },
    { name: 'A copy begins in a false start', in: { text: 'aaab', word: 'aab' } },
    { name: 'A false start inside, then the rest', in: { text: 'aaabab', word: 'aab' } },
    { name: 'Two copies share one letter', in: { text: 'kiwikiwik', word: 'kiwik' } },
    { name: 'Two letters are left of a copy', in: { text: 'ababcabcab', word: 'abc' } },
    { name: 'A false start that keeps nothing', in: { text: 'aabaacabaacd', word: 'aabaacd' } },
    { name: 'Falling back twice at one letter', in: { text: 'aacabaab', word: 'aab' } },
    { name: 'Three copies, one into the other', in: { text: 'ababaa', word: 'aba' } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const long = n ?? r.int(1, 10), word = n ? r.word(n > 5000 ? 1000 : 5, 'aab') : r.word(r.int(1, 3), r.pick(['ab', 'aab', 'abc']))
    let text = r.word(n ? n % 5000 % 700 : r.int(0, 4), 'abc')
    while (text.length + word.length <= long) { const at = r.int(0, text.length); text = text.slice(0, at) + word + text.slice(at) }
    text = r.word(long - text.length, 'ab') + text
    if (!n && r.chance(0.3)) { const at = r.int(0, long - 1); text = `${text.slice(0, at)}a${text.slice(at + 1)}` }
    return { text, word }
  },
  worst: (n) => ({ text: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)), word: 'ab' }),
  approaches: [{ code: { js: `
function removeWord(text, word) {
  const m = word.length;
  const border = new Array(m).fill(0);
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && word[i] !== word[k]) k = border[k - 1];
    if (word[i] === word[k]) k++;
    border[i] = k;                                   //@ table
  }
  const kept = [], fits = [];
  let k = 0;
  for (const letter of text) {
    while (k > 0 && letter !== word[k]) {            //@ back
      k = border[k - 1];                             //@ back
    }
    if (letter === word[k]) k++;                     //@ fit
    kept.push(letter);                               //@ put
    fits.push(k);                                    //@ put
    if (k === m) {
      kept.length = fits.length = kept.length - m;   //@ cut
      k = fits.length ? fits[fits.length - 1] : 0;   //@ cut
    }
  }
  return kept.join('');                              //@ end
}
` } }],
}
