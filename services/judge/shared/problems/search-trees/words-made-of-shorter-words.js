// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['advanced-strings', 'dp-sequences'],
  call: {
    name: 'findCompounds',
    takes: { words: { type: 'string[]', label: 'Words', least: 1, upTo: 10000, most: 6 } },
    gives: 'string[]',
    valid({ words }) {
      const odd = words.find((x) => !/^[a-z]{1,20}$/.test(x))
      if (odd !== undefined) return `“${odd}” is not allowed. Take 1 to 20 small letters from a to z.`
      if (new Set(words).size < words.length) return 'Every word may stand in the list only once.'
    },
  },
  examples: [
    { in: { words: ['teapotlid', 'lid', 'teapot', 'tea', 'pot', 'lido'] }, out: ['teapotlid', 'teapot'], why: 'teapot is tea and pot. teapotlid is tea, pot and lid, or teapot and lid. lido begins with lid, but the o that is left is no word.' },
    { in: { words: ['bon', 'bonbon', 'bonbons'] }, out: ['bonbon'], why: 'The same piece may be used twice. For bonbons the s is missing in the list.' },
    { in: { words: ['to', 'too', 'one', 'toone'] }, out: ['toone'], why: 'After too only ne is left, and that is no word. With to and one it works.' },
  ],
  cases: [
    { name: 'A single word', in: { words: ['a'] } },
    { name: 'No compound at all', in: { words: ['day', 'week', 'end', 'ending'] } },
    { name: 'Three pieces, but no two', in: { words: ['red', 'hot', 'dog', 'redhotdog', 'hotredd'] } },
    { name: 'One letter again and again', in: { words: ['a', 'aa', 'aaa', 'aaaab'] } },
    { name: 'A compound with a foreign letter', in: { words: ['sun', 'day', 'sunxday', 'sunday'] } },
    { name: 'Long piece or short piece', in: { words: ['be', 'bed', 'room', 'bedroom', 'fortune', 'tune', 'fort', 'for'] } },
    { name: 'A long piece spoils the rest', in: { words: ['car', 'cart', 'ton', 'carton'] } },
    { name: 'Compounds before their pieces', in: { words: ['raincoatrack', 'coatrack', 'raincoat', 'rack', 'rain', 'coat'] } },
    { name: 'Pieces that share a letter', in: { words: ['heart', 'tear', 'heartear', 'art'] } },
    { name: 'Twenty letters', in: { words: ['b', 'abab', 'ba', 'abababababababababab'] } },
  ],
  large: [500, 10000],
  random(r, n) {
    const small = n === undefined, letters = small ? 'ab' : 'aeinrst', out = new Set(r.list(small ? r.int(1, 3) : n >> 2, () => r.word(small ? r.int(1, 3) : r.int(3, 7), letters)))
    const pieces = [...out]
    for (let tries = small ? r.int(1, 3) : n - pieces.length; tries > 0; tries--) {
      let x = r.list(r.int(2, small ? 3 : 5), () => r.pick(pieces)).join('')
      if (r.chance(0.4)) x += r.word(1, letters)
      out.add(x.slice(0, small ? 9 : 20))
    }
    return { words: r.shuffle([...out]) }
  },
  worst(n) {
    const end = (i) => range(0, 8).map((k) => 'bcde'[(i >> (2 * k)) & 3]).join('')
    return { words: [...range(1, 13).map((k) => 'a'.repeat(k)), ...range(12, n).map((i) => 'a'.repeat(12) + end(i))] }
  },
  approaches: [{ code: { js: `
function findCompounds(words) {
  const root = { kids: new Map(), end: false }, compounds = new Set();
  for (const word of [...words].sort((a, b) => a.length - b.length)) {   //@ sort
    if (canBeCut(root, word)) {
      compounds.add(word);                       //@ compound
      continue;
    }
    let node = root;
    for (const letter of word) {
      if (!node.kids.has(letter)) node.kids.set(letter, { kids: new Map(), end: false });   //@ basic
      node = node.kids.get(letter);
    }
    node.end = true;
  }
  return words.filter((word) => compounds.has(word));   //@ done
}

function canBeCut(root, word) {
  const n = word.length, ok = new Array(n + 1).fill(false);
  ok[0] = true;
  for (let start = 0; start < n; start++) {
    if (!ok[start]) continue;
    let node = root;
    for (let at = start; at < n; at++) {
      node = node.kids.get(word[at]);            //@ walk
      if (!node) break;
      if (node.end) ok[at + 1] = true;           //@ hit
    }
  }
  return ok[n];
}
` } }],
}
