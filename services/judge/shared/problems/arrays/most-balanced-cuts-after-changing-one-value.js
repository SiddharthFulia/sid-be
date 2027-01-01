// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'mostBalancedCuts',
    takes: {
      stalls: { type: 'int[]', label: 'What each stall earns', min: -1000000, max: 1000000, least: 2, upTo: 200000, most: 8 },
      newcomer: { type: 'int', label: 'What the new stall earns', min: -1000000, max: 1000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { stalls: [2, 1, -2, 3, -3, 3, 2], newcomer: 1 }, out: 3, why: 'Replace the first 3. The row 2, 1, −2, 1, −3, 3, 2 earns 4, and the rope has 2 on both sides behind the first, the fourth and the sixth stall. Without a change there is only one place, behind the second stall.' },
    { in: { stalls: [4, 0, 0, 4], newcomer: 1 }, out: 3, why: 'As the row stands, the rope can go anywhere: there is always a 4 on each side. A new stall would spoil all three places.' },
    { in: { stalls: [5, 2], newcomer: 3 }, out: 0, why: 'There is one place for the rope. 5 and 2, 3 and 2, 5 and 3: none of the three rows is balanced there.' },
  ],
  hidden: [
    { name: 'Two stalls, the first one goes', in: { stalls: [3, 4], newcomer: 4 }, breaks: 'Looking only at the places in front of the changed stall. The one place there is lies behind it here.' },
    { name: 'Two stalls, the second one goes', in: { stalls: [5, 2], newcomer: 5 }, breaks: 'Counting every place as if it lay behind the changed stall. Here the only one lies in front of it.', catches: ['Takes every cut for one behind the stall'] },
    { name: 'The rope right behind the new stall', in: { stalls: [1, 4, 2], newcomer: 6 }, breaks: 'Counting the place right behind the new stall among those in front. Its left side has the new value in it.', catches: ['Counts the cut right behind the stall as one in front'] },
    { name: 'Nothing should change', in: { stalls: [2, -2, 5, -5], newcomer: 4 }, breaks: 'Replacing a stall in any case. The row as it stands has one balanced place, and every change loses it.', catches: ['Replaces a stall in any case'] },
    { name: 'The total is odd', in: { stalls: [1, 2, 4], newcomer: 0 }, breaks: 'Rounding half of an odd total down. 7 cannot be parted into two equal sums, whatever lies behind the comma.', catches: ['Rounds half of an odd total down'] },
    { name: 'Odd and below 0', in: { stalls: [-2, -1, -2], newcomer: 4 }, breaks: 'Rounding half of −5 to −3 or to −2. Both come up as sums in this row, and neither parts it evenly.', catches: ['Rounds half of an odd total down'] },
    { name: 'The row earns nothing', in: { stalls: [3, 1, -4], newcomer: 9 }, breaks: 'Counting a place behind the last stall. With a total of 0 it looks balanced, but one sister would have no stall.', catches: ['Counts a cut behind the last stall'] },
    { name: 'One stall in the way', in: { stalls: [0, 0, 7, 0, 0], newcomer: 0 }, breaks: 'Only counting the places of the row as it stands. There are none, and with one change all four are balanced.', catches: ['Only counts, without a change'] },
    { name: 'Losses only', in: { stalls: [-3, -1, -2, -2], newcomer: -6 }, breaks: 'Believing that a balanced sum is above 0. Here both sisters have a loss of 6 in the end.' },
    { name: 'Largest size, equal losses', size: 200000, make: (r, n) => ({ stalls: Array(n).fill(-524288), newcomer: -524288 }), want: ({ stalls: { length: n } }) => (n % 2 ? 0 : 1), breaks: 'Sums in 32 bits. 524,288 is a power of 2, so places far from the middle look balanced too once the sums overflow.', catches: ['every-stall', 'Adds up in 32 bits'] },
    { name: 'Largest size, equal stalls', size: 200000, make: (r, n) => ({ stalls: Array(n).fill(524288), newcomer: 1000000 }), want: ({ stalls: { length: n } }) => (n % 2 ? 0 : 1), breaks: 'Sums in 32 bits, and counting all places again for each stall. Only the middle is balanced, and no change helps.', catches: ['every-stall', 'Adds up in 32 bits'] },
    { name: 'Largest size, a row of zeros', size: 200000, make: (r, n) => ({ stalls: Array(n).fill(0), newcomer: -1000000 }), want: ({ stalls: { length: n } }) => n - 1, breaks: 'Replacing a stall in any case. All places are balanced from the start, and the newcomer ruins them.', catches: ['every-stall', 'Replaces a stall in any case', 'Counts a cut behind the last stall'] },
    { name: 'Largest size, one stall spoils it all', size: 200000, make: (r, n) => ({ stalls: range(0, n).map((i) => (i === 0 || i === n - 1 ? -1000000 : i === n >> 1 ? 999999 : 0)), newcomer: 0 }), want: ({ stalls: { length: n } }) => n - 1, breaks: 'Not finding the one change that counts. The places in front of it and those behind it have to be added.', catches: ['every-stall', 'Takes every cut for one behind the stall', 'Only counts, without a change'] },
    { name: 'Largest size, small ups and downs', size: 200000, make: (r, n) => ({ stalls: r.ints(n, -2, 2), newcomer: r.int(-2, 2) }), breaks: 'Counting all places again for each stall. The same sums come up hundreds of times here.', catches: ['every-stall', 'Takes every cut for one behind the stall'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Too much work for each stall. Nearly every sum is new here, so the maps grow to 200,000 entries.', catches: ['every-stall'] },
  ],
  random: (r, n = r.int(2, 8)) => (n > 8 ? { stalls: r.ints(n, -1000000, 1000000), newcomer: r.int(-1000000, 1000000) } : { stalls: r.ints(n, -2, 3), newcomer: r.int(-2, 3) }),
  worst: (n) => ({ stalls: range(0, n).map((i) => (i % 3) - 1), newcomer: 1 }),
  approaches: [{ code: { js: `
function mostBalancedCuts(stalls, newcomer) {
  const front = new Map(), behind = new Map();                     //@ sums
  const count = (map, sum) => map.get(sum) ?? 0;                   //@ sums
  const last = stalls.length - 1;                                  //@ sums
  let left = 0;                                                    //@ sums
  for (let i = 0; i < last; i++) {                                 //@ sums
    left += stalls[i];                                             //@ sums
    behind.set(2 * left, count(behind, 2 * left) + 1);             //@ sums
  }
  const total = left + stalls[last];                               //@ sums
  let best = count(behind, total);                                 //@ none
  left = 0;                                                        //@ none
  for (let i = 0; i <= last; i++) {
    const d = newcomer - stalls[i];                                //@ try
    const fair = count(front, total + d) + count(behind, total - d); //@ try
    if (fair > best) best = fair;                                  //@ try best
    if (i < last) {                                                //@ try
      left += stalls[i];                                           //@ move
      behind.set(2 * left, count(behind, 2 * left) - 1);           //@ move
      front.set(2 * left, count(front, 2 * left) + 1);             //@ move
    }
  }
  return best;                                                     //@ end
}
` } }],
}
