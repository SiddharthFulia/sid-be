// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const soup = (r, high, wide, part = 0.4) => range(0, high).map(() => range(0, wide).map(() => (r.chance(part) ? '#' : '.')).join(''))
export default {
  level: 'very hard',
  sections: ['hashing', 'design'],
  call: {
    name: 'livingCells',
    takes: {
      start: { type: 'string[]', label: 'The start', least: 1, upTo: 10, most: 5 },
      rounds: { type: 'int', label: 'Rounds', min: 0, max: 1000000000 },
    },
    gives: 'long',
    valid({ start }) {
      if (!start[0].length || start.some((row) => row.length !== start[0].length)) return 'Start: all rows need the same number of cells, at least one.'
      if (start[0].length > 10) return 'Start: at most 10 cells in a row.'
      if (start.some((row) => /[^#.]/.test(row))) return 'Start: use # for a living cell and . for a dead one.'
    },
  },
  examples: [
    { in: { start: ['##.', '#.#', '.##', '##.'], rounds: 5 }, out: 18, why: 'The numbers are 8 at the start and then 8, 10, 12, 14 and 18.' },
    { in: { start: ['###.', '#...', '#.##'], rounds: 9999 }, out: 28, why: 'After some hundred rounds 18 cells stay near the start for good. Two flyers of 5 cells each have left, and they never stop.' },
    { in: { start: ['#..#', '..##', '.##.', '##.#'], rounds: 9999 }, out: 6, why: 'The cells never come to rest. From the first round on the number changes between 6 and 8 for ever, and after an odd number of rounds it is 6.' },
    { in: { start: ['###', '##.', '..#', '###'], rounds: 9999 }, out: 0, why: 'After 6 rounds no cell is left, and nothing can come to life again.' },
  ],
  hidden: [
    { name: 'No round at all', in: { start: ['#.#', '.#.', '##.'], rounds: 0 }, breaks: 'Playing at least one round. Here the start itself is counted.' },
    { name: 'One cell alone', in: { start: ['#'], rounds: 1000000000 }, breaks: 'A start of one cell. It dies in the first round, and a land of one cell has no quarters.' },
    { name: 'Nobody lives', in: { start: ['....', '....'], rounds: 1000000000 }, breaks: 'An empty land. All its blocks look alike.' },
    { name: 'Seven rounds', in: { start: ['##.', '.##', '.##', '..#'], rounds: 7 }, breaks: 'A number of rounds that is not a power of two. It takes jumps of 1, 2 and 4 rounds.', catches: ['Jumps only once, by the largest power of two'] },
    { name: 'The same block, another jump', in: { start: ['.##.', '##.#', '.##.'], rounds: 21 }, breaks: 'Remembering a block without the length of the jump. Here the same block comes up with jumps of 1, 4 and 16 rounds.', catches: ['Remembers a block without the length of the jump'] },
    { name: 'Some hundred rounds', size: 10, make: () => ({ start: ['.#...#', '.##.#.', '.###..', '....##'], rounds: 447 }), breaks: 'Eight jumps one after the other, while the cells are still in full motion. An error in any of them changes the number.', catches: ['Keeps the land as large as it is', 'Lets a cell count itself'] },
    { name: 'Nothing but a flyer', size: 10, make: () => ({ start: ['#.#', '.##', '.#.'], rounds: 1000000000 }), want: () => 5, breaks: 'A land that ends somewhere. The flyer leaves every table, and its 5 cells still count.', catches: ['round-by-round', 'Keeps the land as large as it is', 'Lets a cell count itself'] },
    { name: 'All bits are set', size: 10, make: () => ({ start: ['#.####', '.##.#.', '#.##.#', '....#.', '######'], rounds: 536870911 }), want: () => 113, breaks: 'Stopping after one jump. This number of rounds needs 29 jumps, each of another length.', catches: ['round-by-round', 'Remembers a block without the length of the jump'] },
    { name: 'It beats for ever', size: 10, make: () => ({ start: ['##.##', '##.#.', '.#.#.', '###..'], rounds: 999999999 }), want: () => 193, breaks: 'Waiting until the number stands still. In the end it goes up and down between 191 and 193 without end.', catches: ['round-by-round', 'Plays 500 rounds and takes that number'] },
    { name: 'It grows for ever', size: 10, make: () => ({ start: ['#.###', '....#', '##...', '#.##.', '#.#.#'], rounds: 1000000000 }), want: () => 111111225, breaks: 'Expecting that the cells come to rest. This start leaves squares behind it all the time, and in the end over a hundred million cells live.', catches: ['round-by-round', 'Plays 500 rounds and takes that number', 'Keeps the land as large as it is'] },
    { name: 'It stirs for a long time', size: 10, make: () => ({ start: ['..#..#', '#..#..', '#.##.#', '#..#..', '.##.#.', '#..#.#', '###.#.'], rounds: 1000000000 }), want: () => 205, breaks: 'Working out equal squares again. This start needs over 1,500 rounds to come to rest, and 205 cells live by then.', catches: ['round-by-round', 'Plays 500 rounds and takes that number'] },
    { name: 'By chance, ten by ten', size: 10, make: (r, n) => ({ start: soup(r, Math.min(n, 10), Math.min(n, 10), 0.35), rounds: r.int(500000000, 1000000000) }), breaks: 'A larger start with any number of rounds.', catches: ['round-by-round'] },
  ],
  random(r, n) {
    if (n) return { start: soup(r, Math.min(n, 10), Math.min(n, 10), 0.35), rounds: 1000000000 }
    return { start: soup(r, r.int(1, 5), r.int(1, 5), r.pick([0.4, 0.6])), rounds: r.pick([r.int(0, 8), r.int(0, 50)]) }
  },
  worst(n) {
    return { start: range(0, Math.min(n, 10)).map((i) => range(0, Math.min(n, 10)).map((j) => ((i * i + 3 * j * j + i * j) % 7 < 3 ? '#' : '.')).join('')), rounds: 1000000000 }
  },
  approaches: [{ code: { js: `
function livingCells(start, rounds) {
  const parts = [null, null], level = [0, 0], count = [0, 1];                        // 0 and 1 are single cells
  const number = new Map(), known = new Map();

  function join(a, b, c, d) {            // the number of the block with these four quarters
    const key = a + ',' + b + ',' + c + ',' + d;
    if (!number.has(key)) {
      number.set(key, parts.length);     //@ join
      parts.push([a, b, c, d]);          //@ join
      level.push(level[a] + 1);          //@ join
      count.push(count[a] + count[b] + count[c] + count[d]);                         //@ join
    }
    return number.get(key);
  }
  // four neighbours of a grid as one block
  const square = (g, r, c) => join(g[r][c], g[r][c + 1], g[r + 1][c], g[r + 1][c + 1]);

  function build(r, c, size) {
    if (size === 1) return start[r]?.[c] === '#' ? 1 : 0;
    const h = size / 2, corners = [[r, c], [r, c + h], [r + h, c], [r + h, c + h]];
    return join(...corners.map(([y, x]) => build(y, x, h)));
  }
  function blank(size) {
    const e = size ? blank(size - 1) : 0;
    return size ? join(e, e, e, e) : 0;
  }
  function wrap(k) {                     // the same cells with empty land around them
    const [a, b, c, d] = parts[k], e = blank(level[k] - 1);
    return join(join(e, e, e, a), join(e, e, b, e), join(e, c, e, e), join(d, e, e, e));
  }
  function middle(k) {
    const [a, b, c, d] = parts[k];
    return join(parts[a][3], parts[b][2], parts[c][1], parts[d][0]);
  }

  function later(k, jump) {              // the middle of block k, 2 ** jump rounds later
    if (!count[k]) return parts[k][0];
    const most = level[k] - 2, j = Math.min(jump, most), key = k * 64 + j;
    if (known.has(key)) return known.get(key);               //@ known
    const g = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (
      parts[parts[k][(r & 2) + (c >> 1)]][(r & 1) * 2 + (c & 1)])));
    let out = [[0, 0], [0, 1], [1, 0], [1, 1]];
    if (most === 0) {                    // 4 by 4 cells: play one round
      out = out.map(([r, c]) => {
        let near = 0;
        for (let y = r; y < r + 3; y++) near += g[y][c] + g[y][c + 1] + g[y][c + 2];   //@ play
        return near === 3 || (near === 4 && g[r + 1][c + 1]) ? 1 : 0;                //@ play
      });
    } else {
      const nine = [0, 1, 2].map((r) => [0, 1, 2].map((c) => later(square(g, r, c), j)));        //@ nine
      out = out.map(([r, c]) => square(nine, r, c));         //@ nine
      out = out.map((x) => (j === most ? later(x, j) : middle(x)));                  //@ four
    }
    known.set(key, join(...out));
    return known.get(key);
  }

  let size = 4;
  while (size < Math.max(start.length, start[0].length)) size *= 2;
  let land = build(0, 0, size);          //@ build
  for (let j = 0; 2 ** j <= rounds; j++) {
    if (!((rounds >> j) & 1)) continue;
    while (level[land] < j + 1) land = wrap(land);
    land = later(wrap(wrap(land)), j);   //@ jump
  }
  return count[land];                    //@ done
}
` } }],
}
