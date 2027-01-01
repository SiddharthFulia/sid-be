// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lostPair = (k) => { const a = Math.floor((k * (1 + Math.sqrt(5))) / 2); return [a, a + k] }
export default {
  level: 'very hard',
  call: {
    name: 'firstOneWins',
    takes: {
      left: { type: 'int', label: 'Lanterns left', min: 0, max: 50000, most: 7 },
      right: { type: 'int', label: 'Lanterns right', min: 0, max: 50000, most: 7 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { left: 4, right: 6 }, out: true, why: 'Put out one lantern on each side. That leaves 3 and 5, and from there every move lets the other one win.' },
    { in: { left: 2, right: 1 }, out: false, why: 'A move leaves 1 and 1, 0 and 1, 2 and 0 or 1 and 0. Each time the other one can put out all that is left in one turn.' },
    { in: { left: 5, right: 5 }, out: true, why: 'Put out 5 on each side, and the lane is dark.' },
    { in: { left: 7, right: 4 }, out: false, why: 'Whatever you put out, the other one can win. With 6 and 3 or with 5 and 2 the difference is 3 as well, and yet the one who begins wins there.' },
  ],
  cases: [
    { name: 'No lantern at all', in: { left: 0, right: 0 } },
    { name: 'One side is dark already', in: { left: 0, right: 9 } },
    { name: 'Two sides that differ by one', in: { left: 3, right: 4 } },
    { name: 'Ten on the left, six on the right', in: { left: 10, right: 6 } },
    { name: 'A lost lane with larger numbers', in: { left: 21, right: 34 } },
    { name: 'One lantern more than a lost lane', in: { left: 22, right: 34 } },
    { name: 'The larger number of one, too few for it', in: { left: 13, right: 9 } },
    { name: 'A lost lane, the long side first', in: { left: 60, right: 37 } },
    { name: 'Between two lost lanes', in: { left: 24, right: 40 } },
  ],
  large: [40, 300, 50000],
  random(r, n = 7) {
    // Half of the lanes are lost ones, the others miss one often by a single lantern
    const most = Math.floor(n / 2.62), k = n > 7 ? r.int(Math.floor(most / 2), most) : r.int(0, most + 1), [a, b] = lostPair(k)
    if (b > n || r.chance(0.5)) {
      if (n <= 7) return { left: r.int(0, n), right: r.int(0, n) }
      return r.chance(0.5) ? { left: a - 1, right: b } : { left: b, right: a + 1 }
    }
    return r.chance(0.5) ? { left: a, right: b } : { left: b, right: a }
  },
  worst: (n) => ({ left: n, right: Math.max(0, n - 1) }),
  approaches: [{ code: { js: `
function firstOneWins(left, right) {
  const small = Math.min(left, right), large = Math.max(left, right);
  const used = Array(2 * small + 2).fill(false);    //@ start
  let low = 0, gap = 0;                             //@ start
  while (true) {
    while (used[low]) low++;                        //@ low
    const high = low + gap;                         //@ pair
    if (low === small || high === small) {
      const other = low + high - small;             //@ end
      return other !== large;                       //@ end
    }
    used[low] = used[high] = true;                  //@ pair
    gap++;
  }
}
` } }],
}
