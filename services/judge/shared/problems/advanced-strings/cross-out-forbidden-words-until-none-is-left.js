// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const numberOf = (letter) => letter.charCodeAt(0) - 97
const list = (items) => (items.length < 2 ? `${items[0]}` : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)
function treeOf(words) {
  const kids = [[]], letter = ['•'], piece = [''], size = [0], next = [new Array(26).fill(0)]
  for (const word of words) {
    let node = 0
    for (const c of word) {
      const place = numberOf(c)
      if (!next[node][place]) { next[node][place] = kids.length; kids[node].push(kids.length); kids.push([]); letter.push(c); piece.push(kids.length < 200 ? piece[node] + c : ''); size.push(0); next.push(new Array(26).fill(0)) }
      node = next[node][place]
    }
    size[node] = word.length
  }
  return { kids, letter, piece, size, next }
}
function machineOf(words) {
  const tree = treeOf(words), { next, kids } = tree, link = new Array(kids.length).fill(0), queue = [0]
  for (const node of queue) {
    for (let c = 0; c < 26; c++) {
      const kid = next[node][c], via = node ? next[link[node]][c] : 0
      if (kid) { link[kid] = via; queue.push(kid) } else next[node][c] = via
    }
  }
  const inside = [false]
  for (const node of queue) if (node) inside[node] = tree.size[node] > 0 || inside[link[node]]
  return { ...tree, link, nested: queue.some((v) => v && ((tree.size[v] && kids[v].length) || inside[link[v]])) }
}
function wordsInWords(r, n) {
  const words = new Set(), open = [], text = []
  while (words.size < Math.min(12000, 1 + (n >> 4))) words.add(`y${r.word(r.int(1, 5), 'abcdefgh')}z`)
  const all = [...words]
  while (text.length < n) {
    if (r.chance(0.002)) text.push(r.word(1, 'abc'))
    else if (!open.length || (open.length < 1000 && r.chance(0.17))) open.push({ word: r.pick(all), at: 0 })
    else {
      const top = open.at(-1)
      text.push(top.word[top.at++])
      if (top.at === top.word.length) open.pop()
    }
  }
  return { text: text.join(''), words: all }
}
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'strings'],
  call: {
    name: 'whatIsLeft',
    takes: {
      text: { type: 'string', label: 'Typed text', least: 1, upTo: 200000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      words: { type: 'string[]', label: 'Forbidden words', least: 1, upTo: 20000, most: 3 },
    },
    gives: 'string',
    valid({ words }) {
      const odd = words.find((word) => !/^[a-z]+$/.test(word))
      if (odd !== undefined) return 'Forbidden words: each one needs one letter or more, only small ones from a to z.'
      if (words.reduce((sum, word) => sum + word.length, 0) > 100000) return 'Forbidden words: all together they may have 100,000 letters.'
      if (new Set(words).size < words.length || machineOf(words).nested) return 'Forbidden words: none may stand inside another one, and none twice in the list.'
    },
  },
  examples: [
    { in: { text: 'steraope', words: ['top', 'era'] }, out: 'se', why: 'After “stera” the word “era” is crossed out and “st” is left. The next two letters make “stop”, so “top” goes as well. Then comes the e.' },
    { in: { text: 'cabbages', words: ['age', 'bag'] }, out: 'cabes', why: 'At the g the word “bag” is complete and goes at once. So “age” never gets its last letter behind “ag”.' },
    { in: { text: 'nonoonon', words: ['noon'] }, out: '', why: 'The first “noon” goes after six letters. What was typed before it, “no”, becomes “noon” with the last two.' },
  ],
  hidden: [
    { name: 'Nothing is left', in: { text: 'a', words: ['a'] }, breaks: 'Code that reads the last letter of the paper after it has become empty.' },
    { name: 'The same letters in another order', in: { text: 'melon', words: ['lemon'] }, breaks: 'Comparing only which letters stand at the end. “melon” has those of “lemon”, but it is another word.' },
    { name: 'A gap that closes', in: { text: 'rarainin', words: ['rain'] }, breaks: 'Going through the typed text only once. The “ra” in front and the “in” at the end meet when the first word is gone.', catches: ['Goes through the typed text only once'] },
    { name: 'One word ends as another begins', in: { text: 'xtop', words: ['xt', 'top'] }, breaks: 'Keeping the knowledge about a crossed out word. The t of “xt” is gone, so “op” is not the rest of “top”.', catches: ['Goes on from the end of the crossed out word'] },
    { name: 'Two words share a letter', in: { text: 'dabcd', words: ['bc', 'ab'] }, breaks: 'Taking the words in the order of the list. “ab” is complete first, and then there is no “bc” any more.', catches: ['Takes the words in the order of the list'] },
    { name: 'The gap closes before the next word', in: { text: 'aabbc', words: ['ab', 'bc'] }, breaks: 'Crossing out in rounds. The second b is used up by the a in front before the c arrives.', catches: ['Crosses out in rounds'] },
    { name: 'One letter too many in front', in: { text: 'aaab', words: ['aab'] }, breaks: 'Going back to the root when a letter does not fit. The last two of the three a are still a beginning of “aab”.', catches: ['Goes back to the root when a letter does not fit'] },
    { name: 'Three words with one beginning', in: { text: 'ccacartab', words: ['cat', 'car', 'cab'] }, breaks: 'Going on from the wrong card after a word is gone. Three words share “ca”, and each one that goes lets the next one close.', catches: ['Goes through the typed text only once'] },
    { name: 'A short word inside a long one', in: { text: 'pappinple', words: ['apple', 'pin'] }, breaks: 'Looking for words of one length only. First “pin” goes, then “apple” closes around the gap.', catches: ['Takes the length of the first word for all'] },
    { name: 'A long word around a short one', in: { text: 'speatoons', words: ['eat', 'spoon'] }, breaks: 'Taking the length of the shortest word for all. “eat” goes, and then the five letters of “spoon” stand side by side.', catches: ['Takes the length of the first word for all'] },
    { name: 'Largest size, 20,000 words', size: 200000, make: 'random', breaks: 'Comparing every word with the end of the paper: 20,000 comparisons after each of 200,000 letters.', catches: ['every-word', 'Goes through the typed text only once'] },
    { name: 'Largest size, words inside words', size: 200000, make: wordsInWords, breaks: 'Looking for words of one length only, or only once. 12,000 words with 3 to 7 letters are typed into each other here.', catches: ['every-word', 'Goes through the typed text only once', 'Takes the length of the first word for all'] },
    { name: 'Largest size, one letter all through', size: 200000, make: (r, n) => ({ text: 'a'.repeat(n), words: ['b', 'c'].map((x) => x + 'a'.repeat(Math.max(1, (n >> 2) - 1))) }), want: ({ text }) => text, breaks: 'Reading the end of the paper again after every letter. It looks like the end of both words, up to their first letter.', catches: ['every-word', 'tree-read-backwards'] },
    { name: 'Largest size, one word of half the text', size: 200000, make: (r, n) => ({ text: `${'a'.repeat(n - 1)}b`, words: [`${'a'.repeat((n >> 1) - 1)}b`] }), want: ({ text }) => text.slice(0, text.length / 2), breaks: 'Giving up the whole beginning when one letter does not fit. Behind 199,999 letters a the b still ends the word.', catches: ['Goes back to the root when a letter does not fit'] },
    { name: 'Largest size, the gap closes each time', size: 200000, make: (r, n) => ({ text: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)), words: ['ab'] }), want: () => '', breaks: 'Beginning again at the front after each crossed out word. There are 100,000 of them, each one inside the next.', catches: ['Goes through the typed text only once'] },
  ],
  random(r, n = r.int(1, 9)) {
    if (n > 10) { // all words equally long, so that none stands inside another
      const words = new Set(), many = Math.min(20000, n >> 1)
      while (words.size < many) words.add(r.word(5, 'abcdefgh'))
      return { text: r.word(n, 'abcdefgh'), words: [...words] }
    }
    const letters = r.pick(['ab', 'ab', 'abc']), words = []
    for (const word of r.list(r.int(1, 4), () => r.word(r.int(1, 4) + (r.chance(0.7) ? 1 : 0), letters))) if (!words.some((w) => w.includes(word) || word.includes(w)) && words.length < 3) words.push(word)
    return { text: r.word(n, letters), words }
  },
  worst: (n) => ({ text: 'a'.repeat(n), words: [`b${'a'.repeat(Math.max(1, n >> 2))}`] }),
  approaches: [{ code: { js: `
function whatIsLeft(text, words) {
  let total = 1, nodes = 1;
  for (const word of words) total += word.length;
  const table = new Int32Array(26 * total), size = new Int32Array(total);  //@ tree
  for (const word of words) {                             //@ tree
    let node = 0;                                         //@ tree
    for (let i = 0; i < word.length; i++) {               //@ tree
      const way = 26 * node + word.charCodeAt(i) - 97;
      if (!table[way]) table[way] = nodes++;              //@ tree
      node = table[way];                                  //@ tree
    }
    size[node] = word.length;                             //@ tree
  }

  const link = new Int32Array(nodes), queue = [0];        //@ table
  for (let i = 0; i < queue.length; i++) {                //@ table
    const node = queue[i];
    for (let c = 0; c < 26; c++) {                        //@ table
      const kid = table[26 * node + c], via = node ? table[26 * link[node] + c] : 0;
      if (kid) {
        link[kid] = via;
        queue.push(kid);
      } else {
        table[26 * node + c] = via;
      }
    }
  }

  const paper = [], states = [0];                         //@ begin
  for (let i = 0; i < text.length; i++) {
    const last = states[states.length - 1];
    const state = table[26 * last + text.charCodeAt(i) - 97];  //@ type
    paper.push(text[i]);                                  //@ type
    states.push(state);                                   //@ type
    if (size[state]) {                                    //@ type
      paper.length -= size[state];                        //@ cross
      states.length -= size[state];                       //@ cross
    }
  }
  return paper.join('');                                  //@ end
}
` } }],
}
