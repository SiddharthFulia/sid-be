// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const gapsOf = (word) => range(0, word.length).map((i) => `${word.slice(0, i)}_${word.slice(i + 1)}`)
function nearOf(words) {
  const groups = new Map(), near = new Map(words.map((w) => [w, []]))
  for (const w of words) for (const gap of gapsOf(w)) { if (groups.has(gap)) groups.get(gap).push(w); else groups.set(gap, [w]) }
  for (const group of groups.values()) for (const a of group) for (const b of group) if (a !== b) near.get(a).push(b)
  for (const others of near.values()) others.sort()
  return near
}
function farOf(last, near) {
  const far = new Map([[last, 0]])
  for (const [word, k] of far) for (const other of near.get(word)) if (!far.has(other)) far.set(other, k + 1)
  return far
}
function chainsOf(first, last, words, cap) {
  const near = nearOf(words), far = farOf(last, near), ways = new Map([[last, 1]])
  for (const [word, k] of far) if (k) ways.set(word, Math.min(cap, near.get(word).reduce((sum, w) => sum + (far.get(w) === k - 1 ? ways.get(w) : 0), 0)))
  return ways.get(first) ?? 0
}
function builder(r, start) {
  const words = new Set(), covers = new Map(), letters = [...'abcdefghijklmnopqrstuvwxyz']
  const add = (w) => { words.add(w); for (const gap of gapsOf(w)) covers.set(gap, (covers.get(gap) ?? 0) + 1); return w }
  const touches = (w) => gapsOf(w).reduce((sum, gap) => sum + (covers.get(gap) ?? 0), 0)
  const change = (w, i) => `${w.slice(0, i)}${r.pick(letters.filter((c) => c !== w[i]))}${w.slice(i + 1)}`
  const step = (from) => { while (true) { const w = change(from, r.int(0, 5)); if (touches(w) === 1) return add(w) } }
  // Two ways of two changes that part at `from` and meet again
  const ring = (from) => {
    while (true) {
      const i = r.int(0, 5), j = (i + r.int(1, 5)) % 6, a = change(from, i), b = change(from, j), end = `${a.slice(0, j)}${b[j]}${a.slice(j + 1)}`
      if (touches(a) === 1 && touches(b) === 1 && touches(end) === 0) { add(a); add(b); return add(end) }
    }
  }
  const go = (from, k, one) => { let at = from; for (let t = 0; t < k; t++) at = one(at); return at }
  return { first: add(start), words, go, step, ring, done: (first, last) => ({ first, last, words: r.shuffle([...words]) }), add }
}
function dense(r, n) {
  const many = Array(6).fill(1)
  for (let i = 0; many.reduce((a, b) => a * b) / many[i] * (many[i] + 1) <= n; i = (i + 1) % 6) many[i]++
  const letters = many.map((k) => r.shuffle([...'abcdefghijklmnop']).slice(0, k))
  const words = letters.reduce((all, own) => all.flatMap((w) => own.map((c) => w + c)), [''])
  return { first: letters.map((own) => own[0]).join(''), last: letters.map((own) => own.at(-1)).join(''), words: r.shuffle(words) }
}
const SAMPLE = ['time', 'line', 'tame', 'pane', 'lane', 'lime', 'pine', 'lame']
const JS = `
function findNear(words) {
  const groups = new Map(), near = new Map(words.map((word) => [word, []]));
  for (const word of words) {
    for (let i = 0; i < word.length; i++) {
      const gap = word.slice(0, i) + '_' + word.slice(i + 1);
      if (!groups.has(gap)) groups.set(gap, []);
      groups.get(gap).push(word);
    }
  }
  for (const group of groups.values()) {
    for (const a of group) for (const b of group) if (a !== b) near.get(a).push(b);
  }
  for (const others of near.values()) others.sort();
  return near;
}
`
export default {
  level: 'hard',
  sections: ['strings', 'backtracking'],
  call: {
    name: 'allChains',
    takes: {
      first: { type: 'string', label: 'First word', least: 1, upTo: 6, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      last: { type: 'string', label: 'Last word', least: 1, upTo: 6, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      words: { type: 'string[]', label: 'Listed words', least: 1, upTo: 2000, most: 8 },
    },
    gives: 'string[][]',
    valid({ first, last, words }) {
      const odd = [last, ...words].find((w) => w.length !== first.length)
      if (odd !== undefined) return `All words need the same length. “${first}” has ${first.length}, “${odd}” has ${odd.length}.`
      const other = words.find((w) => !/^[a-z]+$/.test(w))
      if (other !== undefined) return `“${other}”: only small letters from a to z.`
      if (new Set(words).size < words.length) return 'Each word may be in the list once.'
      for (const w of [first, last]) if (!words.includes(w)) return `“${w}” has to be in the list too.`
      if (chainsOf(first, last, words, 1001) > 1000) return 'There are more than 1,000 shortest chains between these two words.'
    },
  },
  examples: [
    { in: { first: 'lime', last: 'pane', words: SAMPLE }, out: [['lime', 'lame', 'lane', 'pane'], ['lime', 'line', 'lane', 'pane'], ['lime', 'line', 'pine', 'pane']], why: 'Three letters are different, and there are three chains with three changes. Two of them use lane, and two of them use line.' },
    { in: { first: 'tea', last: 'mug', words: ['mug', 'ten', 'mud', 'tea', 'men'] }, out: [], why: 'From tea you get to ten and men. From mug you only get to mud. The two parts are not connected.' },
    { in: { first: 'plum', last: 'plum', words: ['slum', 'plum'] }, out: [['plum']], why: 'Nothing has to be changed. That is one chain, and it holds one word.' },
  ],
  hidden: [
    { name: 'One word and nothing to do', in: { first: 'moon', last: 'moon', words: ['moon'] }, breaks: 'Looking for changes although none is needed. The answer is one chain with one word, not an empty list.', catches: ['Finds no chain if both words are the same'] },
    { name: 'Two ways into one word', in: { first: 'on', last: 'it', words: ['it', 'in', 'on', 'ot'] }, breaks: 'Crossing off a word as soon as the first chain has found it. The second chain needs the last word as well.', catches: ['Crosses off a word as soon as it is found'] },
    { name: 'A letter changes twice', in: { first: 'cap', last: 'dog', words: ['dog', 'cot', 'cap', 'cop', 'dot'] }, breaks: 'Putting one letter right with each change. Here the last letter becomes a t first, and only then a g.', catches: ['Puts one letter right with each change'] },
    { name: 'A longer chain as well', in: { first: 'bat', last: 'bar', words: ['cat', 'bar', 'bat', 'car'] }, breaks: 'Listing every chain that arrives. One change is enough, so the one with three changes does not count.', catches: ['Takes longer chains as well'] },
    { name: 'Words of one letter', in: { first: 'q', last: 'b', words: ['z', 'b', 'q', 'a'] }, breaks: 'Going over a or z although every word is one change away from every other. Only q, b is left.', catches: ['Takes longer chains as well', 'Writes the chains from the last word on'] },
    { name: 'The list has another order', in: { first: 'aa', last: 'bb', words: ['bb', 'bc', 'ba', 'aa', 'ca', 'cb', 'ab', 'ac'] }, breaks: 'Returning the chains as the order of the list makes them. ab comes before ba in the alphabet, whatever stands first in the list.', catches: ['Leaves the chains as they were found'] },
    { name: 'Nobody gets to the last word', in: { first: 'sun', last: 'fog', words: ['fog', 'sun', 'son', 'run', 'ton'] }, breaks: 'Searching on for a word that can\'t be reached. ton and fog differ in two letters.' },
    { name: 'Largest size, by chance', size: 2000, make: 'random', breaks: 'Keeping one way into each word. In such a dense network most words can be entered from several sides.', catches: ['Crosses off a word as soon as it is found', 'Takes longer chains as well'] },
    { name: 'Largest size, every order is right', size: 2000, make: (r, n) => dense(r, n), breaks: 'Stopping at the first chain, or at the first few. Six letters are wrong and may be changed in any order, which makes 720 chains.', catches: ['Crosses off a word as soon as it is found', 'Leaves the chains as they were found'] },
    { name: 'Largest size, one long chain', size: 2000, make: (r, n) => { const b = builder(r, 'aaaaaa'), last = b.go(b.first, n - 1, b.step); return b.done(b.first, last) }, breaks: 'Reading the chain off with a function that calls itself. The only way leads through all 2,000 words, which is too deep in some languages.', catches: ['Puts one letter right with each change'] },
    { name: 'Largest size, ways into a dead end', size: 2000, make: (r, n) => { const b = builder(r, 'aaaaaa'); b.go(b.first, n >> 3, b.ring); const last = b.go(b.first, n - b.words.size, b.step); return b.done(b.first, last) }, breaks: 'Growing every chain that can be begun. On one side the ways part and meet 250 times, and none of them gets to the last word.', catches: ['grow-every-chain'] },
    { name: 'Largest size, hundreds of chains', size: 2000, make: (r, n) => { const b = builder(r, 'aaaaaa'), dead = b.go(b.first, n >> 3, b.ring), last = b.go(b.go(b.first, Math.min(300, n >> 2), b.step), Math.min(9, n >> 4), b.ring); b.go(dead, n - b.words.size, b.step); return b.done(b.first, last) }, breaks: 'Keeping one chain for each word. 512 chains share 300 words at the beginning, and then they part nine times.', catches: ['grow-every-chain', 'Crosses off a word as soon as it is found'] },
    { name: 'Largest size, no chain at all', size: 2000, make: (r, n) => { const b = builder(r, 'aaaaaa'), dead = b.go(b.first, n >> 3, b.ring); b.go(dead, n - 1 - b.words.size, b.step); let last; do last = r.word(6, 'nopqrstuvwxyz'); while (b.words.has(last) || gapsOf(last).some((gap) => [...b.words].some((w) => gapsOf(w).includes(gap)))); b.add(last); return b.done(b.first, last) }, want: () => [], breaks: 'Growing chains before it is clear that there is one. No other word touches the last one.', catches: ['grow-every-chain'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 8) { const words = new Set(); while (words.size < n) words.add(r.word(4, 'abcdefgh')); const [first, last] = words; return { first, last, words: r.shuffle([...words]) } }
    const words = new Set(), size = r.int(2, 3)
    for (let i = 0; i < n + 2; i++) if (words.size < n) words.add(r.word(size, 'abc'))
    const all = [...words]
    return { first: r.pick(all), last: r.pick(all), words: r.shuffle(all) }
  },
  worst: (n) => { const words = range(0, n).map((i) => [i, i >> 3, i >> 6, i >> 9].map((k) => 'abcdefgh'[k % 8]).join('')); return { first: words[0], last: words[n - 1], words } },
  approaches: [{ code: { js: `
${JS.trim()}

function allChains(first, last, words) {
  const near = findNear(words);
  const far = new Map([[last, 0]]), waiting = [last];  //@ begin
  for (const word of waiting) {
    for (const other of near.get(word)) {
      if (far.has(other)) continue;
      far.set(other, far.get(word) + 1);               //@ walk
      waiting.push(other);                             //@ walk
    }
  }
  if (!far.has(first)) return [];                      //@ none
  let chains = [[first]];
  for (let left = far.get(first) - 1; left >= 0; left--) {
    const longer = [];
    for (const chain of chains) {
      for (const word of near.get(chain.at(-1))) {
        if (far.get(word) === left) longer.push([...chain, word]);    //@ read
      }
    }
    chains = longer;                                   //@ read
  }
  return chains;                                       //@ end
}
` } }],
}
