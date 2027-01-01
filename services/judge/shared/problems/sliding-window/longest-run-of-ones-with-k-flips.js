// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'longestLit',
    takes: {
      lamps: { type: 'int[]', label: 'Lamps', min: 0, max: 1, least: 1, upTo: 100000, most: 11 },
      k: { type: 'int', label: 'Spare bulbs k', min: 0, max: 100000, most: 11 },
    },
    gives: 'int',
  },
  examples: [
    { in: { lamps: [1, 0, 1, 1, 0, 0, 1, 1, 1], k: 2 }, out: 7, why: 'With new bulbs at the places 4 and 5, the lamps 2 to 8 shine. Repairing the first two dead ones, 1 and 4, would give a row of only 5.' },
    { in: { lamps: [0, 0, 1, 0], k: 0 }, out: 1, why: 'Without a bulb it is the longest row that shines already.' },
    { in: { lamps: [1, 1, 0, 1], k: 3 }, out: 4, why: 'One bulb repairs the whole path, the other two are left over.' },
  ],
  cases: [
    { name: 'One dead lamp, no bulb', in: { lamps: [0], k: 0 } },
    { name: 'One dead lamp, one bulb', in: { lamps: [0], k: 1 } },
    { name: 'All of them work', in: { lamps: [1, 1, 1, 1], k: 1 } },
    { name: 'All of them are dead', in: { lamps: [0, 0, 0, 0, 0], k: 2 } },
    { name: 'The best row is at the end', in: { lamps: [0, 1, 0, 0, 1, 1, 0, 1, 1], k: 1 } },
    { name: 'The best row is in the middle', in: { lamps: [0, 0, 1, 1, 0, 1, 1, 0, 0], k: 1 } },
    { name: 'Two long rows far apart', in: { lamps: [1, 1, 1, 0, 0, 0, 1, 1, 1], k: 2 } },
    { name: 'Far more bulbs than lamps', in: { lamps: [0, 1, 0], k: 100000 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 11)) => { const p = r.pick([0.25, 0.5, 0.7]); return { lamps: r.list(n, () => (r.chance(p) ? 0 : 1)), k: n > 11 ? n >> 4 : r.int(0, 4) } },
  worst: (n) => ({ lamps: Array.from({ length: n }, (_, i) => i % 2), k: Math.max(0, (n >> 1) - 1) }),
  approaches: [{ code: { js: `
function longestLit(lamps, k) {
  let left = 0, dead = 0, best = 0;              //@ start
  for (let right = 0; right < lamps.length; right++) {
    if (lamps[right] === 0) dead++;              //@ take dead
    while (dead > k) {
      if (lamps[left] === 0) dead--;             //@ drop free
      left++;                                    //@ drop
    }
    best = Math.max(best, right - left + 1);     //@ best
  }
  return best;                                   //@ end
}
` } }],
}
