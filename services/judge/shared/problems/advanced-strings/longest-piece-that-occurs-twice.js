// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'hard',
  sections: ['binary-search'],
  call: {
    name: 'longestRepeat',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'nonsense' }, out: 'nse', why: '“nse” begins at place 2 and at place 5. No piece of four letters comes twice.' },
    { in: { text: 'lulululu' }, out: 'lululu', why: '“lululu” begins at place 0 and at place 2. The two share four letters, and that is allowed.' },
    { in: { text: 'sees' }, out: 's', why: 'Both s and e come twice, and no longer piece does. The first s stands further to the left.' },
    { in: { text: 'swift' }, out: '', why: 'All letters are different.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two equal letters', in: { text: 'oo' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Two pairs side by side', in: { text: 'ccbb' }, breaks: 'Code that returns the first in the dictionary of several equally long pieces.', catches: ['Of equally long pieces returns the first in the dictionary'] },
    { name: 'All letters equal', in: { text: 'aaaaaaaa' }, breaks: 'Code that does not let the two places overlap.', catches: ['Does not let the two places overlap', 'Returns the piece that comes most often'] },
    { name: 'Overlap of a single letter', in: { text: 'entente' }, breaks: 'Code that returns the piece that comes most often.', catches: ['Does not let the two places overlap', 'Returns the piece that comes most often'] },
    { name: 'Two equally long, last in the dictionary', in: { text: 'zooxarkarzo' }, breaks: 'Code that returns the first in the dictionary of several equally long pieces, or that returns the piece that comes most often.', catches: ['Of equally long pieces returns the first in the dictionary', 'Returns the piece that comes most often'] },
    { name: 'The longest one stands far back', in: { text: 'papapictureframepicture' }, breaks: 'Code that looks only for the beginning of the text further on.', catches: ['Looks only for the beginning of the text further on', 'Returns the piece that comes most often'] },
    { name: 'The first of three places counts', in: { text: 'hotdothotxotdots' }, breaks: 'Code that looks only for the beginning of the text further on, or that returns the piece that comes most often.', catches: ['Looks only for the beginning of the text further on', 'Returns the piece that comes most often'] },
    { name: 'A short piece comes most often', in: { text: 'abcadabcaeafag' }, breaks: 'Code that returns the piece that comes most often.', catches: ['Returns the piece that comes most often'] },
    { name: 'Two pairs that cross', in: { text: 'cbdcd' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Walk on from every pair of places” runs out of time here.', catches: ['every-pair-of-places', 'Looks only for the beginning of the text further on', 'Returns the piece that comes most often'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Walk on from every pair of places” runs out of time here.', catches: ['every-pair-of-places', 'Returns the piece that comes most often'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n < 20) return { text: r.word(n, r.pick(['ab', 'aabc', 'abcd', 'eilns'])) }
    const text = r.word(n, 'abcdefgh'), size = r.int(n >> 6, n >> 4), a = r.int(0, (n >> 1) - size), b = r.int(n >> 1, n - size)
    return { text: text.slice(0, b) + text.slice(a, a + size) + text.slice(b + size) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function sortEndings(text) {
  const n = text.length;
  const rank = Array.from(text, (letter) => letter.charCodeAt(0));
  for (let size = 1; ; size *= 2) {
    const keys = rank.map((r, i) => {
      const after = i + size < n ? rank[i + size] : 0;
      return (r * (n + 200) + after) * n + i;
    });
    keys.sort((a, b) => a - b);
    let groups = 0, last = -1;
    for (const key of keys) {
      const pair = Math.floor(key / n);
      if (pair !== last) groups++;
      last = pair;
      rank[key % n] = groups;
    }
    if (groups === n) return keys.map((key) => key % n);
  }
}

function commonBeginnings(text, order) {
  const n = text.length, line = [], shared = new Array(n).fill(0);
  order.forEach((i, k) => { line[i] = k; });
  let same = 0;
  for (let i = 0; i < n; i++) {
    if (line[i] === 0) continue;
    const j = order[line[i] - 1];
    while (Math.max(i, j) + same < n && text[i + same] === text[j + same]) same++;
    shared[line[i]] = same;
    same = Math.max(0, same - 1);
  }
  return shared;
}

function longestRepeat(text) {
  const order = sortEndings(text);                        //@ sort
  const same = commonBeginnings(text, order);             //@ same
  let best = 0, start = 0;
  for (let k = 1; k < order.length; k++) {
    const first = Math.min(order[k - 1], order[k]);
    if (same[k] > best || (same[k] === best && first < start)) {   //@ keep
      best = same[k];                                     //@ keep
      start = first;
    }
  }
  return text.slice(start, start + best);                 //@ end
}
` } }],
}
