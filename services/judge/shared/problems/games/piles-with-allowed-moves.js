// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  call: {
    name: 'starterWins',
    takes: {
      planks: { type: 'int[]', label: 'Lengths of the planks', min: 0, max: 100000, least: 1, upTo: 100000, most: 4 },
      cuts: { type: 'int[]', label: 'Allowed pieces', min: 1, max: 100000, least: 1, upTo: 10, most: 3 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { planks: [5, 4, 2], cuts: [2, 3] }, out: true, why: 'Saw 2 off the 4. Now two planks of length 2 lie there, and a cut in one can be copied in the other. The 5 is used up after exactly two cuts, one for each.' },
    { in: { planks: [7, 3], cuts: [2, 3] }, out: false, why: 'The two planks are not equal, but they balance each other. Whatever the first one saws off, the second has a good answer.' },
    { in: { planks: [1, 4], cuts: [2, 5] }, out: false, why: 'Only the 4 can be sawn, and only by 2. After two cuts it is gone, and the first cannot move.' },
    { in: { planks: [4, 5, 6], cuts: [1, 3, 4] }, out: true, why: 'Saw 3 off the 5. The three planks 4, 2 and 6 are lost for the other one, although no two of them are equal.' },
  ],
  cases: [
    { name: 'Nothing can be sawn', in: { planks: [1, 0, 1], cuts: [2] } },
    { name: 'One plank that is lost', in: { planks: [5], cuts: [2, 3] } },
    { name: 'One plank that is won', in: { planks: [9], cuts: [2, 3] } },
    { name: 'Two equal planks', in: { planks: [4, 4], cuts: [1, 3, 4] } },
    { name: 'Lengths 5 and 2 with pieces of 1, 3, 4', in: { planks: [5, 2], cuts: [1, 3, 4] } },
    { name: 'The numbers are 1, 2 and 3', in: { planks: [3, 4, 5], cuts: [1, 3, 4] } },
    { name: 'All small pieces are allowed', in: { planks: [6, 3, 5], cuts: [1, 2, 3] } },
    { name: 'Pieces in falling order', in: { planks: [8, 5, 4], cuts: [5, 2] } },
    { name: 'As long as the piece', in: { planks: [100000, 99999, 100000, 100000], cuts: [100000] } },
  ],
  large: [20, 100000],
  random(r, n) {
    if (n) return { planks: r.ints(n, 0, n), cuts: r.shuffle(upTo(12).map((i) => i + 1)).slice(0, 10) }
    const cuts = r.shuffle([1, 2, 3, 4, 5]).slice(0, r.int(1, 3)), planks = r.ints(r.int(1, 3), 0, 8)
    return { planks, cuts }
  },
  worst: (n) => ({ planks: Array(n - 1).fill(n).concat(n - 3), cuts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }),
  approaches: [{ code: { js: `
function starterWins(planks, cuts) {
  let longest = 0;
  for (const plank of planks) longest = Math.max(longest, plank);
  const number = Array(longest + 1).fill(0);           //@ begin
  for (let length = 0; length <= longest; length++) {
    const reached = new Set();
    for (const cut of cuts) {
      if (cut <= length) reached.add(number[length - cut]);   //@ reach
    }
    while (reached.has(number[length])) number[length]++;   //@ missing next
  }
  let x = 0;
  for (const plank of planks) x ^= number[plank];      //@ xor
  return x !== 0;                                      //@ end
}
` } }],
}
