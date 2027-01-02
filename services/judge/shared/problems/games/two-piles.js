// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const known = ({ left, right }) => (left === right ? [] : left > right ? [1, left - right] : [2, right - left])
export default {
  level: 'easy',
  call: {
    name: 'winningMove',
    takes: {
      left: { type: 'long', label: 'Cherries in the left bowl', min: 0, max: 1000000000000000, most: 8 },
      right: { type: 'long', label: 'Cherries in the right bowl', min: 0, max: 1000000000000000, most: 8 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { left: 7, right: 4 }, out: [1, 3], why: 'Take 3 cherries out of the left bowl, then 4 lie in each. Whatever your friend takes out of one bowl, you take out of the other.' },
    { in: { left: 2, right: 2 }, out: [], why: 'Take one cherry, and your friend takes one out of the other bowl. Take two, and your friend takes the other two. You lose both ways.' },
    { in: { left: 0, right: 5 }, out: [2, 5], why: 'Only one bowl has cherries. Take all of them.' },
  ],
  hidden: [
    { name: 'Two empty bowls', in: { left: 0, right: 0 }, breaks: 'Naming a move although there is nothing to take.', catches: ['Names a move for equal bowls too'] },
    { name: 'One cherry in each', in: { left: 1, right: 1 }, breaks: 'Believing that whoever begins can always win. You take one cherry, your friend takes the other.', catches: ['Names a move for equal bowls too'] },
    { name: 'Two next to eight', in: { left: 2, right: 8 }, breaks: 'Deciding by odd and even. The total is even here, and still there is a winning move.', catches: ['Takes one cherry when the total is odd'] },
    { name: 'One cherry more', in: { left: 5, right: 6 }, breaks: 'Emptying the larger bowl. That leaves the other one to your friend, who empties it and wins.', catches: ['Empties the larger bowl'] },
    { name: 'The right bowl is empty', in: { left: 6, right: 0 }, breaks: 'Taking half of the difference, as if the cherries went over into the other bowl. Three would be left to your friend.', catches: ['Takes half of the difference'] },
    { name: 'The right one is larger', in: { left: 3, right: 7 }, breaks: 'Naming the left bowl. It holds only three cherries, and four have to go.', catches: ['Names the wrong bowl'] },
    { name: 'A table that still fits', size: 700, make: (r, n) => ({ left: n - 9, right: n }), breaks: 'Taking half of the difference once more. The bowls are not equal after that.', catches: ['Takes half of the difference', 'Empties the larger bowl'] },
    { name: 'A huge bowl and a single cherry', size: 1000000000000000, make: (r, n) => ({ left: n, right: 1 }), want: known, breaks: 'Going through all numbers up to the larger one. This takes days, and no table has that much room.', catches: ['mark-every-pair'] },
    { name: 'Two huge bowls, equal', size: 1000000000000000, make: (r, n) => ({ left: n, right: n }), want: known, breaks: 'A table of all pairs, only to find out that every first move loses.', catches: ['mark-every-pair', 'Names a move for equal bowls too'] },
    { name: 'Two huge bowls, nearly equal', size: 1000000000000000, make: (r, n) => ({ left: n - 2, right: n }), want: known, breaks: 'Deciding by odd and even, far away from small numbers. Two cherries have to go.', catches: ['mark-every-pair', 'Takes one cherry when the total is odd'] },
  ],
  random: (r, n = 8) => { const left = r.int(0, n); return { left, right: r.chance(0.2) ? left : r.int(0, n) } },
  worst: (n) => ({ left: n, right: n }),
  approaches: [{ code: { js: `
function winningMove(left, right) {
  if (left === right) return [];                     //@ same
  if (left > right) return [1, left - right];        //@ leftBowl
  return [2, right - left];                          //@ rightBowl
}
` } }],
}
