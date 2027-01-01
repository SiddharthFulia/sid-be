// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const total = (xs) => xs.reduce((a, b) => a + b, 0)
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'fewestDays',
    takes: {
      litres: { type: 'int[]', label: 'Litres per day', min: 1, max: 10000, least: 1, upTo: 100000, most: 10 },
      goal: { type: 'int', label: 'Goal', min: 1, max: 1000000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { litres: [2, 6, 1, 3, 4, 5, 2], goal: 11 }, out: 3, why: 'The days 3 to 5 bring 3 + 4 + 5 = 12. Two neighbouring days never bring more than 9. The best two, 6 and 5, are not neighbours.' },
    { in: { litres: [5, 8, 3], goal: 7 }, out: 1, why: 'The day with 8 litres is enough by itself. The goal need not be met exactly.' },
    { in: { litres: [1, 2, 3], goal: 10 }, out: 0, why: 'All three days together bring only 6.' },
  ],
  cases: [
    { name: 'One day is enough', in: { litres: [4], goal: 4 } },
    { name: 'One day is not enough', in: { litres: [4], goal: 5 } },
    { name: 'All days are needed', in: { litres: [3, 1, 2], goal: 6 } },
    { name: 'The smallest goal', in: { litres: [2, 1, 3], goal: 1 } },
    { name: 'A wet day after many dry ones', in: { litres: [1, 1, 1, 1, 1, 20], goal: 20 } },
    { name: 'Two wet days far apart', in: { litres: [8, 1, 1, 1, 8], goal: 15 } },
    { name: 'The best days come first', in: { litres: [9, 9, 1, 1, 1, 9], goal: 17 } },
    { name: 'The goal is never met exactly', in: { litres: [4, 4, 4, 4], goal: 10 } },
    { name: 'Largest values', in: { litres: [10000, 1, 10000], goal: 1000000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    const litres = r.ints(n, 1, n > 10 ? 10000 : r.pick([4, 9, 20])), sum = total(litres)
    return { litres, goal: n > 10 ? 500 * n : r.int(1, Math.ceil(sum * 1.15)) }
  },
  worst: (n) => ({ litres: Array(n).fill(1), goal: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function fewestDays(litres, goal) {
  let left = 0, sum = 0, best = 0;                   //@ start
  for (let right = 0; right < litres.length; right++) {
    sum += litres[right];                            //@ add
    while (sum >= goal) {
      const took = right - left + 1;                 //@ keep
      if (best === 0 || took < best) best = took;    //@ keep best
      sum -= litres[left];                           //@ drop
      left++;                                        //@ drop
    }
  }
  return best;                                       //@ end
}
` } }],
}
