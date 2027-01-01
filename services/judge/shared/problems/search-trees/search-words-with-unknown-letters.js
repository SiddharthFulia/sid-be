// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (letters) => [...letters].join(', ').replace(/, (?=[^,]*$)/, ' and ')
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const blank = (text, i) => `${text.slice(0, i)}.${text.slice(i + 1)}`
export default {
  level: 'medium',
  sections: ['advanced-strings'],
  call: {
    name: 'findFits',
    takes: {
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 5000, most: 5 },
      patterns: { type: 'string[]', label: 'Patterns, a point for any letter', least: 1, upTo: 2000, most: 5 },
    },
    gives: 'bool[]',
    valid({ words, patterns }) {
      const odd = words.find((x) => !/^[a-z]{1,10}$/.test(x))
      if (odd !== undefined) return `Word “${odd}” is not allowed. Take 1 to 10 small letters from a to z.`
      const bad = patterns.find((x) => !/^[a-z.]{1,10}$/.test(x))
      if (bad !== undefined) return `Pattern “${bad}” is not allowed. Take 1 to 10 small letters or points.`
      const open = patterns.find((x) => x.split('.').length > 3)
      return open === undefined ? undefined : `Pattern “${open}” has more than two points.`
    },
  },
  examples: [
    { in: { words: ['lamp', 'lime', 'lane', 'ox'], patterns: ['l.me', '.am', 'la.k', '.x'] }, out: [true, false, false, true], why: 'lime fits l.me and ox fits .x. The letters a and m stand in lamp too, but lamp has four letters and .am only three. For la.k there is lamp and lane, and neither ends in k.' },
    { in: { words: ['tea', 'team'], patterns: ['tea.', 'te.', 'tea', 't..m'] }, out: [true, true, true, true], why: 'A pattern without a point asks for the word itself. With t..m two letters are open.' },
    { in: { words: ['go'], patterns: ['g.o', 'g', '..', 'g.'] }, out: [false, false, true, true], why: 'A point always stands for exactly one letter, never for none. So g.o has three letters and go does not fit.' },
  ],
  cases: [
    { name: 'A single letter', in: { words: ['a'], patterns: ['.', 'a', 'b', '..'] } },
    { name: 'Point at the front', in: { words: ['bank', 'tank'], patterns: ['.ank', '.ana', '.an'] } },
    { name: 'Point at the end', in: { words: ['bee', 'been'], patterns: ['be.', 'bee.', 'been.'] } },
    { name: 'Two points side by side', in: { words: ['stone', 'store'], patterns: ['sto..', '..one', 'st..k'] } },
    { name: 'Only the last way fits', in: { words: ['cab', 'cob', 'cub', 'cup'], patterns: ['c.p', 'c.t', '..b'] } },
    { name: 'One way for each point, but not together', in: { words: ['abcd', 'xbcy'], patterns: ['.bcd', 'xbc.', 'x.cd', 'a.c.'] } },
    { name: 'No points at all', in: { words: ['hat', 'hut', 'hats'], patterns: ['hat', 'hot', 'ha', 'hats'] } },
    { name: 'Longer and shorter words', in: { words: ['sun', 'sunny', 'su'], patterns: ['sun.', 's.', 'sunn.', 'su.n.'] } },
    { name: 'No word begins like this', in: { words: ['mouse', 'moose'], patterns: ['h.use', 'mo.se', 'm.use'] } },
    { name: 'A single point', in: { words: ['go'], patterns: ['.'] } },
  ],
  large: [500, 5000],
  random(r, n) {
    const small = n === undefined, letters = small ? 'ab' : 'aeinrst'
    const words = r.list(n ?? r.int(2, 5), () => r.word(small ? r.int(1, 3) : r.int(3, 10), letters))
    const patterns = r.list(small ? r.int(2, 5) : Math.min(n, 2000), () => {
      let x = r.chance(0.5) ? r.pick(words) : r.word(small ? r.int(1, 3) : r.int(3, 10), letters)
      for (let points = r.int(0, 2); points > 0; points--) x = blank(x, r.int(0, x.length - 1))
      return x
    })
    return { words, patterns }
  },
  worst(n) {
    const word = (i, last) => LETTERS[i % 26] + LETTERS[Math.floor(i / 26) % 26] + LETTERS[Math.floor(i / 676) % 26] + 'mornin' + last
    return { words: range(0, n).map((i) => word(i, 's')), patterns: range(0, Math.min(n, 400)).map((i) => `..${word(i, i % 2 ? 'x' : 's').slice(2)}`) }
  },
  approaches: [{ code: { js: `
const newNode = () => ({ next: new Map(), end: false });

function findFits(words, patterns) {
  const root = newNode();
  for (const word of words) {
    let node = root;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, newNode());   //@ add
      node = node.next.get(letter);
    }
    node.end = true;                                //@ add
  }
  return patterns.map((pattern) => fits(root, pattern, 0));
}

function fits(node, pattern, i) {
  if (i === pattern.length) return node.end;        //@ end
  if (pattern[i] !== '.') {
    const child = node.next.get(pattern[i]);        //@ letter
    return child !== undefined && fits(child, pattern, i + 1);   //@ letter
  }
  for (const child of node.next.values()) {         //@ point
    if (fits(child, pattern, i + 1)) return true;   //@ point
  }
  return false;                                     //@ none
}
` } }],
}
