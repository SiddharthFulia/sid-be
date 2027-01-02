// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const letters = (n) => `${n} ${n === 1 ? 'letter' : 'letters'}`
const fibonacci = (n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
const SIGNS = 'abcdefghijklmnopqrstuvwxyz'
const MOST = 6000000000
const QUICK = `
function lookUp(line, pages) {
  const n = line.length, keys = new Float64Array(n), packed = new Float64Array(n);
  const rank = Int32Array.from(line, (letter) => letter.charCodeAt(0));  //@ sort
  const order = new Int32Array(n);
  for (let size = 1, count = 0; count < n; size *= 2) {   //@ sort
    const half = size >> 1;
    for (let i = 0; i < n; i++) {
      const after = half && i + half < n ? rank[i + half] : 0;
      keys[i] = rank[i] * (n + 200) + after;              //@ sort
      packed[i] = keys[i] * n + i;
    }
    packed.sort();                                        //@ sort
    count = 0;
    for (let row = 0, before = -1; row < n; row++) {
      const i = packed[row] % n;
      if (keys[i] !== before) count++;
      before = keys[i];
      order[row] = i;
      rank[i] = count;                                    //@ sort
    }
  }

  const same = new Int32Array(n), upTo = [0];             //@ share
  for (let i = 0, k = 0; i < n; i++) {                    //@ share
    k = rank[i] === 1 ? 0 : Math.max(0, k - 1);           //@ share
    if (rank[i] === 1) continue;
    const above = order[rank[i] - 2];                     //@ share
    while (Math.max(i, above) + k < n && line[i + k] === line[above + k]) k++;
    same[rank[i] - 1] = k;                                //@ share
  }
  for (let row = 0; row < n; row++) {                     //@ sum
    upTo.push(upTo[row] + n - order[row] - same[row]);    //@ sum
  }

  const found = pages.map(() => [-1, -1]), asked = [];
  for (let q = 0; q < pages.length; q++) {
    if (pages[q] > upTo[n]) continue;                     //@ find
    let row = 0, last = n - 1;                            //@ row
    while (row < last) {                                  //@ row
      const middle = (row + last) >> 1;
      if (upTo[middle + 1] >= pages[q]) last = middle;
      else row = middle + 1;
    }
    asked.push([same[row] + pages[q] - upTo[row], row, q]);  //@ row
  }
  asked.sort((a, b) => b[0] - a[0]);

  const group = Array.from({ length: n }, (_, row) => row), first = order.slice();
  const head = (row) => {
    while (group[row] !== row) row = group[row] = group[group[row]];
    return row;
  };
  const borders = group.slice(1).sort((a, b) => same[a] - same[b]);
  for (const [length, row, q] of asked) {
    while (borders.length && same[borders[borders.length - 1]] >= length) {  //@ unite
      const below = head(borders.pop()), above = head(below - 1);  //@ join
      group[below] = above;                               //@ join
      first[above] = Math.min(first[above], first[below]);  //@ join
    }
    found[q] = [first[head(row)], length];                //@ place
  }
  return found;                                           //@ end
}
`
export default {
  level: 'hard',
  sections: ['binary-search', 'strings'],
  call: {
    name: 'lookUp',
    takes: {
      line: { type: 'string', label: 'Line', least: 1, upTo: 100000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      pages: { type: 'long[]', label: 'Pages', least: 1, upTo: 100000, min: 1, max: MOST, most: 5 },
    },
    gives: 'int[][]',
  },
  examples: [
    { in: { line: 'oppop', pages: [2, 6, 10, 12] }, out: [[0, 2], [1, 1], [1, 3], [-1, -1]], why: 'The book has 11 pages: o, op, opp, oppo, oppop, p, po, pop, pp, ppo, ppop. Page 2 is “op”. It stands at 3 as well, but first at 0.' },
    { in: { line: 'eeee', pages: [4, 6, 2] }, out: [[0, 4], [-1, -1], [0, 2]], why: 'There are only four different pieces: e, ee, eee and eeee.' },
    { in: { line: 'dab', pages: [4, 6] }, out: [[0, 1], [0, 3]], why: 'The pages are a, ab, b, d, da, dab. All letters are different, so every piece has one place.' },
  ],
  hidden: [
    { name: 'One letter', in: { line: 'u', pages: [2, 1] }, breaks: 'Code that reads behind the end of the book. It has one page here.', catches: ['Gives the last piece for a page that is not there'] },
    { name: 'Equal letters', in: { line: 'lllll', pages: [5, 1, 3, 6] }, breaks: 'Giving a page to every place. 15 pieces can be cut out, but only five are different.', catches: ['Gives equal pieces a page each', 'Takes the place of the sorted ending'] },
    { name: 'The first place is the third in the list', in: { line: 'sussex', pages: [3] }, breaks: 'Looking only at the next ending. Of the three that begin with s, the one at 0 stands last.', catches: ['Looks only one line further down', 'Takes the place of the sorted ending'] },
    { name: 'Long before short', in: { line: 'mild', pages: [3, 7] }, breaks: 'Sorting by length first. “ild” comes before “l” in a dictionary.', catches: ['Sorts the short pieces first'] },
    { name: 'The same page twice', in: { line: 'deeded', pages: [8, 1, 8, 15] }, breaks: 'Returning the answers in the order in which they were worked out.', catches: ['Returns the answers from long to short'] },
    { name: 'The last page and the one behind it', in: { line: 'ororo', pages: [9, 10] }, breaks: 'Being off by one page at the end of the book.', catches: ['Gives the last piece for a page that is not there'] },
    { name: 'Every page of a book', in: { line: 'abcabab', pages: range(1, 26) }, breaks: 'Being off by one where one ending stops and the next one begins. Every border is asked here.', catches: ['Gives equal pieces a page each', 'Looks only one line further down'] },
    { name: '200 letters of two kinds', size: 200, make: (r, n) => ({ line: r.word(n, 'ab'), pages: r.ints(n, 1, Math.max(1, (n * n) >> 1)) }), breaks: 'Every small mistake about the first place. Short pieces stand at dozens of places here.', catches: ['Takes the place of the sorted ending', 'Returns the answers from long to short'] },
    { name: 'Largest size, letters by chance', size: 100000, make: (r, n) => ({ line: r.word(n, SIGNS), pages: [MOST, ...r.ints(n - 1, 1, (n * (n + 1)) / 2)] }), breaks: 'Adding up the pages in 32 bits. This book has nearly 5 billion of them.', catches: ['Adds up in 32 bits', 'a-tree-of-all-pieces'] },
    { name: 'Largest size, two kinds of letters', size: 100000, make: (r, n) => ({ line: r.word(n, 'ab'), pages: r.ints(n, 1, (n * (n + 1)) / 2) }), breaks: 'Writing the pieces down, or a tree with a point for each of them.', catches: ['Adds up in 32 bits', 'a-tree-of-all-pieces'] },
    { name: 'Largest size, one different letter', size: 100000, make: (r, n) => ({ line: `${'a'.repeat(n >> 1)}b${'a'.repeat(Math.max(0, n - (n >> 1) - 1))}`, pages: r.ints(n, 1, Math.max(1, Math.floor((n * n) / 4))) }), breaks: 'Comparing endings letter by letter. Two of them often share tens of thousands of letters.', catches: ['Adds up in 32 bits', 'a-tree-of-all-pieces'] },
    { name: 'Largest size, equal letters', size: 100000, make: (r, n) => ({ line: 'a'.repeat(n), pages: r.ints(n, 1, n + 9) }), want: ({ line, pages }) => pages.map((p) => (p <= line.length ? [0, p] : [-1, -1])), breaks: 'Going over all endings with the piece to find the first place. There are up to 100,000 of them.', catches: ['a-tree-of-all-pieces'] },
    { name: 'Largest size, repeats at many distances', size: 100000, make: (r, n) => ({ line: fibonacci(n), pages: r.ints(n, 1, Math.floor((n * n) / 4)) }), breaks: 'Sorting the endings by comparing them in full. This line repeats itself after 1, 2, 3, 5, 8, 13 letters and so on.', catches: ['a-tree-of-all-pieces'] },
  ],
  random(r, n = r.int(1, 7)) {
    const line = r.word(n, r.pick(['ab', 'abc', 'aab']))
    return { line, pages: r.ints(n > 8 ? n : r.int(1, 4), 1, Math.max(2, (n * (n + 1)) / 2 + 1)) }
  },
  worst: (n) => ({ line: 'a'.repeat(n), pages: [1, n] }),
  approaches: [{ code: { js: QUICK } }],
}
