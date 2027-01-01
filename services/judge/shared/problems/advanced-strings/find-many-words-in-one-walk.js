// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['strings', 'search-trees'],
  call: {
    name: 'findWords',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 200, most: 4 },
    },
    gives: 'int[][]',
    valid({ words }) {
      const odd = words.find((word) => !/^[a-z]{1,20}$/.test(word))
      if (odd !== undefined) return `Words: “${odd}” must have 1 to 20 small letters from a to z.`
      if (new Set(words).size < words.length) return 'Words: each one may stand in the list only once.'
    },
  },
  same: 'any order',
  examples: [
    { in: { text: 'teatea', words: ['tea', 'eat', 'at'] }, out: [[2, 0], [3, 1], [3, 2], [5, 0]], why: '“tea” ends at 2 and at 5. At place 3 two words end at once, “eat” and “at”.' },
    { in: { text: 'ooo', words: ['oo', 'o', 'ooo'] }, out: [[0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2]], why: 'Every occurrence counts, also those that overlap. At place 2 all three words end.' },
    { in: { text: 'lemon', words: ['melon', 'on'] }, out: [[4, 1]], why: '“melon” has the same letters, but it does not occur.' },
  ],
  hidden: [
    { name: 'One letter, found', in: { text: 'k', words: ['k'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'No word occurs', in: { text: 'melon', words: ['nut', 'lime'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'The word is longer than the text', in: { text: 'pea', words: ['peanut'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'A word inside an unfinished one', in: { text: 'abce', words: ['abcd', 'bc'] }, breaks: 'Code that gives the place where a word begins.', catches: ['Gives the place where a word begins'] },
    { name: 'Hidden behind two ways back', in: { text: 'xabc', words: ['abcd', 'bcx', 'c'] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Several steps back for one letter', in: { text: 'aaaaab', words: ['aaaac', 'ab', 'b'] }, breaks: 'Code that notes only the longest word that ends at a place.', catches: ['Notes only the longest word that ends at a place', 'Gives the place where a word begins'] },
    { name: 'A word at the end of a long one', in: { text: 'aaaab', words: ['aaaab', 'ab'] }, breaks: 'Code that notes only the longest word that ends at a place, or that gives the place where a word begins.', catches: ['Notes only the longest word that ends at a place', 'Gives the place where a word begins'] },
    { name: 'One word begins with the other', in: { text: 'carpet', words: ['car', 'carpet', 'pet'] }, breaks: 'Code that notes only the longest word that ends at a place, or that gives the place where a word begins.', catches: ['Notes only the longest word that ends at a place', 'Gives the place where a word begins'] },
    { name: 'Again right after the end', in: { text: 'nanana', words: ['na', 'nana', 'an'] }, breaks: 'Code that goes on behind a hit and misses overlaps.', catches: ['Notes only the longest word that ends at a place', 'Goes back to the root whenever a letter does not fit', 'Gives the place where a word begins', 'Goes on behind a hit and misses overlaps'] },
    { name: 'Words with 20 letters', in: { text: 'incomprehensibilitiesdeinstitutionalized', words: ['incomprehensibilitie', 'incomprehensibleness', 'institutional', 'on'] }, breaks: 'Code that gives the place where a word begins.', catches: ['Gives the place where a word begins'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that goes back to the root whenever a letter does not fit.', catches: ['Goes back to the root whenever a letter does not fit', 'Gives the place where a word begins'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that goes back to the root whenever a letter does not fit, or that notes only the longest word that ends at a place.', catches: ['Notes only the longest word that ends at a place', 'Goes back to the root whenever a letter does not fit', 'Gives the place where a word begins'] },
  ],
  random(r, n = r.int(2, 9)) {
    const big = n > 9, letters = big ? 'abcd' : r.pick(['ab', 'abc']), text = r.word(n, letters)
    const word = () => { const long = big ? r.int(8, 20) : r.int(1, Math.min(4, n)); if (!r.chance(0.6)) return r.word(long, letters); const at = r.int(0, n - long); return text.slice(at, at + long) }
    const words = new Set([word()])
    for (let k = big ? 5000 : r.int(0, 3); k > 0 && words.size < 200; k--) words.add(word())
    return { text, words: [...words] }
  },
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => (i % 2500 === 2499 ? 'b' : 'a')).join(''), words: range(0, 20).map((k) => `${'a'.repeat(k)}b`) }),
  approaches: [{ code: { js: `
function findWords(text, words) {
  const kids = [new Map()], ends = [-1];
  words.forEach((word, number) => {
    let node = 0;
    for (const letter of word) {
      if (!kids[node].has(letter)) {
        kids[node].set(letter, kids.length);
        kids.push(new Map());
        ends.push(-1);
      }
      node = kids[node].get(letter);
    }
    ends[node] = number;
  });

  const back = new Array(kids.length).fill(0), shorter = new Array(kids.length).fill(0);
  const line = [...kids[0].values()];                     //@ first
  for (const node of line) {
    for (const [letter, kid] of kids[node]) {
      let at = back[node];
      while (at && !kids[at].has(letter)) at = back[at];
      back[kid] = kids[at].get(letter) ?? 0;              //@ build
      shorter[kid] = ends[back[kid]] >= 0 ? back[kid] : shorter[back[kid]];
      line.push(kid);
    }
  }

  const hits = [];
  let node = 0;
  for (let i = 0; i < text.length; i++) {
    const letter = text[i];
    while (node && !kids[node].has(letter)) node = back[node];   //@ back
    node = kids[node].get(letter) ?? 0;                   //@ go
    let end = ends[node] >= 0 ? node : shorter[node];
    while (end) {
      hits.push([i, ends[end]]);                          //@ hit
      end = shorter[end];
    }
  }
  return hits;                                            //@ end
}
` } }],
}
