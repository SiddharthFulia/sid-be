// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function placesOf(grid) {
  const height = grid.length, width = grid[0].length, places = []
  const lines = [...grid.map((_, r) => Array.from({ length: width }, (__, c) => [r, c])), ...Array.from({ length: width }, (_, c) => grid.map((__, r) => [r, c]))]
  for (const line of lines) {
    let run = []
    for (const cell of [...line, null]) {
      if (cell && grid[cell[0]][cell[1]] === '.') run.push(cell)
      else { if (run.length > 1) places.push(run); run = [] }
    }
  }
  return places
}
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
function filled(rows, { grid, words }) {
  if (!Array.isArray(rows) || rows.length !== grid.length) return false
  if (rows.some((row, r) => typeof row !== 'string' || row.length !== grid[r].length || [...row].some((x, c) => (grid[r][c] === '#' ? x !== '#' : !/[a-z]/.test(x))))) return false
  return placesOf(grid).map((place) => place.map(([r, c]) => rows[r][c]).join('')).sort().join() === [...words].sort().join()
}
function small(r) {
  for (;;) {
    const height = r.int(1, 5), width = r.int(2, 5), dark = r.pick([0.2, 0.35, 0.5])
    let grid = Array.from({ length: height }, () => r.list(width, () => (r.chance(dark) ? '#' : '.')).join(''))
    const inside = new Set(placesOf(grid).flat().map(String))
    grid = grid.map((row, y) => [...row].map((x, c) => (x === '.' && !inside.has(`${y},${c}`) ? '#' : x)).join(''))
    const places = placesOf(grid)
    if (!places.length || places.length > 6) continue
    const letters = grid.map((row) => [...row].map(() => r.pick([...'aeinst'])))
    const words = places.map((place) => place.map(([y, c]) => letters[y][c]).join(''))
    if (r.chance(0.2)) { const i = r.int(0, words.length - 1); words[i] = r.pick([...'aeinst']) + words[i].slice(1) }
    if (new Set(words).size === words.length) return { grid, words: r.shuffle(words) }
  }
}
function lattice(seed, from = 'aeilnorst') {
  let x = seed
  const next = (n) => { x = (x * 48271) % 2147483647; return x % n }
  const grid = Array.from({ length: 15 }, (_, r) => Array.from({ length: 15 }, (__, c) => ((r % 2 === 0 && r < 12 && c !== 7) || c % 2 === 0 ? '.' : '#')).join(''))
  const rows = grid.map((row) => [...row].map((c) => (c === '#' ? '#' : from[next(from.length)])).join(''))
  const words = placesOf(grid).map((place) => place.map(([r, c]) => rows[r][c]).join(''))
  for (let i = words.length - 1; i > 0; i--) { const j = next(i + 1);[words[i], words[j]] = [words[j], words[i]] }
  return { grid, rows, words }
}
function spoilt(seed, from) {
  const { grid, words } = lattice(seed, from), i = words.findIndex((word) => word.length === 15)
  return { grid, words: words.map((word, k) => (k === i ? `${word.slice(0, 4)}${word[4] === 'a' ? 'e' : 'a'}${word.slice(5)}` : word)) }
}
const at = (cells) => cells.map(([r, c]) => [r, c])
export default {
  level: 'hard',
  sections: ['strings', 'matrices'],
  call: {
    name: 'fillCrossword',
    takes: {
      grid: { type: 'string[]', label: 'Rows of the grid', least: 1, upTo: 15, most: 5 },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 20, most: 6 },
    },
    gives: 'string[]',
    valid({ grid, words }) {
      const width = grid[0].length
      if (width < 1 || width > 15 || grid.some((row) => row.length !== width)) return 'All rows have the same length, up to 15 cells.'
      if (grid.some((row) => /[^#.]/.test(row))) return 'The grid consists of # and . only.'
      if (words.some((word) => !/^[a-z]{2,15}$/.test(word))) return 'A word has 2 to 15 small letters.'
      if (new Set(words).size < words.length) return 'All words are different.'
      const places = placesOf(grid), inside = new Set(places.flat().map(String))
      if (places.length !== words.length) return `There are as many words as places. This grid has ${places.length}.`
      if (grid.some((row, r) => [...row].some((x, c) => x === '.' && !inside.has(`${r},${c}`)))) return 'Every white cell belongs to a word.'
    },
  },
  same: (got, want, input) => (want.length === 0 ? Array.isArray(got) && got.length === 0 : filled(got, input)),
  examples: [
    { in: { grid: ['....#', '.#.#.', '.....', '.#.#.'], words: ['toad', 'kiwi', 'dew', 'whale', 'kite'] }, out: ['kite#', 'i#o#d', 'whale', 'i#d#w'], why: 'Across stand kite and whale, down kiwi, toad and dew. The four crossings agree.' },
    { in: { grid: ['...', '.#.', '...'], words: ['sea', 'owl', 'ant', 'hen'] }, out: [], why: 'Two words have to begin with the same letter, for they meet in the corner at the top left. No two of these do.' },
    { in: { grid: ['.#', '..', '#.'], words: ['no', 'on', 'go'] }, out: ['g#', 'on', '#o'], why: 'on goes across, go and no go down. In the first and the last row a white cell stands alone, so nothing is read across there.' },
  ],
  hidden: [
    { name: 'One word down', in: { grid: ['.', '.', '.'], words: ['elk'] }, breaks: 'Looking only for words across. In this grid each row has a single cell, and the word stands upright.', catches: ['Fills only the places across'] },
    { name: 'Two words in one row', in: { grid: ['..#...'], words: ['fog', 'by'] }, breaks: 'Taking a whole row for one place. A black cell ends a place, and the next one begins behind it.' },
    { name: 'Two by two', in: { grid: ['..', '..'], words: ['in', 'no', 'it', 'to'] }, breaks: 'Writing a word where its length fits without looking at the letters there. All four words meet each other.', catches: ['Writes over the letters of crossing words', 'Never takes a word back', 'Fills only the places across'] },
    { name: 'Two rows apart', in: { grid: ['...', '###', '...'], words: ['rye', 'oat'] }, breaks: 'Using the first word again. Nothing crosses here, so rye in both rows looks right.', catches: ['Uses a word more than once'] },
    { name: 'Lonely cells in every row', in: { grid: ['.#.#.', '.#.#.'], words: ['up', 'on', 'it'] }, breaks: 'Looking for words with one letter. The cells stand alone in their rows and belong only to words that go down.', catches: ['Takes single cells for places'] },
    { name: 'One letter, two words', in: { grid: ['.....', '.##..'], words: ['no', 'to', 'ocean', 'at', 'or'] }, breaks: 'Wiping a word out completely. Its letters in the first row belong to ocean and have to stay.', catches: ['Wipes out the letters of crossing words'] },
    { name: 'Three turns', in: { grid: ['.##', '...', '#..'], words: ['pig', 'go', 'to', 'it', 'up'] }, breaks: 'Putting black or empty cells back instead of the letters that were there. The letters of pig are needed again.', catches: ['Wipes out the letters of crossing words'] },
    { name: 'No black cell', in: { grid: ['...', '...', '...'], words: ['hat', 'ago', 'ham', 'age', 'ton', 'men'] }, breaks: 'Every letter belongs to two words, and all six have three letters. A word that is laid down too early has to go again.', catches: ['Never takes a word back'] },
    { name: 'The crossing never fits', in: { grid: ['...', '#.#', '#.#'], words: ['tip', 'oak'] }, breaks: 'Returning a grid that is half full. Neither word has the first letter of the other in its middle.', catches: ['Writes over the letters of crossing words'] },
    { name: 'Fifteen by fifteen', make: () => { const { grid, words } = lattice(15838); return { grid, words } }, want: () => lattice(15838).rows, breaks: 'Filling all places across first. Twelve words of seven letters go there in 479 million ways, and no two of them cross.', catches: ['places-in-order'] },
    { name: 'One wrong letter', make: () => spoilt(7919), want: () => [], breaks: 'Going through all ways to spread the twelve words before one can say that there is no filling.', catches: ['places-in-order'] },
    { name: 'Only three different letters', make: () => spoilt(31676, 'eno'), want: () => [], breaks: 'Trusting that letters alone cut enough. With e, n and o only, many words fit at first, and the place to fill next has to be chosen anew each time.', catches: ['places-in-order'] },
  ],
  random: (r) => small(r),
  approaches: [{ code: { js: `
function findPlaces(grid) {
  const height = grid.length, width = grid[0].length, places = [];
  function look(start, step, count) {
    let run = [];
    for (let i = 0; i <= count; i++) {
      const cell = start + i * step;
      if (i < count && grid[Math.floor(cell / width)][cell % width] === '.') run.push(cell);
      else {
        if (run.length > 1) places.push(run);
        run = [];
      }
    }
  }
  for (let r = 0; r < height; r++) look(r * width, 1, width);
  for (let c = 0; c < width; c++) look(c, width, height);
  return places;
}

function fillCrossword(grid, words) {
  const places = findPlaces(grid);                        //@ places
  const letters = [...grid.join('')], used = new Set();
  const fits = (word, place) => word.length === place.length
    && place.every((cell, i) => letters[cell] === '.' || letters[cell] === word[i]);
  const write = (text, place) => place.forEach((cell, i) => { letters[cell] = text[i]; });

  function fill(left) {
    if (left.length === 0) return true;                   //@ full
    let best = null, choices = [];
    for (const place of left) {                           //@ count
      const fitting = words.filter((word) => !used.has(word) && fits(word, place));   //@ count
      if (best === null || fitting.length < choices.length) {   //@ count
        best = place;                                     //@ count
        choices = fitting;                                //@ count
      }
    }
    for (const word of choices) {
      const before = best.map((cell) => letters[cell]);   //@ write
      write(word, best);                                  //@ write
      used.add(word);                                     //@ write
      if (fill(left.filter((place) => place !== best))) return true;
      write(before, best);                                //@ back
      used.delete(word);                                  //@ back
    }
    return false;                                         //@ stuck
  }

  if (!fill(places)) return [];                           //@ none
  const width = grid[0].length;                           //@ end
  return grid.map((_, r) => letters.slice(r * width, (r + 1) * width).join(''));   //@ end
}
` } }],
}
