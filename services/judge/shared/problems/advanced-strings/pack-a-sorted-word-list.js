// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['strings', 'sorting'],
  call: {
    name: 'packWords',
    takes: { words: { type: 'string[]', label: 'Words in dictionary order', least: 1, upTo: 10000, most: 5 } },
    gives: 'string[]',
    valid({ words }) {
      if (words.some((word) => !/^[a-z]+$/.test(word))) return 'Each word needs one letter or more, only small ones from a to z.'
      if (words.some((word, i) => i > 0 && word < words[i - 1])) return 'The words have to be in dictionary order.'
      return words.reduce((sum, word) => sum + word.length, 0) > 100000 ? 'All words together may have 100,000 letters.' : undefined
    },
  },
  examples: [
    { in: { words: ['cabin', 'camel', 'camellia', 'coral'] }, out: ['0cabin', '2mel', '5lia', '1oral'], why: '“camel” shares “ca” with “cabin”. “camellia” shares all five letters of “camel”. “coral” shares only the c with “camellia”.' },
    { in: { words: ['bat', 'bat', 'bath'] }, out: ['0bat', '3', '3h'], why: 'The second “bat” shares all its letters, so nothing stands behind the 3.' },
    { in: { words: ['echo'] }, out: ['0echo'], why: 'There is no word before it.' },
  ],
  hidden: [
    { name: 'A single letter', in: { words: ['q'] }, breaks: 'Looking at a word before the first one. There is none, so its number is 0.' },
    { name: 'The same word three times', in: { words: ['bow', 'bow', 'bow'] }, breaks: 'Leaving out a word that was there before, or writing nothing for it. Its number still has to be written.', catches: ['Leaves out a word that is there twice'] },
    { name: 'Equal letters behind a difference', in: { words: ['barn', 'born', 'burn'] }, breaks: 'Counting all places with equal letters. Behind the first difference r and n agree, but they belong to the rest.', catches: ['Counts equal letters behind a difference too'] },
    { name: 'Each word goes on a little further', in: { words: ['plan', 'plane', 'planet', 'planets'] }, breaks: 'Comparing with the packed form of the word before. “planet” has to be compared with “plane”, not with the “e” that is left of it.', catches: ['Compares with the rest of the word before'] },
    { name: 'A new beginning', in: { words: ['rice', 'salt', 'salty', 'sauce'] }, breaks: 'Comparing each word with the first one. Nothing here begins like “rice”, but “salty” begins like “salt”.', catches: ['Compares each word with the first one'] },
    { name: 'Nothing in common', in: { words: ['cup', 'dog', 'egg'] }, breaks: 'Leaving out the 0. Each text has to begin with a number, or it cannot be unpacked.' },
    { name: '200 words with few letters', size: 200, make: (r, n) => ({ words: r.list(n, () => r.word(r.int(1, 7), 'ab')).sort() }), breaks: 'Every slip at the end of a word. With two letters many words are equal or begin with a whole other one.', catches: ['Compares each word with the first one', 'Counts equal letters behind a difference too', 'Compares with the rest of the word before', 'Leaves out a word that is there twice'] },
    { name: 'Largest size, words by chance', size: 10000, make: (r, n) => ({ words: r.list(n, () => r.word(r.int(1, 18), ALPHABET)).sort() }), breaks: 'Comparing with the first word. Neighbours share two letters or three, the first word shares none with most of them.', catches: ['Compares each word with the first one', 'Counts equal letters behind a difference too', 'Compares with the rest of the word before'], near: ['ask-every-word-before'] },
    { name: 'Largest size, one word again and again', size: 10000, make: (r, n) => ({ words: r.list(n, () => 'eeeeeeeeee') }), breaks: 'Asking all words before. With 10,000 equal words each pair is compared to its last letter.', catches: ['ask-every-word-before: python', 'Leaves out a word that is there twice'], near: ['ask-every-word-before: js, java, cpp'] },
    { name: 'Largest size, two long words', size: 100000, make: (r, n) => { const same = 'do'.repeat(n >> 2).slice(0, Math.max(0, (n >> 1) - 1)); return { words: [`${same}a`, `${same}b`] } }, breaks: 'Cutting one letter after the other off a long word. The two words have 50,000 letters each and differ only in the last one.' },
    { name: 'Largest size, one letter more each time', size: 440, make: (r, n) => ({ words: range(1, n + 1).map((k) => 'n'.repeat(k)) }), breaks: 'Comparing with the packed form. Each word is the one before and one letter more, so 440 texts with a single n come out.', catches: ['Compares each word with the first one', 'Compares with the rest of the word before'] },
  ],
  random: (r, n = r.int(1, 5)) => ({ words: r.list(n, () => r.word(r.int(1, 6), r.pick(['ab', 'ab', 'abc']))).sort() }),
  worst: (n) => ({ words: range(0, n).map(() => 'eeeeeeeeee') }),
  approaches: [{ code: { js: `
function packWords(words) {
  const packed = [];                                      //@ begin
  let before = '';                                        //@ begin
  for (const word of words) {
    const end = Math.min(before.length, word.length);     //@ compare
    let same = 0;                                         //@ compare
    while (same < end && before[same] === word[same]) same++;  //@ compare
    packed.push(same + word.slice(same));                 //@ write
    before = word;                                        //@ write
  }
  return packed;                                          //@ end
}
` } }],
}
