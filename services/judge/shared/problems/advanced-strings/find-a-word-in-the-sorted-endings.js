// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function sortedEndings(text) {
  const n = text.length
  let rank = Array.from(text, (x) => x.charCodeAt(0) - 96)
  for (let size = 1; ; size *= 2) {
    const keys = Float64Array.from(rank, (r, i) => (r * (n + 30) + (rank[i + size] ?? 0)) * n + i).sort(), fresh = Array(n)
    let last = -1, groups = 0
    for (const key of keys) { const pair = Math.floor(key / n); if (pair !== last) groups++; last = pair; fresh[key % n] = groups }
    rank = fresh
    if (groups === n) return Array.from(keys, (key) => key % n)
  }
}
const withOrder = (text, words) => ({ text, order: sortedEndings(text), words })
export default {
  level: 'medium',
  call: {
    name: 'countWords',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      order: { type: 'int[]', label: 'Sorted endings', least: 1, upTo: 50000, most: 8, min: 0, max: 49999 },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 1000, most: 4 },
    },
    gives: 'int[]',
    valid({ text, order, words }) {
      if (words.some((w) => !/^[a-z]{1,20}$/.test(w))) return 'Words: each has 1 to 20 small letters from a to z.'
      if (new Set(words).size < words.length) return 'Words: each one may stand there only once.'
      const n = text.length, line = Array(n + 1).fill(-1)
      order.forEach((i, k) => { line[i] = k })
      const before = (a, b) => text[a] < text[b] || (text[a] === text[b] && (line[a + 1] ?? -1) < (line[b + 1] ?? -1))
      if (order.length === n && line.slice(0, n).every((k) => k >= 0) && order.every((i, k) => !k || before(order[k - 1], i))) return undefined
      return `Sorted endings: this is not the order of all endings of the text.${n < 20 && n ? ` For this text it is ${sortedEndings(text).join(', ')}.` : ''}`
    },
  },
  examples: [
    { in: { text: 'alfalfa', order: [6, 3, 0, 5, 2, 4, 1], words: ['alfa', 'a', 'all'] }, out: [2, 3, 0], why: '“alfa” begins at place 0 and at place 3, and the two share an a. The single a stands at 0, 3 and 6. Two l never stand side by side.' },
    { in: { text: 'tattoo', order: [1, 5, 4, 0, 3, 2], words: ['t', 'to', 'toot'] }, out: [3, 1, 0], why: 'Three t, one “to”. For “toot” the text is over one letter too early.' },
    { in: { text: 'eeeee', order: [4, 3, 2, 1, 0], words: ['ee', 'eeeee'] }, out: [4, 1], why: '“ee” begins at places 0, 1, 2 and 3.' },
  ],
  hidden: [
    { name: 'One letter', in: withOrder('q', ['q', 'p', 'r', 'qq']), breaks: 'Code that takes a line that is over too early for a hit.', catches: ['Takes a line that is over too early for a hit'] },
    { name: 'The word is the whole text', in: withOrder('violet', ['violet', 'violets', 'let']), breaks: 'Code that takes a line that is over too early for a hit.', catches: ['Takes a line that is over too early for a hit'] },
    { name: 'All letters equal', in: withOrder('aaaaaaaa', ['a', 'aaa', 'aaaaaaaa', 'aaaaaaaaa']), breaks: 'Code that goes on behind a hit, so overlapping places are lost.', catches: ['Goes on behind a hit, so overlapping places are lost', 'Compares whole lines with the word, not their heads', 'Hits some line of the block and counts only downwards from it', 'Takes a line that is over too early for a hit'] },
    { name: 'Before the first line, behind the last', in: withOrder('kimono', ['a', 'z', 'oo', 'in']), breaks: 'Code that takes a line that is over too early for a hit.', catches: ['Takes a line that is over too early for a hit'] },
    { name: 'The block goes down to the last line', in: withOrder('zigzag', ['z', 'zig', 'zag', 'g']), breaks: 'Code that hits some line of the block and counts only downwards from it.', catches: ['Compares whole lines with the word, not their heads', 'Hits some line of the block and counts only downwards from it'] },
    { name: 'The block starts at the first line', in: withOrder('abacab', ['a', 'ab', 'aba']), breaks: 'Code that compares whole lines with the word, not their heads.', catches: ['Compares whole lines with the word, not their heads', 'Hits some line of the block and counts only downwards from it', 'Takes a line that is over too early for a hit'] },
    { name: 'The text is over too early', in: withOrder('catcat', ['catcatc', 'tcat', 'atc', 'cats']), breaks: 'Code that compares whole lines with the word, not their heads.', catches: ['Compares whole lines with the word, not their heads', 'Takes a line that is over too early for a hit'] },
    { name: 'A word twice as long as the text', in: withOrder('no', ['nono', 'on', 'o']), breaks: 'Code that takes a line that is over too early for a hit.', catches: ['Takes a line that is over too early for a hit'] },
    { name: 'A single word', in: { text: 'banana', order: [5, 3, 1, 0, 4, 2], words: ['ana'] }, breaks: 'Code that only counts places where the word does not overlap with itself: that would be 1 and not 2.', catches: ['Goes on behind a hit, so overlapping places are lost', 'Compares whole lines with the word, not their heads', 'Hits some line of the block and counts only downwards from it', 'Takes a line that is over too early for a hit'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that goes on behind a hit, so overlapping places are lost.', catches: ['Goes on behind a hit, so overlapping places are lost', 'Compares whole lines with the word, not their heads', 'Hits some line of the block and counts only downwards from it', 'Takes a line that is over too early for a hit'], near: ['every-place: python'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every word at every place” runs out of time here in some languages.', catches: ['every-place: js, python', 'Goes on behind a hit, so overlapping places are lost', 'Compares whole lines with the word, not their heads', 'Hits some line of the block and counts only downwards from it'], near: ['every-place: java, cpp'] },
  ],
  random(r, n) {
    const big = n > 20, length = n ?? r.int(1, 8)
    const piece = r.word(r.int(1, big ? 40 : 4), big ? 'abc' : 'ab')
    let text = ''
    while (text.length < length) text += r.chance(0.7) ? piece : r.word(r.int(1, 3), 'abn')
    text = text.slice(0, length)
    const words = new Set([big ? text.slice(0, 20) : r.word(1, 'abn')])
    for (let k = 0; k < (big ? length / 40 : r.int(0, 3)); k++) {
      const start = r.int(0, length - 1)
      words.add(r.chance(0.7) ? text.slice(start, start + r.int(1, big ? 20 : 4)) : r.word(r.int(1, big ? 9 : 3), 'abn'))
    }
    return withOrder(text, [...words].slice(0, 1000))
  },
  worst(n) {
    const words = range(0, Math.max(1, Math.floor(n / 50))).map((k) => 'a'.repeat(17) + String.fromCharCode(97 + Math.floor(k / 676), 97 + (Math.floor(k / 26) % 26), 97 + (k % 26)))
    return { text: 'a'.repeat(n), order: range(0, n).reverse(), words }
  },
  approaches: [{ code: { js: `
function countWords(text, order, words) {
  function border(word, behind) {
    let low = 0, high = order.length;                     //@ begin
    while (low < high) {
      const middle = (low + high) >> 1;
      const start = order[middle];
      const head = text.slice(start, start + word.length);   //@ cut
      if (head < word || (behind && head === word)) {
        low = middle + 1;                                 //@ lower
      } else {
        high = middle;                                    //@ upper
      }
    }
    return low;                                           //@ border
  }

  const counts = [];
  for (const word of words) {
    counts.push(border(word, true) - border(word, false));   //@ count
  }
  return counts;                                          //@ end
}
` } }],
}
