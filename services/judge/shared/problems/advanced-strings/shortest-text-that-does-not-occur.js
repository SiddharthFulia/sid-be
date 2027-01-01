// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
function fullRow(n) {
  let size = 1
  while (2 ** (size + 1) + size <= n) size++
  const word = Array(size + 1).fill(0), out = []
  const walk = (t, p) => {
    if (t > size) { if (size % p === 0) for (let k = 1; k <= p; k++) out.push(word[k]); return }
    word[t] = word[t - p]
    walk(t + 1, p)
    if (!word[t - p]) { word[t] = 1; walk(t + 1, t) }
  }
  walk(1, 1)
  return range(0, n).map((i) => 'ab'[out[i % out.length]]).join('')
}
export default {
  level: 'medium',
  call: {
    name: 'shortestMissing',
    takes: {
      text: { type: 'string', label: 'Log', least: 1, upTo: 50000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      kinds: { type: 'int', label: 'Kinds of letters', min: 2, max: 26, most: 3 },
    },
    gives: 'string',
    valid({ text, kinds }) {
      const far = [...text].find((x) => LETTERS.indexOf(x) >= kinds)
      return far && `Log: ${kinds} kinds of letters go from a to ${LETTERS[kinds - 1]}, so there can be no ${far}.`
    },
  },
  examples: [
    { in: { text: 'abaaabbba', kinds: 2 }, out: 'bab', why: 'Both letters came up, and so did aa, ab, ba and bb. Of the texts with three letters only bab is nowhere in the log.' },
    { in: { text: 'abba', kinds: 3 }, out: 'c', why: 'The lamp can send c as well, and it never did.' },
    { in: { text: 'babbaaab', kinds: 2 }, out: 'aba', why: 'Of the texts with three letters aba and bbb are missing. aba comes first in the dictionary.' },
    { in: { text: 'aaaa', kinds: 2 }, out: 'b', why: 'ab and aaaaa are missing too, but b is shorter.' },
  ],
  hidden: [
    { name: 'A log of one letter', in: { text: 'a', kinds: 2 }, breaks: 'Code that builds texts only from letters that stand in the log.', catches: ['Builds texts only from letters that stand in the log', 'Takes the first missing text of the dictionary, not the shortest'] },
    { name: 'The first letter never came', in: { text: 'bbb', kinds: 2 }, breaks: 'Code that goes at once to the length where the count proves a gap.', catches: ['Builds texts only from letters that stand in the log', 'Goes at once to the length where the count proves a gap'] },
    { name: 'The last piece fills the last box', in: { text: 'aabba', kinds: 2 }, breaks: 'Code that cuts the log into blocks instead of beginning at every place.', catches: ['Cuts the log into blocks instead of beginning at every place'] },
    { name: 'The first piece stands there only once', in: { text: 'baabb', kinds: 2 }, breaks: 'Code that cuts the log into blocks instead of beginning at every place.', catches: ['Cuts the log into blocks instead of beginning at every place'] },
    { name: 'All texts of three letters', in: { text: 'aaababbbaa', kinds: 2 }, breaks: 'Code that cuts the log into blocks instead of beginning at every place.', catches: ['Cuts the log into blocks instead of beginning at every place'] },
    { name: 'Only the last text is missing', in: { text: 'aaababbaa', kinds: 2 }, breaks: 'Code that takes the first missing text of the dictionary, not the shortest.', catches: ['Takes the first missing text of the dictionary, not the shortest', 'Cuts the log into blocks instead of beginning at every place'] },
    { name: 'Seven of nine pairs', in: { text: 'abcacbaab', kinds: 3 }, breaks: 'Code that takes the first missing text of the dictionary, not the shortest.', catches: ['Takes the first missing text of the dictionary, not the shortest', 'Cuts the log into blocks instead of beginning at every place'] },
    { name: 'All pairs of three letters', in: { text: 'aabacbbcca', kinds: 3 }, breaks: 'Code that cuts the log into blocks instead of beginning at every place.', catches: ['Cuts the log into blocks instead of beginning at every place'] },
    { name: 'Only z is missing', in: { text: 'thequickbrownfoxjumpsoverthelayydog', kinds: 26 }, breaks: 'Code that builds texts only from letters that stand in the log, or that goes at once to the length where the count proves a gap.', catches: ['Builds texts only from letters that stand in the log', 'Takes the first missing text of the dictionary, not the shortest', 'Goes at once to the length where the count proves a gap'] },
    { name: 'All 26 letters', in: { text: 'zyxwvutsrqponmlkjihgfedcba', kinds: 26 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that goes at once to the length where the count proves a gap.', catches: ['Takes the first missing text of the dictionary, not the shortest', 'Goes at once to the length where the count proves a gap', 'Cuts the log into blocks instead of beginning at every place'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Look for one text after the other” runs out of time here in some languages.', catches: ['text-by-text: cpp', 'Cuts the log into blocks instead of beginning at every place'], near: ['text-by-text: js, python'] },
  ],
  random(r, n = r.int(1, 9)) {
    const kinds = n > 9 ? r.pick([2, 3, 4, 26]) : r.pick([2, 2, 3])
    return { text: r.word(n, LETTERS.slice(0, kinds)), kinds }
  },
  worst: (n) => ({ text: fullRow(n), kinds: 2 }),
  approaches: [{ code: { js: `
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

// The letters of a box: 5 = 1 * 4 + 0 * 2 + 1 is b, a, b
function spell(number, size, kinds) {
  let piece = '';
  for (let k = 0; k < size; k++) {
    piece = LETTERS[number % kinds] + piece;
    number = Math.floor(number / kinds);
  }
  return piece;
}

function shortestMissing(text, kinds) {
  let size = 1, boxes = kinds;                            //@ begin
  while (true) {
    const filled = new Array(boxes).fill(false);
    let number = 0;
    for (let i = 0; i < text.length; i++) {
      number = (number * kinds + text.charCodeAt(i) - 97) % boxes;   //@ slide
      if (i >= size - 1) {
        filled[number] = true;                            //@ collect
      }
    }
    const gap = filled.indexOf(false);
    if (gap >= 0) {                                       //@ gap
      return spell(gap, size, kinds);                     //@ end
    }
    size++;                                               //@ longer
    boxes *= kinds;
  }
}
` } }],
}
