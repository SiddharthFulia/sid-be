// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['bits', 'offline-methods'],
  call: {
    name: 'countTiles',
    takes: { n: { type: 'int', label: 'Size of the board', min: 1, max: 37, most: 13 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 5 }, out: 2, why: 'One queen stands in the middle, and the other four turn round it. There is one such board and its mirror image, out of 10 peaceful ones.' },
    { in: { n: 12 }, out: 8, why: 'There are 14,200 ways to place 12 queens in peace, and only 8 of them survive a quarter turn.' },
    { in: { n: 8 }, out: 0, why: 'None of the 92 peaceful boards of this size looks the same after a quarter turn. Some do after half a turn, but that is not enough.' },
  ],
  hidden: [
    { name: 'One queen', in: { n: 1 }, breaks: 'Asking for groups of four only. The single queen in the middle stays where she is, so this board counts.', catches: ['Leaves out boards with a middle'] },
    { name: 'The smallest four', in: { n: 4 }, breaks: 'Counting a board and its mirror image as one. There are two boards, and each is the mirror image of the other.', catches: ['Counts each four once'] },
    { name: 'Half a turn is not enough', in: { n: 6 }, breaks: 'Turning only by half. Four boards with 6 queens survive that, but none a quarter turn.' },
    { name: 'Fours and a middle, and still none', in: { n: 9 }, breaks: 'Forgetting the slanting lines. Rows and columns alone allow 12 boards here.', catches: ['Forgets the slanting lines'] },
    { name: 'Three queens too many', in: { n: 7 }, breaks: 'Filling the rest somehow. With 7 queens one stands in the middle, and 6 are no multiple of four.' },
    { name: 'Thirteen', make: () => ({ n: 13 }), want: () => 8, breaks: 'Leaving out the boards with a queen in the middle. They take part in the slanting lines as well, and here there are 8 of them.', catches: ['Leaves out boards with a middle', 'Counts each four once'], near: ['all-boards: python'] },
    { name: 'Sixteen', make: () => ({ n: 16 }), want: () => 64, breaks: 'Building all boards and turning them. There are nearly 15 million, and 64 of them are wanted.', catches: ['all-boards', 'Doubles only once'] },
    { name: 'Seventeen', make: () => ({ n: 17 }), want: () => 128, breaks: 'Looking at one direction of the slanting lines only. Each queen stands on two of them.', catches: ['all-boards', 'Looks at one slanting line only', 'Leaves out boards with a middle'] },
    { name: 'Twenty-one', make: () => ({ n: 21 }), want: () => 704, breaks: 'Doubling once for the mirror image. Each of the five fours can be turned over on its own, which makes 32.', catches: ['all-boards', 'Doubles only once'] },
    { name: 'Twenty-five', make: () => ({ n: 25 }), want: () => 3264, breaks: 'Guessing from the sizes before. With 25 rows there are fewer boards than with 24.', catches: ['all-boards', 'Looks at one slanting line only'] },
    { name: 'Thirty-four', make: () => ({ n: 34 }), want: () => 0, breaks: 'Searching where nothing can be. 34 queens cannot be put into fours, not even with one in the middle.', catches: ['all-boards', 'Ignores the two that are left over'] },
    { name: 'Thirty-six', make: () => ({ n: 36 }), want: () => 5845504, breaks: 'Trying both columns for each four. That makes up to 512 times the work, for boards that take exactly the same lines.', catches: ['all-boards', 'four-at-once'] },
    { name: 'The largest board', make: () => ({ n: 37 }), want: () => 8650752, breaks: 'The same with a queen in the middle. Here the search for pairs needs 836,026 calls, and no other board up to 37 needs more.', catches: ['all-boards', 'four-at-once', 'Leaves out boards with a middle'] },
  ],
  random: (r) => ({ n: r.chance(0.05) ? 12 : r.pick([1, 4, 5, 2, 3, 6, 7, 8, 9, 10, 1, 4, 5]) }),
  approaches: [{ code: { js: `
function countTiles(n) {
  if (n % 4 > 1) return 0;                                //@ none
  const half = Math.floor(n / 2);
  const taken = new Array(n).fill(false);                 //@ begin
  const distance = new Array(n).fill(false);

  function pair(r) {
    while (r < half && taken[r]) r++;
    if (r >= half) return 1;                              //@ full
    let boards = 0;
    for (let c = r + 1; c < half; c++) {
      const a = c - r, b = n - 1 - r - c;
      if (taken[c] || distance[a] || distance[b]) continue;
      taken[c] = distance[a] = distance[b] = true;        //@ pair
      boards += 2 * pair(r + 1);                          //@ pair
      taken[c] = distance[a] = distance[b] = false;
    }
    return boards;                                        //@ back
  }

  return pair(0);                                         //@ end
}
` } }],
}
