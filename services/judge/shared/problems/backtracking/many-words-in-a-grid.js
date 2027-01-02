// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const around = (grid, [r, c]) => [[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]].filter(([y, x]) => grid[y]?.[x] !== undefined)
const cellsOf = (grid) => grid.flatMap((row, r) => [...row].map((_, c) => [r, c]))
const has = (way, at) => way.some((q) => q[0] === at[0] && q[1] === at[1])
function traced(r, grid, n) {
  const way = [r.pick(cellsOf(grid))]
  while (way.length < n) {
    const next = around(grid, way.at(-1)).filter((q) => !has(way, q))
    if (!next.length) break
    way.push(r.pick(next))
  }
  return way.map(([y, x]) => grid[y][x]).join('')
}
export default {
  level: 'hard',
  sections: ['search-trees', 'matrices'],
  call: {
    name: 'walkableWords',
    takes: {
      grid: { type: 'string[]', label: 'Rows of tiles', least: 1, upTo: 8, most: 4 },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 30, most: 5 },
    },
    gives: 'string[]',
    valid({ grid, words }) {
      if (grid.some((row) => !/^[A-Z]{1,8}$/.test(row))) return 'Rows of tiles: 1 to 8 capital letters in each row.'
      if (grid.some((row) => row.length !== grid[0].length)) return 'Rows of tiles: all rows need the same length.'
      if (words.some((word) => !/^[A-Z]{1,8}$/.test(word))) return 'Words: 1 to 8 capital letters each.'
      if (new Set(words).size < words.length) return 'Words: each word may be in the list only once.'
    },
  },
  examples: [
    { in: { grid: ['TENS', 'AOTI'], words: ['TEN', 'TENT', 'TEA', 'TOE'] }, out: ['TEN', 'TENT', 'TOE'], why: 'TEN lies in the upper row, and one step down makes TENT. For TOE begin at the lower T and go left, then up. No A touches an E along a side.' },
    { in: { grid: ['ANNA'], words: ['ANNA', 'NAN'] }, out: ['ANNA'], why: 'ANNA can be walked from the left and from the right, but it is listed once. NAN would need the same N twice.' },
    { in: { grid: ['SU', 'ON'], words: ['SUN', 'SON', 'NOUS', 'UNO'] }, out: ['SUN', 'SON', 'UNO'], why: 'O and U touch only at a corner, so there is no way for NOUS.' },
  ],
  hidden: [
    { name: 'One tile, one letter', in: { grid: ['Q'], words: ['Q'] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'No word fits', in: { grid: ['AB', 'CD'], words: ['AD', 'BC', 'ABC'] }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'A word inside a longer one', in: { grid: ['CARD'], words: ['CAR', 'CARD', 'ARC', 'A'] }, breaks: 'Code that turns back as soon as a word ends.', catches: ['Turns back as soon as a word ends'] },
    { name: 'One word, many ways', in: { grid: ['AAA', 'AAA'], words: ['AA', 'AAAAAA', 'AAAAAAA'] }, breaks: 'Code that steps on the same tile twice within a word.', catches: ['Turns back as soon as a word ends', 'Steps on the same tile twice within a word', 'Lists a word once for each way to walk it'] },
    { name: 'A wrong turn uses a tile needed later', in: { grid: ['ABC', 'BAA'], words: ['ABABC', 'ABAA', 'CBAA'] }, breaks: 'Code that leaves the marks on after a dead end.', catches: ['Lists a word once for each way to walk it', 'Leaves the marks on after a dead end'] },
    { name: 'The same tile twice', in: { grid: ['WOL'], words: ['WOW', 'LOL', 'OWL', 'LOW', 'OW'] }, breaks: 'Code that steps on the same tile twice within a word.', catches: ['Steps on the same tile twice within a word'] },
    { name: 'Dead ends between equal letters', in: { grid: ['TET', 'LTA', 'ETT'], words: ['ETTATE', 'TETL', 'LATE'] }, breaks: 'Code that lists a word once for each way to walk it.', catches: ['Lists a word once for each way to walk it', 'Leaves the marks on after a dead end'] },
    { name: 'The right way comes last', in: { grid: ['AEA', 'ATL', 'LLL'], words: ['LATLA', 'TALL', 'ALLLTA'] }, breaks: 'Code that leaves the marks on after a dead end.', catches: ['Leaves the marks on after a dead end'] },
    { name: 'Words with the same end', in: { grid: ['STONE', 'KCOLB'], words: ['STONE', 'ONE', 'BONE', 'TONE', 'CLOCK', 'LOCK', 'BLOCK'] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: '64 equal tiles, 30 words', in: { grid: Array(8).fill('AAAAAAAA'), words: ['A', 'AAAAAAAA', ...upTo(7).flatMap((k) => ['B', 'C', 'D', 'E'].map((x) => 'A'.repeat(7 - k) + x))] }, breaks: 'Code that turns back as soon as a word ends, or that lists a word once for each way to walk it.', catches: ['Turns back as soon as a word ends', 'Lists a word once for each way to walk it'] },
  ],
  same: 'any order',
  random: (r) => {
    const rows = r.int(1, 3), cols = r.int(2, 4), letters = r.pick(['AB', 'ABC', 'ABCDE']), grid = r.list(rows, () => r.word(cols, letters)), words = new Set()
    while (words.size < 2) words.add(r.chance(0.6) ? traced(r, grid, r.int(1, 5)) : r.word(r.int(1, 5), letters))
    if (r.chance(0.7)) words.add([...words][1] + r.pick([...letters]))
    if (r.chance(0.6)) words.add(traced(r, grid, r.int(3, 5)))
    return { grid, words: [...words].filter((w) => w.length <= 8) }
  },
  approaches: [{ code: { js: `
function walkableWords(grid, words) {
  const root = { kids: new Map(), word: null };
  for (const word of words) {                             //@ build
    let node = root;
    for (const letter of word) {
      if (!node.kids.has(letter)) node.kids.set(letter, { kids: new Map(), word: null });
      node = node.kids.get(letter);                       //@ build
    }
    node.word = word;
  }
  const rows = grid.length, cols = grid[0].length, found = [];
  const used = grid.map(() => Array(cols).fill(false));

  function walk(node, r, c) {
    if (r < 0 || r === rows || c < 0 || c === cols || used[r][c]) return;
    const letter = grid[r][c], child = node.kids.get(letter);   //@ step
    if (!child) return;                                   //@ cut
    if (child.word) {
      found.push(child.word);                             //@ found
      child.word = null;
    }
    used[r][c] = true;
    walk(child, r - 1, c);
    walk(child, r, c + 1);
    walk(child, r + 1, c);
    walk(child, r, c - 1);
    used[r][c] = false;                                   //@ back
    if (!child.kids.size) node.kids.delete(letter);       //@ prune
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) walk(root, r, c);
  }
  return found;                                           //@ end
}
` } }],
}
