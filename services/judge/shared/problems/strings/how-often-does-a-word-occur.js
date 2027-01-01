// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['advanced-strings'],
  call: {
    name: 'countWord',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      word: { type: 'string', label: 'Word', least: 1, upTo: 50000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { text: 'cococoa', word: 'coco' }, out: 2, why: 'It begins at place 0 and at place 2. The two copies share the letters at the places 2 and 3.' },
    { in: { text: 'sandhand', word: 'and' }, out: 2, why: 'At place 1 and at the very end, at place 5.' },
    { in: { text: 'river', word: 'rivers' }, out: 0, why: 'The word has one letter more than the text, so there is no room for it.' },
  ],
  cases: [
    { name: 'One letter each', in: { text: 'k', word: 'k' } },
    { name: 'The word is the whole text', in: { text: 'lamp', word: 'lamp' } },
    { name: 'The word is longer', in: { text: 'no', word: 'noon' } },
    { name: 'All letters equal', in: { text: 'aaaaaa', word: 'aaa' } },
    { name: 'One letter, many times', in: { text: 'banana', word: 'a' } },
    { name: 'The start of a copy inside a false start', in: { text: 'aaabaaab', word: 'aab' } },
    { name: 'Falling back twice at one letter', in: { text: 'aacab', word: 'aab' } },
    { name: 'Too little is left of a run', in: { text: 'aabaa', word: 'aaa' } },
    { name: 'Falling back inside the word', in: { text: 'ccccdccd', word: 'cccd' } },
    { name: 'A copy that begins in a false one', in: { text: 'tototem', word: 'totem' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 9)) {
    const text = r.word(n, r.pick(['ab', 'aab', 'aaab'])), long = Math.min(n, r.int(1, 4))
    const from = r.int(0, n - long)
    return { text, word: r.chance(0.7) ? text.slice(from, from + long) : r.word(r.int(1, 5), 'aab') }
  },
  worst: (n) => ({ text: 'a'.repeat(n), word: 'a'.repeat(Math.max(1, n >> 1)) }),
  approaches: [{ code: { js: `
function countWord(text, word) {
  const m = word.length;
  const border = new Array(m).fill(0);
  for (let i = 1, k = 0; i < m; i++) {
    while (k > 0 && word[i] !== word[k]) k = border[k - 1];
    if (word[i] === word[k]) k++;
    border[i] = k;                                  //@ table
  }
  let k = 0, count = 0;
  for (const letter of text) {
    while (k > 0 && letter !== word[k]) {           //@ back
      k = border[k - 1];                            //@ back
    }
    if (letter === word[k]) k++;                    //@ fit grow
    if (k === m) {
      count++;                                      //@ hit
      k = border[m - 1];                            //@ hit
    }
  }
  return count;                                     //@ end
}
` } }],
}
