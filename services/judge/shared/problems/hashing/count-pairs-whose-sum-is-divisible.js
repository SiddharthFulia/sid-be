// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'fittingPairs',
    takes: {
      eggs: { type: 'int[]', label: 'Eggs in each basket', min: 0, max: 1000000, least: 1, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Eggs in a box, k', min: 1, max: 10000, most: 10 },
    },
    gives: 'long',
  },
  examples: [
    { in: { eggs: [5, 12, 11, 7, 9, 6, 8, 3], k: 6 }, out: 4, why: '5 + 7 = 12, 11 + 7 = 18, 12 + 6 = 18 and 9 + 3 = 12 all fill boxes of 6. The basket with 8 finds nobody.' },
    { in: { eggs: [20, 10, 40, 30], k: 10 }, out: 6, why: 'Each basket fills its boxes alone, so any two of them do as well. Four baskets make six pairs.' },
    { in: { eggs: [7, 3, 3, 3], k: 5 }, out: 3, why: 'The 7 fits together with each of the three baskets that hold 3. Two of these make 6, one egg too many.' },
    { in: { eggs: [2, 5, 8], k: 3 }, out: 0, why: 'The sums are 7, 10 and 13. Each of them leaves one egg over.' },
  ],
  cases: [
    { name: 'A single basket', in: { eggs: [12], k: 6 } },
    { name: 'Boxes for one egg', in: { eggs: [3, 1, 4, 1, 5], k: 1 } },
    { name: 'Half a box each', in: { eggs: [4, 12, 20, 28], k: 8 } },
    { name: 'Empty baskets', in: { eggs: [0, 0, 7, 0], k: 7 } },
    { name: 'Two eggs to a box', in: { eggs: [1, 2, 3, 4, 5, 6], k: 2 } },
    { name: 'The same leftovers, but they do not fit', in: { eggs: [1, 6, 11, 16], k: 5 } },
    { name: 'Many of one kind, one of the other', in: { eggs: [2, 5, 8, 11, 1], k: 3 } },
    { name: 'The largest numbers', in: { eggs: [1000000, 1000000, 999999, 1], k: 10000 } },
    { name: 'A large box that nobody fills alone', in: { eggs: [9999, 1, 5000, 5000, 1], k: 10000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 9)) {
    if (n <= 9) return { eggs: r.ints(n, 0, 24), k: r.int(1, 9) }
    return { eggs: r.ints(n, 0, 1000000), k: r.int(2, 40) * 10 }
  },
  worst: (n) => ({ eggs: Array(n).fill(1000000), k: 10 }),
  approaches: [{ code: { js: `
function fittingPairs(eggs, k) {
  const seen = new Array(k).fill(0);  //@ begin
  let pairs = 0;                      //@ begin
  for (const basket of eggs) {
    const rest = basket % k;          //@ ask
    pairs += seen[(k - rest) % k];    //@ ask
    seen[rest]++;                     //@ note
  }
  return pairs;                       //@ end
}
` } }],
}
