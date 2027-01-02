// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const tooLarge = (list) => {
  let p = 1
  return list.some((x) => { p = x ? Math.abs(p * x) : 1; return p > MOST })
}
export default {
  level: 'medium',
  sections: ['dp-sequences'],
  call: {
    name: 'bestProduct',
    takes: { factors: { type: 'int[]', label: 'Factors', min: -10, max: 10, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
    valid: ({ factors }) => (tooLarge(factors) ? 'Factors: some neighbours multiply to more than 1,000,000,000.' : undefined),
  },
  examples: [
    { in: { factors: [2, -3, 4, -2, -5, 0, 3] }, out: 48, why: '2 · −3 · 4 · −2 = 48. With the −5 it would become −240, and the 0 behind it would make everything 0.' },
    { in: { factors: [-4, 0, -2] }, out: 0, why: 'The two negative factors are no neighbours. With the 0 in between the product is 0, and that beats −4 and −2.' },
    { in: { factors: [-6] }, out: -6, why: 'At least one machine has to be switched on, and there is only this one.' },
    { in: { factors: [-2, 3, 4] }, out: 12, why: 'The −2 has no second negative factor to go with it, so it is left out.' },
  ],
  hidden: [
    { name: 'Two negative factors', in: { factors: [-3, -7] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Only zeros', in: { factors: [0, 0] }, breaks: 'Code that begins with 1 as the best product.', catches: ['Begins with 1 as the best product'] },
    { name: 'Two losses with a zero between them', in: { factors: [-1, 0, -1] }, breaks: 'Code that begins with 1 as the best product.', catches: ['Begins with 1 as the best product'] },
    { name: 'All negative, an odd number of them', in: { factors: [-2, -5, -3] }, breaks: 'Code that multiplies through from the left end only.', catches: ['Carries only the largest product, as with sums', 'Works out the smallest with the largest that is already new', 'Multiplies through from the left end only'] },
    { name: 'The first negative factor has to go', in: { factors: [-2, 3, -4, -5] }, breaks: 'Code that carries only the largest product, as with sums.', catches: ['Carries only the largest product, as with sums', 'Works out the smallest with the largest that is already new', 'Multiplies through from the left end only'] },
    { name: 'The best lies behind a zero', in: { factors: [1, 0, 5, 3, -2] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'The best lies before a zero', in: { factors: [-2, 3, 4, 0, 1] }, breaks: 'Code that multiplies through from the left end only.', catches: ['Multiplies through from the left end only'] },
    { name: 'Ones and minus ones', in: { factors: [1, -1, -1, -1, 1] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'Largest product', in: { factors: Array(9).fill(10) }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Smallest factors', in: { factors: Array(9).fill(-10) }, breaks: 'Code that works out the smallest with the largest that is already new.', catches: ['Carries only the largest product, as with sums', 'Works out the smallest with the largest that is already new'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Multiply on from every start” runs out of time here.', catches: ['every-start', 'Carries only the largest product, as with sums', 'Works out the smallest with the largest that is already new'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Multiply on from every start” runs out of time here.', catches: ['every-start'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n <= 8) return { factors: r.list(n, () => (r.chance(0.12) ? 0 : r.pick([-3, -2, -1, 1, 2, 3]))) }
    let p = 1
    return { factors: r.list(n, () => {
      let x = r.chance(0.02) ? 0 : r.chance(0.3) ? r.int(-10, 10) : r.pick([1, -1])
      if (Math.abs(p * x) > MOST) x = r.pick([1, -1])
      p = x ? Math.abs(p * x) : 1
      return x
    }) }
  },
  worst: (n) => ({ factors: Array.from({ length: n }, (_, i) => (i < 9 ? 7 : i % 3 ? 1 : -1)) }),
  approaches: [{ code: { js: `
function bestProduct(factors) {
  let high = factors[0], low = factors[0], best = factors[0];    //@ begin
  for (let i = 1; i < factors.length; i++) {
    const x = factors[i], a = high * x, b = low * x;
    high = Math.max(x, a, b);                                    //@ three
    low = Math.min(x, a, b);                                     //@ three
    best = Math.max(best, high);                                 //@ note
  }
  return best;                                                   //@ end
}
` } }],
}
