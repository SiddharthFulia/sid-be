// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const CELLS = Array.from({ length: 16 }, (_, c) => c)
const DONE = [...CELLS.slice(1), 0]
const far = (tile, cell) => Math.abs((cell >> 2) - ((tile - 1) >> 2)) + Math.abs((cell % 4) - ((tile - 1) % 4))
const NEAR = CELLS.map((gap) => CELLS.filter((c) => Math.abs((c >> 2) - (gap >> 2)) + Math.abs((c % 4) - (gap % 4)) === 1))
const sumOf = (tiles) => tiles.reduce((sum, tile, cell) => sum + (tile ? far(tile, cell) : 0), 0)
function possible(tiles) {
  let crossed = tiles.indexOf(0) >> 2
  for (const i of CELLS) for (let j = i + 1; j < 16; j++) if (tiles[j] && tiles[j] < tiles[i]) crossed++
  return crossed % 2 === 1
}
function fewest(tiles, most) {
  const board = [...tiles], sum = sumOf(tiles)
  let limit = sum
  function search(gap, came, moves, guess) {
    if (guess === 0) return true
    for (const cell of NEAR[gap]) {
      if (cell === came) continue
      const tile = board[cell], after = guess + far(tile, gap) - far(tile, cell)
      if (moves + 1 + after > limit) continue
      board[gap] = tile
      if (search(cell, gap, moves + 1, after)) return true
      board[cell] = tile
    }
    return false
  }
  for (; limit <= most; limit += 2) if (search(tiles.indexOf(0), -1, 0, sum)) return limit
  return null
}
function mixed(r, moves) {
  const tiles = [...DONE]
  let gap = 15, came = -1
  for (let i = 0; i < moves; i++) {
    const cell = r.pick(NEAR[gap].filter((c) => c !== came))
    tiles[gap] = tiles[cell]
    tiles[cell] = 0
    came = gap
    gap = cell
  }
  return tiles
}
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'graph-search'],
  call: {
    name: 'fewestSlides',
    takes: { tiles: { type: 'int[]', label: 'Tiles, row by row', min: 0, max: 15, least: 16, upTo: 16, most: 16 } },
    gives: 'int',
    valid({ tiles }) {
      if (new Set(tiles).size < 16) return 'Each number from 0 to 15 stands on the board once.'
      if (possible(tiles) && fewest(tiles, 32) === null) return 'This board needs more than 32 moves.'
    },
  },
  examples: [
    { in: { tiles: [1, 6, 2, 3, 5, 7, 4, 8, 9, 10, 11, 0, 13, 14, 15, 12] }, out: 9, why: 'Slide 8, 4, 7, 6, 2, 3, 4, 8 and 12, in this order. The 8 lies right from the beginning and has to leave all the same.' },
    { in: { tiles: [1, 2, 3, 4, 5, 7, 6, 8, 9, 10, 11, 12, 13, 14, 15, 0] }, out: -1, why: 'Only 6 and 7 have changed places. However long you slide, these two never come right without two others going wrong.' },
    { in: { tiles: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14, 15] }, out: 3, why: 'Slide 13, 14 and 15 to the left, one after the other. The gap moves to the last cell.' },
  ],
  hidden: [
    { name: 'In order already', in: { tiles: DONE }, breaks: 'Sliding at least once. Nothing is to be done, so the answer is 0.' },
    { name: 'One slide up', in: { tiles: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 13, 14, 15, 12] }, breaks: 'Calling the board impossible because three pairs are in the wrong order. The row of the gap belongs to the check.', catches: ['Leaves the row of the gap out of the check', 'Counts the gap in the sum'] },
    { name: 'The gap in front', in: { tiles: CELLS }, breaks: 'Calling the board possible because no pair is in the wrong order. With the gap in the first row there is no way.' },
    { name: 'The sum is 2 too low', in: { tiles: [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 14, 12, 13, 10, 15, 0] }, breaks: 'Raising the limit by more than 2. The ways home add up to 4, and 6 moves are right.', catches: ['Raises the limit too fast', 'Returns the sum of the ways home'] },
    { name: 'The sum is 4 too low', in: { tiles: [1, 2, 3, 4, 5, 7, 10, 8, 9, 6, 11, 12, 13, 14, 15, 0] }, breaks: 'Raising the limit only once. Again the ways home add up to 4, but this time it takes 8 moves.', catches: ['Returns the sum of the ways home'] },
    { name: 'The sum is 6 too low', in: { tiles: [1, 3, 6, 4, 5, 2, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0] }, breaks: 'Trusting a small sum. Three tiles have to change places in a ring, and that takes 10 moves.', catches: ['Returns the sum of the ways home', 'Raises the limit too fast', 'Counts tiles in the wrong place instead'] },
    { name: 'The easy way is too long', in: { tiles: [1, 6, 2, 3, 9, 0, 7, 4, 10, 5, 11, 8, 13, 14, 15, 12] }, breaks: 'Going on with the board that looks best and taking the first way that is found. It gets there, but not in 10 moves.', catches: ['Always goes on with the smallest sum'] },
    { name: 'The easy way once more', in: { tiles: [1, 2, 4, 8, 5, 6, 3, 12, 9, 10, 15, 0, 13, 14, 7, 11] }, breaks: 'The same as before, on a board whose ways home are also too short. The fewest moves are 11.', catches: ['Always goes on with the smallest sum', 'Leaves the row of the gap out of the check'] },
    { name: 'Fourteen moves', in: { tiles: [5, 1, 3, 4, 6, 7, 11, 2, 9, 10, 0, 8, 13, 14, 15, 12] }, breaks: 'Keeping an old sum after a tile was taken back. Here the search turns back at many places before it finds the way.' },
    { name: 'Hardly mixed, yet 32 moves', make: () => ({ tiles: [1, 2, 7, 4, 5, 6, 3, 8, 10, 11, 0, 9, 13, 15, 14, 12] }), want: () => 32, breaks: 'Remembering all boards. The ways home add up to 10 only, so the limit has to be raised eleven times.', catches: ['remember-every-board'] },
    { name: 'Two pairs changed, 32 moves', make: () => ({ tiles: [1, 3, 2, 4, 5, 6, 7, 12, 9, 10, 0, 8, 14, 13, 15, 11] }), want: () => 32, breaks: 'Searching in depth without a limit that is exact, or working out the whole sum anew at each of two million boards.', catches: ['remember-every-board'] },
    { name: 'Well mixed, 32 moves', make: () => ({ tiles: [3, 6, 1, 2, 10, 11, 15, 4, 5, 13, 0, 7, 14, 9, 12, 8] }), want: () => 32, breaks: 'Walking through all boards that are 31 moves away. Here the ways home add up to 26, and that cuts nearly everything.', catches: ['remember-every-board'] },
  ],
  random(r) {
    const tiles = mixed(r, r.int(0, 11))
    if (r.chance(0.2)) {
      const [a, b] = [tiles.indexOf(r.int(1, 7)), tiles.indexOf(r.int(8, 15))];
      [tiles[a], tiles[b]] = [tiles[b], tiles[a]]
    }
    return { tiles }
  },
  approaches: [{ code: { js: `
function fewestSlides(tiles) {
  const start = tiles.indexOf(0), cells = tiles.map((_, cell) => cell);
  let sum = start >> 2;
  for (const i of cells) {
    for (const j of cells) if (i < j && tiles[j] > 0 && tiles[j] < tiles[i]) sum++;
  }
  if (sum % 2 === 0)                                      //@ check
    return -1;                                            //@ never

  const steps = (a, b) => Math.abs((a >> 2) - (b >> 2)) + Math.abs(a % 4 - b % 4);
  const near = cells.map((gap) => cells.filter((cell) => steps(gap, cell) === 1));
  const far = cells.map((tile) => cells.map((cell) => (tile ? steps(tile - 1, cell) : 0)));
  const board = [...tiles];
  let limit = 0;

  function search(gap, came, moves, guess) {
    if (guess === 0) return true;                         //@ home
    for (const cell of near[gap]) {
      if (cell === came) continue;
      const tile = board[cell];
      const after = guess + far[tile][gap] - far[tile][cell];   //@ guess
      if (moves + 1 + after <= limit) {                   //@ small
        board[gap] = tile;                                //@ slide
        board[cell] = 0;                                  //@ slide
        if (search(cell, gap, moves + 1, after)) return true;
        board[gap] = 0;                                   //@ undo
        board[cell] = tile;                               //@ undo
      }
    }
    return false;
  }

  const total = cells.reduce((all, cell) => all + far[tiles[cell]][cell], 0);   //@ sum
  limit = total;                                          //@ start
  while (!search(start, -1, 0, total))                    //@ again
    limit += 2;                                           //@ more
  return limit;                                           //@ end
}
` } }],
}
