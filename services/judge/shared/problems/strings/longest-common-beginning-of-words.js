// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['advanced-strings', 'search-trees'],
  call: {
    name: 'commonBeginning',
    takes: { words: { type: 'string[]', label: 'Words', least: 1, upTo: 10000, most: 5 } },
    gives: 'string',
    valid: ({ words }) => (words.some((w) => !/^[a-z]{0,100}$/.test(w)) ? 'Words: up to 100 small letters from a to z in each.' : words.join('').length > 100000 ? 'Words: at most 100,000 letters in all of them together.' : undefined),
  },
  examples: [
    { in: { words: ['cloud', 'clover', 'clap', 'clout'] }, out: 'cl', why: '“cloud” and “clout” share four letters, but “clap” goes another way after “cl”.' },
    { in: { words: ['cart', 'car', 'carbon'] }, out: 'car', why: 'The word “car” is the beginning of the two others. It ends there, so nothing longer is possible.' },
    { in: { words: ['boat', 'goat', 'coat'] }, out: '', why: 'They share “oat”, but at the end. The first letters are all different.' },
  ],
  cases: [
    { name: 'Only one word', in: { words: ['maple'] } },
    { name: 'The same word again', in: { words: ['fern', 'fern', 'fern'] } },
    { name: 'An empty word among them', in: { words: ['moss', '', 'moth'] } },
    { name: 'The shortest word comes last', in: { words: ['sunrise', 'sunset', 'sun'] } },
    { name: 'Equal again after the difference', in: { words: ['plate', 'prate', 'plate'] } },
    { name: 'Only one word is different', in: { words: ['marble', 'marble', 'mantle', 'marble'] } },
    { name: 'One letter each', in: { words: ['a', 'a'] } },
    { name: 'Six words of a hundred letters', in: { words: [...Array(5).fill('ab'.repeat(50)), `${'ab'.repeat(49)}ac`] } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(1, 5)) {
    const many = n > 20, start = r.word(many ? 5 : r.int(0, 3), 'ab')
    return { words: r.list(n, () => (r.chance(many ? 0.0005 : 0.15) ? r.word(r.int(0, 3), 'ab') : start + r.word(r.int(0, many ? 5 : 3), 'ab'))) }
  },
  worst: (n) => ({ words: Array(n).fill('meadowlark') }),
  approaches: [{ code: { js: `
function commonBeginning(words) {
  const root = { next: new Map(), count: 0 };
  for (const word of words) {
    let node = root;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { next: new Map(), count: 0 }); //@ new
      node = node.next.get(letter); //@ put
      node.count++;                                //@ put
    }
  }
  let node = root;
  for (let k = 0; k < words[0].length; k++) {
    node = node.next.get(words[0][k]);             //@ walk
    if (node.count < words.length) {               //@ walk
      return words[0].slice(0, k);                 //@ part
    }
  }
  return words[0];                                 //@ end
}
` } }],
}
