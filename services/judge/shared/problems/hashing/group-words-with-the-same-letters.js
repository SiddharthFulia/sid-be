// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const fours = (n) => {
  const out = [], abc = 'zyxwvutsrqponmlkjihgfedcba'
  for (let a = 0; a < 26; a++) for (let b = a + 1; b < 26; b++) for (let c = b + 1; c < 26; c++) for (let d = c + 1; d < 26 && out.length < n; d++) out.push(abc[a] + abc[b] + abc[c] + abc[d])
  return out
}
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'groupWords',
    takes: { words: { type: 'string[]', label: 'Words', least: 1, upTo: 10000, most: 8 } },
    gives: 'string[][]',
    valid: ({ words }) => (words.some((w) => !/^[a-z]{1,100}$/.test(w)) ? 'Words: 1 to 100 small letters from a to z in each.' : undefined),
  },
  examples: [
    { in: { words: ['gum', 'too', 'low', 'mug', 'tot', 'owl'] }, out: [['gum', 'mug'], ['too'], ['tot'], ['low', 'owl']], why: '“too” and “tot” both use t and o, but one has two o and the other two t. So each of them stays alone.' },
    { in: { words: ['arc', 'car', 'arc'] }, out: [['arc', 'car', 'arc']], why: 'All three are made of a, c and r. The word that was given twice is listed twice.' },
    { in: { words: ['ink'] }, out: [['ink']], why: 'A single word is a group as well.' },
  ],
  cases: [
    { name: 'Same letters, other numbers', in: { words: ['aab', 'abb', 'aba', 'bba'] } },
    { name: 'No two belong together', in: { words: ['cup', 'pen', 'jam'] } },
    { name: 'All in one group', in: { words: ['nab', 'ban', 'abn', 'bna'] } },
    { name: 'One letter, different lengths', in: { words: ['a', 'aaa', 'aa', 'a'] } },
    { name: 'One a and eleven b, and the reverse', in: { words: ['abbbbbbbbbbb', 'aaaaaaaaaaab'] } },
    { name: 'Eleven c and one d, and the reverse', in: { words: ['cccccccccccd', 'dc', 'dddddddddddc'] } },
    { name: 'A word of 100 letters', in: { words: ['b', 'ab', 'ba', 'c', 'cc', 'e', 'f', 'abc', 'ab'.repeat(50), 'ba'.repeat(50)] } },
  ],
  large: [1000, 10000],
  same: 'any order inside too',
  random(r, n = r.int(1, 8)) {
    const words = [], many = n > 20, abc = many ? 'abcdefghijklmnopqrstuvwxyz' : 'abot'
    while (words.length < n) {
      if (many && r.chance(0.01)) words.push(r.pick(['abbbbbbbbbbb', 'aaaaaaaaaaab', r.word(100, abc)]))
      else words.push(words.length && r.chance(0.5) ? r.shuffle([...r.pick(words)]).join('') : r.word(many ? r.int(3, 9) : r.int(1, 4), abc))
    }
    return { words }
  },
  worst: (n) => ({ words: fours(n) }),
  approaches: [{ code: { js: `
function groupWords(words) {
  const groups = new Map();                        //@ begin
  for (const word of words) {
    const count = new Array(26).fill(0);           //@ count
    for (let i = 0; i < word.length; i++) {
      count[word.charCodeAt(i) - 97]++;            //@ count
    }
    const label = count.join(',');                 //@ put
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(word);                  //@ put
  }
  return [...groups.values()];                     //@ end
}
` } }],
}
