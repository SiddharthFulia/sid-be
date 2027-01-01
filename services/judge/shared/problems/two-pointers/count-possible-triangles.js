// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'trianglesPossible',
    takes: { sticks: { type: 'int[]', label: 'Lengths of the sticks', min: 1, max: 1000000, least: 0, upTo: 2000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { sticks: [7, 3, 12, 5, 4, 8] }, out: 9, why: 'Of the 20 choices 9 work. Beside the 12 only 5 and 8 or 7 and 8 do. The pairs 4 and 8 and 5 and 7 make exactly 12, so they lie flat.' },
    { in: { sticks: [5, 6, 5, 6] }, out: 4, why: 'Whichever stick stays on the table, the other three close. That makes four choices, though there are only two different shapes.' },
    { in: { sticks: [4, 9, 4, 4] }, out: 1, why: 'The three of length 4 close. Two of them make 8, which is too short for the 9.' },
  ],
  cases: [
    { name: 'No sticks', in: { sticks: [] } },
    { name: 'Only two sticks', in: { sticks: [4, 4] } },
    { name: 'Three that lie flat', in: { sticks: [5, 2, 3] } },
    { name: 'All of the same length', in: { sticks: [6, 6, 6, 6, 6, 6] } },
    { name: 'Each as long as the two before it', in: { sticks: [1, 1, 2, 3, 5, 8, 13] } },
    { name: 'One far too long', in: { sticks: [40, 3, 5, 4] } },
    { name: 'One, two and three digits', in: { sticks: [100, 9, 10, 99, 8] } },
    { name: 'The longest one comes first', in: { sticks: [9, 8, 7, 3, 2] } },
    { name: 'Longest sticks', in: { sticks: [1000000, 1, 1000000, 1000000] } },
  ],
  large: [300, 2000],
  random: (r, n = r.int(0, 7)) => ({ sticks: r.ints(n, 1, n > 7 ? 1000000 : r.pick([6, 14, 30])) }),
  worst: (n) => ({ sticks: range(0, n).map((i) => 500000 + ((i * 7919) % n)) }),
  approaches: [{ code: { js: `
function trianglesPossible(sticks) {
  const s = [...sticks].sort((a, b) => a - b);      //@ sort
  let count = 0;
  for (let longest = s.length - 1; longest > 1; longest--) {
    let lo = 0, hi = longest - 1;                   //@ hold
    while (lo < hi) {
      if (s[lo] + s[hi] > s[longest]) {             //@ look
        count += hi - lo;                           //@ add
        hi--;                                       //@ add
      } else {
        lo++;                                       //@ out
      }
    }
  }
  return count;                                     //@ end
}
` } }],
}
