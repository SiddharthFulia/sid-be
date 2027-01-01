// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  call: {
    name: 'longestShared',
    takes: { texts: { type: 'string[]', label: 'Texts', least: 2, upTo: 10, most: 3 } },
    gives: 'string',
    valid: ({ texts }) => (texts.some((x) => !/^[a-z]+$/.test(x)) ? 'Texts: each one needs at least one letter, and only small letters from a to z.' : texts.join('').length > 20000 ? 'Texts: at most 20,000 letters in all of them together.' : undefined),
  },
  examples: [
    { in: { texts: ['tea', 'eat', 'sea'] }, out: 'ea', why: '“ea” stands at the end of “tea” and “sea” and at the front of “eat”. No piece of three letters is in all of them.' },
    { in: { texts: ['tonus', 'justone', 'bus'] }, out: 'us', why: 'The first two share “ton”, but “bus” does not have it. “us” stands in all three.' },
    { in: { texts: ['anan', 'nut'] }, out: 'n', why: '“an” comes twice, but both times in the first text. The second one has no a at all.' },
    { in: { texts: ['tac', 'cat'] }, out: 'a', why: 'Each of the letters t, a and c is in both texts, and no two of them stand side by side in the same order. Of a, c and t the a is first in the dictionary.' },
    { in: { texts: ['fig', 'plum'] }, out: '', why: 'The two have no letter in common.' },
  ],
  hidden: [
    { name: 'One letter each, equal', in: { texts: ['o', 'o'] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'One text begins the other', in: { texts: ['aa', 'aab'] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Four letters, four answers', in: { texts: ['poem', 'mope'] }, breaks: 'Code that returns the first one of the first text when several pieces are equally long.', catches: ['Of equally long pieces returns the first one of the first text'] },
    { name: 'Several of the same length', in: { texts: ['cat', 'tac', 'act'] }, breaks: 'Code that returns the first one of the first text when several pieces are equally long.', catches: ['Of equally long pieces returns the first one of the first text'] },
    { name: 'Only across the border of two texts', in: { texts: ['ab', 'cbc'] }, breaks: 'Code that lets a piece run on into the next text.', catches: ['Lets a piece run on into the next text'] },
    { name: 'Another piece across the border', in: { texts: ['son', 'dandy'] }, breaks: 'Code that counts lines that begin alike, not the texts they come from.', catches: ['Counts lines that begin alike, not the texts they come from', 'Lets a piece run on into the next text'] },
    { name: 'The last text is the shortest', in: { texts: ['seasideroad', 'roadseaside', 'roadmap', 'broad'] }, breaks: 'Code that shares the first two, then the result with the third.', catches: ['Shares the first two, then the result with the third'] },
    { name: 'The first two share something longer', in: { texts: ['flowersun', 'sunflower', 'sunny', 'thesun'] }, breaks: 'Code that shares the first two, then the result with the third.', catches: ['Shares the first two, then the result with the third'] },
    { name: 'Ten texts', in: { texts: ['rainbow', 'train', 'drain', 'brain', 'grains', 'rain', 'raincoat', 'rainy', 'sprain', 'terrain'] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Ways that are right but too slow. “Try the pieces of the first text, longest first” runs out of time here.', catches: ['try-pieces'], near: ['how-far-in-each-text: python'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: '“Try the pieces of the first text, longest first” and “How far can each place be followed in each text” run out of time here in some languages.', catches: ['try-pieces', 'how-far-in-each-text: python', 'Counts lines that begin alike, not the texts they come from'] },
  ],
  random(r, n) {
    if (!n) return { texts: r.list(r.int(2, 3), () => r.word(r.int(1, 4), r.pick(['ab', 'abc', 'abc']))) }
    const k = Math.min(r.int(3, 4), n), size = Math.floor(n / k), piece = r.word(Math.max(1, size >> 3), 'abc')
    return { texts: range(0, k).map((t) => { const all = t ? size : n - size * (k - 1), at = r.int(0, all - piece.length); return r.word(at, 'abcd') + piece + r.word(all - at - piece.length, 'abcd') }) }
  },
  worst: (n) => ({ texts: ['a'.repeat(n >> 1), 'ab'.repeat(n).slice(0, n - (n >> 1))] }),
  approaches: [{ code: { js: `
function sortEndings(codes) {
  const n = codes.length, rank = [...codes];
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

function commonBeginnings(codes, order) {
  const n = codes.length, line = [], shared = new Array(n).fill(0);
  order.forEach((i, k) => { line[i] = k; });
  let same = 0;
  for (let i = 0; i < n; i++) {
    if (line[i] === 0) continue;
    const j = order[line[i] - 1];
    while (Math.max(i, j) + same < n && codes[i + same] === codes[j + same]) same++;
    shared[line[i]] = same;
    same = Math.max(0, same - 1);
  }
  return shared;
}

function longestShared(texts) {
  const joined = [], owner = [], rest = [];
  texts.forEach((text, t) => {
    for (let i = 0; i <= text.length; i++) {
      joined.push(i < text.length ? text.charCodeAt(i) : 1);   //@ join
      owner.push(t);
      rest.push(text.length - i);
    }
  });

  const order = sortEndings(joined);                      //@ sort
  const same = commonBeginnings(joined, order);
  const near = new Array(texts.length).fill(0);
  let best = 0, where = 0;
  order.forEach((i, k) => {
    for (let t = 0; t < near.length; t++) near[t] = Math.min(near[t], same[k]);   //@ near
    near[owner[i]] = rest[i];                             //@ near
    const least = Math.min(...near);
    if (least > best) {
      best = least;                                       //@ keep
      where = i;
    }
  });
  return String.fromCharCode(...joined.slice(where, where + best));   //@ end
}
` } }],
}
