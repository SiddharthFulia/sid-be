// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'fullRounds',
    takes: {
      chant: { type: 'string', label: 'Chant', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 10000, most: 10 },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 2500, most: 3 },
    },
    gives: 'int[]',
    valid({ words }) {
      const odd = words.find((word) => !/^[a-z]{1,30}$/.test(word))
      if (odd !== undefined) return `Words: “${odd}” must have 1 to 30 small letters from a to z.`
      if (words.some((word) => word.length !== words[0].length)) return 'Words: all of them need the same number of letters.'
    },
  },
  same: 'any order',
  examples: [
    { in: { chant: 'ohgohgoohh', words: ['go', 'oh'] }, out: [0, 3, 5], why: '“ohgo” begins at 0 and at 3, “gooh” at 5. The rounds at 3 and 5 share the word “go”. At 4 stands “hgoo”: the right letters, but not the words.' },
    { in: { chant: 'ohohhiohhi', words: ['oh', 'oh', 'hi'] }, out: [0, 2], why: 'A round needs “oh” twice. From 4 on you hear “hi”, “oh”, “hi”, and that is one “oh” too few.' },
    { in: { chant: 'hohoho', words: ['ho', 'oh'] }, out: [], why: 'After a “ho” always comes another “ho”, and after an “oh” another “oh”.' },
  ],
  cases: [
    { name: 'One word, one letter', in: { chant: 'aabaa', words: ['a'] } },
    { name: 'One word that overlaps itself', in: { chant: 'yoyoyo', words: ['yoyo'] } },
    { name: 'The same letter everywhere', in: { chant: 'aaaaaaa', words: ['aa', 'aa'] } },
    { name: 'The chant is too short', in: { chant: 'hey', words: ['he', 'ey'] } },
    { name: 'Three letters, three ways to cut', in: { chant: 'xheyyeahey', words: ['yea', 'hey'] } },
    { name: 'A foreign word in between', in: { chant: 'upgoupitgoup', words: ['go', 'up'] } },
    { name: 'One word too often', in: { chant: 'goupupgogoup', words: ['up', 'go', 'go'] } },
    { name: 'Only at the very end', in: { chant: 'nnnnonup', words: ['up', 'on'] } },
    { name: 'Words of one letter', in: { chant: 'abcbacab', words: ['a', 'b', 'c'] } },
    { name: 'Words of thirty letters', in: { chant: `${'ab'.repeat(15)}${'c'.repeat(30)}${'ab'.repeat(15)}`, words: ['c'.repeat(30), 'ab'.repeat(15)] } },
    { name: 'The text is shorter than the words', in: { chant: 'a', words: ['ab'] } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(1, 10)) {
    const small = n <= 10, size = small ? r.pick([1, 2, 2, 2, 3]) : r.int(2, 4), letters = small ? r.pick(['oh', 'gho']) : 'aeiou'
    const kinds = r.list(small ? 2 : 6, () => r.word(size, letters)), words = r.list(small ? r.int(1, 3) : 12, () => r.pick(kinds))
    let chant = ''
    while (chant.length < n) chant += (r.chance(small ? 0.3 : 0.05) ? r.word(1, letters) : '') + r.shuffle(words).join('')
    return { chant: chant.slice(0, n), words }
  },
  worst: (n) => ({ chant: 'a'.repeat(n), words: Array(Math.max(1, n >> 2)).fill('aa') }),
  approaches: [{ code: { js: `
function fullRounds(chant, words) {
  const size = words[0].length, list = new Map(), starts = [];
  for (const word of words) list.set(word, (list.get(word) ?? 0) + 1);
  for (let track = 0; track < size; track++) {
    const open = new Map(list);                            //@ track
    let left = track;
    for (let right = track; right + size <= chant.length; right += size) {
      const word = chant.slice(right, right + size);
      open.set(word, (open.get(word) ?? 0) - 1);           //@ take
      while (open.get(word) < 0) {
        const first = chant.slice(left, left + size);
        open.set(first, open.get(first) + 1);              //@ give
        left += size;
      }
      const full = right + size - left === size * words.length;
      if (full) starts.push(left);                         //@ found
    }
  }
  return starts;                                           //@ end
}
` } }],
}
