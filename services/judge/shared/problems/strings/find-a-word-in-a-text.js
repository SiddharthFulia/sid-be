// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['advanced-strings'],
  call: {
    name: 'findWord',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 10 },
      word: { type: 'string', label: 'Word', least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { text: 'papapaya', word: 'papaya' }, out: 2, why: 'From place 2 on the text reads “papaya”. At place 0 it begins with “papa” too, but then comes p and not y.' },
    { in: { text: 'postbox', word: 'stop' }, out: -1, why: 'All four letters of “stop” are in the text, even side by side, but not in this order.' },
    { in: { text: 'tartar', word: 'tar' }, out: 0, why: 'The word occurs at place 0 and at place 3. The first one counts.' },
  ],
  cases: [
    { name: 'One letter each', in: { text: 'k', word: 'k' } },
    { name: 'The word is the whole text', in: { text: 'lamp', word: 'lamp' } },
    { name: 'The word is longer', in: { text: 'sun', word: 'sunny' } },
    { name: 'At the very end', in: { text: 'aacabaab', word: 'aab' } },
    { name: 'Nearly there, then at last', in: { text: 'aacaabaaab', word: 'aaab' } },
    { name: 'A false start inside a false start', in: { text: 'aabaabaaab', word: 'aabaaab' } },
    { name: 'Falling back more than once', in: { text: 'aacab', word: 'aab' } },
    { name: 'The same while reading the word', in: { text: 'aaabaabb', word: 'aaabb' } },
    { name: 'The same letters in another order', in: { text: 'cabcab', word: 'acb' } },
    { name: 'Capital letters', in: { text: 'an An', word: 'An' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    const text = r.word(n, r.pick(n > 20 ? ['aaab', 'abcd'] : ['ab', 'aab', 'aaabc'])), long = n > 20 ? n >> 4 : r.int(1, Math.min(n, 5))
    const from = r.int(n > 20 ? n >> 1 : 0, n - long)
    return { text, word: r.chance(n > 20 ? 0.7 : 0.4) ? text.slice(from, from + long) : r.word(n > 20 ? long : r.int(1, 5), 'aab') }
  },
  worst: (n) => ({ text: 'a'.repeat(n), word: `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b` }),
  approaches: [{ code: { js: `
function findWord(text, word) {
  const m = word.length;
  const border = new Array(m).fill(0);
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && word[i] !== word[k]) k = border[k - 1];
    if (word[i] === word[k]) k++;
    border[i] = k;                              //@ table
  }
  let k = 0;
  for (let i = 0; i < text.length; i++) {
    while (k > 0 && text[i] !== word[k]) {      //@ back
      k = border[k - 1];                        //@ back
    }
    if (text[i] === word[k]) k++;               //@ match fit
    if (k === m) return i - m + 1;              //@ found
  }
  return -1;                                    //@ none
}
` } }],
}
