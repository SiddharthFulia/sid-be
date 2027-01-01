// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : `${xs[0]}`)
const total = (words) => words.reduce((sum, word) => sum + word.length, 0)
export default {
  level: 'medium',
  sections: ['strings', 'offline-methods'],
  call: {
    name: 'wordsFinished',
    takes: {
      text: { type: 'string', label: 'The text', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      words: { type: 'string[]', label: 'The words', least: 1, upTo: 5000, most: 5 },
    },
    valid: ({ words }) => (words.some((word) => !/^[a-z]{1,50}$/.test(word)) ? 'The words: each has 1 to 50 small letters from a to z.' : total(words) > 100000 ? 'The words: 100,000 letters together at most.' : undefined),
    gives: 'int',
  },
  examples: [
    { in: { text: 'sandcastle', words: ['sale', 'cat', 'dad', 'salt', 'ace'] }, out: 3, why: 'The words sale, cat and ace can be read from left to right. For dad there is only one d. For salt the t comes before the l.' },
    { in: { text: 'hop', words: ['hoop', 'hop', 'hop'] }, out: 2, why: 'Two children hold hop, and both count. The text has only one o, and that crosses off just one o of hoop.' },
    { in: { text: 'melon', words: ['lemon', 'men', 'on'] }, out: 2, why: 'The word lemon has the same letters as the text, but after the l no e comes any more. The letters of on stand side by side, which is fine too.' },
  ],
  cases: [
    { name: 'One letter, one word', in: { text: 'a', words: ['a'] } },
    { name: 'No word fits', in: { text: 'moon', words: ['sun', 'no', 'noon'] } },
    { name: 'A word longer than the text', in: { text: 'tea', words: ['teapot', 'tea'] } },
    { name: 'Doubled letters', in: { text: 'balloon', words: ['ball', 'loon', 'lll', 'oo', 'bon'] } },
    { name: 'Three times the same word', in: { text: 'garden', words: ['den', 'den', 'den', 'end'] } },
    { name: 'The same letter again and again', in: { text: 'aaaa', words: ['a', 'aaa', 'aaaa', 'aaaaa'] } },
    { name: 'All wait for the same letter', in: { text: 'planet', words: ['pan', 'pet', 'pen', 'plate'] } },
    { name: 'The last letter finishes it', in: { text: 'window', words: ['wow', 'widow', 'own'] } },
    { name: 'A letter the text does not have', in: { text: 'river', words: ['rive', 'liver', 'rivet'] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n !== undefined) {
      const letters = 'abcdefghijklmnopqrstuvwxyz', text = r.word(n, letters)
      return { text, words: r.list(Math.min(n, 5000), (i) => (i === 0 ? r.word(50, letters) : r.word(r.int(1, 19), i % 2 ? letters : 'abcd'))) }
    }
    const letters = r.pick(['ab', 'abc', 'abcde'])
    return { text: r.word(r.int(1, 10), letters), words: r.list(r.int(1, 5), () => r.word(r.int(1, 5), letters)) }
  },
  worst: (n) => ({ text: `${'ab'.repeat(Math.ceil(n / 2)).slice(0, n - 1)}z`, words: range(0, Math.min(5000, Math.max(1, Math.floor(n / 20)))).map((i) => `${'ab'.repeat(9)}${i % 2 ? 'z' : 'y'}`) }),
  approaches: [{ code: { js: `
function wordsFinished(text, words) {
  const corners = {};
  for (const c of 'abcdefghijklmnopqrstuvwxyz') corners[c] = [];
  for (const word of words) {
    corners[word[0]].push([word, 0]);          //@ begin
  }
  let finished = 0;
  for (const letter of text) {
    const called = corners[letter];            //@ call
    corners[letter] = [];                      //@ call
    for (const [word, done] of called) {
      if (done + 1 === word.length) finished++;   //@ finish
      else corners[word[done + 1]].push([word, done + 1]);   //@ move
    }
  }
  return finished;                             //@ end
}
` } }],
}
