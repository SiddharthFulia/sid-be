// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (letters) => [...letters].join(', ')
export default {
  level: 'hard',
  sections: ['strings', 'greedy'],
  call: {
    name: 'photographAll',
    takes: { words: { type: 'string[]', label: 'Dishes', letters: 'a-z', least: 1, upTo: 20000, most: 6 } },
    gives: 'string',
    valid({ words }) {
      if (words.some((word) => !word.length)) return 'A word needs at least one letter.'
      return words.reduce((sum, word) => sum + word.length, 0) > 400000 ? 'All words together may have at most 400,000 letters.' : undefined
    },
  },
  same(got, want, { words }) {
    if (typeof got !== 'string' || got.length !== want.length) return false
    const open = new Set(words), board = []
    for (const move of got) {
      if (move === '<') { if (!board.length) return false; board.pop() }
      else if (move !== '*') board.push(move)
      else if (!open.delete(board.join(''))) return false
    }
    return open.size === 0
  },
  examples: [
    { in: { words: ['lime', 'mint', 'lilac', 'li'] }, out: 'mint*<<<<li*me*<<lac*', why: 'That is 21 moves. In the order of the alphabet it would be 22, because then only the 4 plates of mint stay in the rail at the end, and not the 5 of lilac.' },
    { in: { words: ['bun', 'bun', 'bu'] }, out: 'bu*n*', why: 'bu is photographed on the way to bun. bun is there twice and needs only one photo.' },
    { in: { words: ['rye', 'egg'] }, out: 'rye*<<<egg*', why: 'These are 11 moves. Beginning with egg takes as many, so that is right too.' },
  ],
  hidden: [
    { name: 'A single letter', in: { words: ['z'] }, breaks: 'Clearing the rail at the end. The plate may stay, so two moves are enough.' },
    { name: 'The longest comes first', in: { words: ['apricot', 'fig'] }, breaks: 'Following the alphabet. Then the 7 plates of apricot come off again, and only the 3 of fig stay.', catches: ['Goes by the alphabet'] },
    { name: 'Words inside of words', in: { words: ['north', 'no', 'nor'] }, breaks: 'Taking photos only where a way ends. no and nor end in the middle of the way to north.', catches: ['Takes photos only at the end of a way'] },
    { name: 'The same word again', in: { words: ['ox', 'yak', 'ox', 'ox'] }, breaks: 'Taking three photos of ox. One is enough, each more is a wasted move.', catches: ['Photographs equal words again'] },
    { name: 'Long words that part late', in: { words: ['salad', 'sat', 'bee'] }, breaks: 'Choosing the last branch only at the first letter. Within s the word salad has to wait for sat as well.', catches: ['Chooses the last way only at the first letter', 'Goes by the alphabet'] },
    { name: 'A relative in between', in: { words: ['pepper', 'pea', 'rye'] }, breaks: 'Only moving pepper to the end. After pea comes rye then, and the p and e of pepper are hung up a second time.', catches: ['Moves only the longest word to the end'] },
    { name: 'Only the last letter differs', in: { words: ['card', 'cart', 'care'] }, breaks: 'Emptying the rail after every photo. Three plates can stay the whole time.', catches: ['Clears the rail for each word'] },
    { name: 'Short ones of two families', in: { words: ['fa', 'so', 'fast', 'sofa'] }, breaks: 'Going from the shortest to the longest. So fa and so are both left and built up again.', catches: ['Goes from short to long'] },
    { name: 'Two words of the same length', in: { words: ['tea', 'pie', 'te'] }, breaks: 'Going from the shortest word to the longest. Then te is taken down for pie and hung up again for tea.', catches: ['Goes from short to long'] },
    { name: 'The longest way forks twice', in: { words: ['bbaab', 'bbb', 'bc', 'bbaac', 'a'] }, breaks: 'Keeping the alphabet somewhere on the way to the longest word. At each fork its branch has to be the last one.', catches: ['Goes by the alphabet', 'Chooses the last way only at the first letter'] },
    { name: 'Largest size, by chance', size: 20000, make: 'random', breaks: 'Trying out orders. 20,000 words have more orders than any computer can count.', catches: ['every-order', 'Goes by the alphabet'] },
    { name: 'Each word one letter longer', size: 890, make: (r, n) => ({ words: r.shuffle(range(1, n + 1).map((k) => 'a'.repeat(k))) }), want: ({ words }) => 'a*'.repeat(words.length), breaks: 'Taking photos only at the end of a way. Here 889 of 890 words end in the middle of it.', catches: ['every-order', 'Takes photos only at the end of a way'] },
    { name: 'Words of 100,000 letters', size: 100000, make: (r, n) => ({ words: ['b'.repeat(n), ...'cdefghijklmn', `${'a'.repeat(n - 1)}c`, `${'b'.repeat(n - 1)}a`] }), breaks: 'Walking through the tree by recursion. It would be 100,000 calls deep.', catches: ['every-order', 'Goes by the alphabet'] },
    { name: 'Largest size, one family', size: 20000, make: (r, n) => ({ words: range(0, n).map((i) => `${'soup'.repeat(3)}${String.fromCharCode(97 + Math.floor(i / 676) % 26, 97 + Math.floor(i / 26) % 26, 97 + i % 26)}${'z'.repeat(i === 30 ? 5 : 0)}`) }), breaks: 'Emptying the rail after every photo. All words share their first twelve plates.', catches: ['every-order', 'Clears the rail for each word'] },
  ],
  random(r, n) {
    if (n !== undefined) return { words: r.list(n, () => r.word(r.int(1, 38), 'abcdefgh')) }
    const few = r.pick(['ab', 'abc'])
    return { words: r.list(r.int(1, 5), () => r.word(r.int(1, 5), few)) }
  },
  worst: (n) => ({ words: range(0, n).map((i) => `${'a'.repeat(i % 15)}${String.fromCharCode(97 + Math.floor(i / 676) % 26, 97 + Math.floor(i / 26) % 26, 97 + i % 26)}`) }),
  approaches: [{ code: { js: `
function photographAll(words) {
  let room = 1, nodes = 1, longest = '';
  for (const word of words) room += word.length;
  const below = new Int32Array(26 * room), letters = [''], ends = [], keep = [];
  for (const word of words) {
    let node = 0;
    for (const c of word) {
      const way = 26 * node + c.charCodeAt(0) - 97;
      if (below[way] === 0) {
        letters[nodes] = c;                      //@ new
        below[way] = nodes++;                    //@ new
      }
      node = below[way];                         //@ way
    }
    ends[node] = true;                           //@ end
    if (word.length > longest.length) longest = word;
  }
  let on = 0;
  for (const c of longest) {
    on = below[26 * on + c.charCodeAt(0) - 97];   //@ keep
    keep[on] = true;                             //@ keep
  }
  const moves = [], pile = [0];
  while (pile.length > 0) {
    const node = pile.pop();
    if (node < 0) {
      moves.push('<');                           //@ back
      continue;
    }
    if (node > 0) moves.push(letters[node]);     //@ hang
    if (ends[node]) moves.push('*');             //@ photo
    for (let way = 26 * node; way < 26 * node + 26; way++) {
      if (below[way] && keep[below[way]]) pile.push(below[way]);
    }
    for (let way = 26 * node; way < 26 * node + 26; way++) {
      if (below[way] && !keep[below[way]]) pile.push(-1, below[way]);
    }
  }
  return moves.join('');                         //@ done
}
` } }],
}
