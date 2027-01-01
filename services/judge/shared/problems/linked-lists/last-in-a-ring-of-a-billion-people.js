// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'lastPlayer',
    takes: {
      n: { type: 'long', label: 'Players', min: 1, max: 1000000000000000, most: 12 },
      k: { type: 'int', label: 'Every how many', min: 1, max: 1000, most: 99 },
    },
    gives: 'long',
  },
  examples: [
    { in: { n: 11, k: 3 }, out: 7, why: 'Out are 3, 6 and 9 in the first round, then 1, 5, 10, 4, 11, 8 and 2. Player 7 is left.' },
    { in: { n: 5, k: 9 }, out: 2, why: 'The light goes round almost twice before it has counted to 9, and stops at player 4. Then 5, 3 and 1 are out.' },
    { in: { n: 12, k: 1 }, out: 12, why: 'Every player counted is out at once, in the order 1, 2, 3 and so on. The last one is player 12.' },
  ],
  hidden: [
    { name: 'One player', in: { n: 1, k: 1000 }, breaks: 'A game that is played although nobody has to leave. The only player has won.' },
    { name: 'Two players, an even count', in: { n: 2, k: 1000 }, breaks: 'Taking the wrong side of two. The light ends on player 2, so player 1 is left.', catches: ['Goes on with the one who is out'] },
    { name: 'Every second one', in: { n: 10, k: 2 }, breaks: 'A last jump that does not stop at n. The next wrap would come only behind a larger ring.', catches: ['Jumps past the last ring'] },
    { name: 'The place at the very end', in: { n: 13, k: 3 }, breaks: 'One size too many in a jump. In a ring of 13 the winner stands at the last place, and the next size begins at the front.', catches: ['Jumps one size too far'] },
    { name: 'Far more words than players', in: { n: 7, k: 999 }, breaks: 'Taking away the size once instead of taking the remainder. The light goes round 142 times before one player is out.', catches: ['Subtracts the size only once'] },
    { name: 'As many players as the count', in: { n: 1000, k: 1000 }, breaks: 'A border between two ways of calculating that is off by one. In the first round exactly one player is out.' },
    { name: 'Just behind a power of two', in: { n: 65537, k: 2 }, breaks: 'A jump that lands behind the end. For every second one the winner begins anew at 1 with each power of two.', catches: ['Jumps one size too far'] },
    { name: 'Each one is out', size: 1000000000000000, make: (r, n) => ({ n, k: 1 }), want: ({ n }) => n, breaks: 'Dividing by k − 1, which is 0 here. Or adding 1 a million billion times.', catches: ['one-size-at-a-time'] },
    { name: 'A billion players', size: 1000000000, make: (r, n) => ({ n, k: 7 }), breaks: 'One step for each size. That makes a billion divisions.', catches: ['one-size-at-a-time'] },
    { name: 'More than 32 bits', size: 6000000000, make: (r, n) => ({ n, k: 12 }), breaks: 'Whole numbers with 32 bits. They end a little above 2 billion, and there are 6 billion players.', catches: ['one-size-at-a-time', 'Calculates with 32 bits'] },
    { name: 'Largest ring, every second one', size: 1000000000000000, make: (r, n) => ({ n, k: 2 }), want: ({ n }) => 2 * (n - 2 ** Math.floor(Math.log2(n))) + 1, breaks: 'Jumps that are too long or too short. Every size up to a power of two belongs to one jump, and the last one ends in the middle.', catches: ['one-size-at-a-time', 'Jumps past the last ring', 'Jumps one size too far', 'Calculates with 32 bits'] },
    { name: 'Largest ring, longest count', size: 1000000000000000, make: (r, n) => ({ n, k: 1000 }), breaks: 'A recursion with one call for each round. 27,000 rounds lie between this ring and one with fewer than 1,000 players.', catches: ['one-size-at-a-time', 'Goes on with the one who is out', 'Calculates with 32 bits'] },
    { name: 'Almost the largest ring', size: 999999999999989, make: (r, n) => ({ n, k: 641 }), breaks: 'Calculating with fractions that are rounded. One place wrong in an early ring is a wrong player at the end.', catches: ['one-size-at-a-time', 'Jumps one size too far'] },
  ],
  random: (r, n = r.int(1, 12)) => ({ n, k: r.int(1, r.chance(0.5) ? 4 : 30) }),
  worst: (n) => ({ n, k: 3 }),
  approaches: [{ code: { js: `
function lastPlayer(n, k) {
  if (k === 1) return n;                       //@ one
  const sizes = [];
  let left = n;
  while (left >= k) {
    sizes.push(left);                          //@ round
    left -= Math.floor(left / k);              //@ round
  }
  let place = 0;
  for (let size = 2; size <= left; size++) {
    place = (place + k) % size;                //@ small
  }
  while (sizes.length) {
    const size = sizes.pop(), rest = size % k;
    if (place < rest) {
      place += size - rest;                    //@ rest
    } else {
      place -= rest;                           //@ back
      place += Math.floor(place / (k - 1));    //@ back
    }
  }
  return place + 1;                            //@ end
}
` } }],
}
