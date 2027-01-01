// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'firstLaysLast',
    takes: { tiles: { type: 'int', label: 'Tiles in the crate', min: 1, max: 100000, most: 34 } },
    gives: 'bool',
  },
  examples: [
    { in: { tiles: 13 }, out: true, why: 'The first lays a single tile and leaves 12. Laying 9 or 4 would be wrong: then 4 or 9 are left, and the other one lays them all in one square.' },
    { in: { tiles: 7 }, out: false, why: 'Only squares of 1 and 4 fit. They leave 6 or 3, and from both the second can go down to 2. Then each lays one tile, and the last one is from the second.' },
    { in: { tiles: 27 }, out: true, why: 'The first lays 25 tiles and leaves 2. Then the second can lay only one.' },
  ],
  cases: [
    { name: 'One tile', in: { tiles: 1 } },
    { name: 'Two tiles', in: { tiles: 2 } },
    { name: 'A full square', in: { tiles: 25 } },
    { name: 'Two equal squares', in: { tiles: 8 } },
    { name: 'Odd and lost', in: { tiles: 17 } },
    { name: 'Even and won', in: { tiles: 26 } },
    { name: 'The pattern of the small ones is wrong', in: { tiles: 30 } },
    { name: 'Lost where nobody expects it', in: { tiles: 34 } },
    { name: 'Lost again', in: { tiles: 39 } },
  ],
  large: [1000, 100000],
  random: (r, n) => ({ tiles: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 30) }),
  worst: (n) => ({ tiles: n }),
  approaches: [{ code: { js: `
function firstLaysLast(tiles) {
  const wins = Array(tiles + 1).fill(false);           //@ begin
  for (let left = 0; left <= tiles; left++) {
    if (wins[left]) continue;
    let side = 1;                                      //@ lost
    while (left + side * side <= tiles) {
      wins[left + side * side] = true;                 //@ mark
      side++;
    }
  }
  return wins[tiles];                                  //@ end
}
` } }],
}
