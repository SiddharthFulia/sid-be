// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['matrices'],
  call: {
    name: 'canTrace',
    takes: {
      grid: { type: 'string[]', label: 'Rows of letters', least: 1, upTo: 6, most: 5 },
      word: { type: 'string', label: 'Word', least: 1, upTo: 10, most: 7, letters: 'A-Z', lettersSay: 'only capital letters from A to Z' },
    },
    gives: 'bool',
    valid({ grid }) {
      if (grid.some((row) => !/^[A-Z]{1,6}$/.test(row))) return 'Rows of letters: 1 to 6 capital letters in each row.'
      if (grid.some((row) => row.length !== grid[0].length)) return 'Rows of letters: all rows need the same length.'
    },
  },
  examples: [
    { in: { grid: ['NESA', 'ECCO', 'ROOC'], word: 'COCOA' }, out: true, why: 'Begin at row 1, column 2. Go down to the O, right to the C, up to the O and up to the A.' },
    { in: { grid: ['CAT', 'OWL'], word: 'WOW' }, out: false, why: 'From the W you reach the O, but there is only one W. It would have to be used twice.' },
    { in: { grid: ['CAT', 'OWL'], word: 'COAT' }, out: false, why: 'C and O are neighbours, and so are A and T. But O and A touch only at a corner.' },
  ],
  hidden: [
    { name: 'One tile, the right letter', in: { grid: ['A'], word: 'A' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A second one is there, but too far away', in: { grid: ['ABXA'], word: 'ABA' }, breaks: 'Code that steps on the same tile twice.', catches: ['Steps on the same tile twice'] },
    { name: 'Longer than there are tiles', in: { grid: ['AB'], word: 'ABAB' }, breaks: 'Code that steps on the same tile twice.', catches: ['Steps on the same tile twice'] },
    { name: 'Two neighbours fit, one leads on', in: { grid: ['XBX', 'XAX', 'XBC'], word: 'ABC' }, breaks: 'Code that follows only the first neighbour that fits.', catches: ['Follows only the first neighbour that fits'] },
    { name: 'A wrong turn uses tiles needed later', in: { grid: ['ABC', 'BAA'], word: 'ABABC' }, breaks: 'Code that leaves the marks on when it goes back.', catches: ['Leaves the marks on when it goes back', 'Follows only the first neighbour that fits'] },
    { name: 'Another wrong turn', in: { grid: ['BBB', 'ABD', 'BCD'], word: 'ABCBD' }, breaks: 'Code that leaves the marks on when it goes back, or that follows only the first neighbour that fits.', catches: ['Leaves the marks on when it goes back', 'Follows only the first neighbour that fits'] },
    { name: 'A spiral over all tiles', in: { grid: ['SPI', 'LAR', 'SDE'], word: 'SPIREDSLA' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Only a corner away', in: { grid: ['AXX', 'XBX', 'XXC'], word: 'ABC' }, breaks: 'Code that hops diagonally as well.', catches: ['Hops diagonally as well'] },
    { name: '36 equal tiles, the last letter missing', in: { grid: Array(6).fill('AAAAAA'), word: 'AAAAAAAAAB' }, breaks: 'Code that hops diagonally as well.', catches: ['Hops diagonally as well'] },
    { name: '36 tiles, the only B in the last corner', in: { grid: [...Array(5).fill('AAAAAA'), 'AAAAAB'], word: 'AAAAAAAAAB' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
  ],
  random(r) {
    const cols = r.int(1, 4), letters = r.pick(['AB', 'AB', 'ABC'])
    return { grid: r.list(r.int(1, 3), () => r.word(cols, letters)), word: r.word(r.int(1, 6), letters) }
  },
  approaches: [{ code: { js: `
function countLetters(text) {
  const count = new Map();
  for (const letter of text) count.set(letter, (count.get(letter) ?? 0) + 1);
  return count;
}

function canTrace(grid, word) {
  const there = countLetters(grid.join(""));
  for (const [letter, needed] of countLetters(word)) {
    if (needed > (there.get(letter) ?? 0)) return false;   //@ count short
  }
  if (there.get(word[0]) > there.get(word[word.length - 1])) {   //@ turn
    word = [...word].reverse().join("");                 //@ flip
  }

  const rows = grid.length, cols = grid[0].length;
  const used = grid.map(() => Array(cols).fill(false));

  function walk(r, c, k) {
    if (r < 0 || c < 0 || r === rows || c === cols) return false;
    if (used[r][c] || grid[r][c] !== word[k]) return false;
    if (k === word.length - 1) return true;              //@ found
    used[r][c] = true;                                   //@ step
    const done = walk(r - 1, c, k + 1) || walk(r, c + 1, k + 1)
      || walk(r + 1, c, k + 1) || walk(r, c - 1, k + 1);
    used[r][c] = false;                                  //@ back
    return done;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (walk(r, c, 0)) return true;
    }
  }
  return false;                                          //@ none
}
` } }],
}
