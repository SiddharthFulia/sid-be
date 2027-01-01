// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turned = (text) => [...text].reverse().join('')
const same = (text) => text === turned(text)
const code = (i) => [...i.toString(2).padStart(12, '0')].map((x) => 'bc'[x]).join('')
export default {
  level: 'hard',
  sections: ['hashing', 'advanced-strings'],
  call: {
    name: 'mirrorPairs',
    takes: { words: { type: 'string[]', label: 'Words', least: 1, upTo: 2000, most: 5 } },
    gives: 'int[][]',
    valid: ({ words }) => (words.some((w) => !/^[a-z]{1,100}$/.test(w)) ? 'Words: each needs 1 to 100 small letters from a to z.' : new Set(words).size < words.length ? 'Words: each word may stand on one card only.' : undefined),
  },
  same: 'any order',
  examples: [
    { in: { words: ['rot', 'on', 'or', 'no'] }, out: [[0, 2], [1, 3], [3, 1]], why: '“rotor”, “onno” and “noon”. With “on” and “no” both orders work, with “rot” and “or” only one.' },
    { in: { words: ['dew', 'we', 'pop'] }, out: [[1, 0]], why: '“we” and “dew” give “wedew”. “pop” is a palindrome alone, but there is only one card with it.' },
    { in: { words: ['sun', 'moon'] }, out: [], why: 'Neither “sunmoon” nor “moonsun” reads the same from both sides.' },
  ],
  cases: [
    { name: 'One card', in: { words: ['noon'] } },
    { name: 'Single letters', in: { words: ['a', 'b', 'c'] } },
    { name: 'All letters equal', in: { words: ['o', 'oo', 'ooo'] } },
    { name: 'Two palindromes that do not fit', in: { words: ['pop', 'did'] } },
    { name: 'The middle is longer than one letter', in: { words: ['tannoon', 'nat', 'ten'] } },
    { name: 'The short word belongs in front', in: { words: ['not', 'xyxton', 'ton'] } },
    { name: 'A word and its mirror image', in: { words: ['stop', 'pots', 'tops'] } },
    { name: 'One word fits with several', in: { words: ['net', 'ten', 't', 'en'] } },
    { name: 'The rest is no palindrome', in: { words: ['paper', 'ap', 'rep'] } },
  ],
  large: [200, 2000],
  random(r, n) {
    const many = n ?? r.int(1, 5), long = n ? 100 : 4, words = new Set()
    for (let tries = 0; words.size < many; tries++) {
      const old = words.size && r.chance(0.5) ? r.pick([...words].slice(-50)) : ''
      const cut = r.int(1, Math.max(1, old.length)), middle = r.chance(0.5) ? '' : r.word(r.int(1, 3), 'ab')
      const next = !old ? r.word(r.int(1, long + (tries >> 5)), 'abc') : r.pick([turned(old.slice(0, cut)), turned(old.slice(cut)), turned(old) + middle + turned(middle), middle + turned(middle) + turned(old)])
      if (next && next.length <= Math.min(100, long + (tries >> 4))) words.add(next)
    }
    return { words: r.shuffle([...words]) }
  },
  worst: (n) => ({ words: range(0, n).map((i) => (i === 0 ? 'a' : `${'a'.repeat(44)}${code(i % 4096)}${'a'.repeat(44 - Math.floor(i / 4096))}`)) }),
  approaches: [{ code: { js: `
function mirrorPairs(words) {
  const readsSame = (text) => {
    let a = 0, b = text.length - 1;
    while (a < b && text[a] === text[b]) { a++; b--; }
    return a >= b;
  };
  const place = new Map(words.map((word, i) => [[...word].reverse().join(''), i]));   //@ store
  const pairs = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    for (let cut = 1; cut <= word.length; cut++) {
      const front = word.slice(0, cut), back = word.slice(cut);
      if (readsSame(back)) {                         //@ behind
        const j = place.get(front) ?? i;             //@ ask-behind
        if (j !== i) pairs.push([i, j]);             //@ note
      }
      if (back && readsSame(front)) {                //@ before
        const j = place.get(back) ?? i;              //@ ask-before
        if (j !== i) pairs.push([j, i]);             //@ add
      }
    }
  }
  return pairs;                                      //@ end
}
` } }],
}
