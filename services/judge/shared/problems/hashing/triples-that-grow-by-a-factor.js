// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'chimes',
    takes: {
      weights: { type: 'int[]', label: 'Weights of the bells', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 9 },
      r: { type: 'int', label: 'Factor, r', min: 1, max: 1000, most: 1000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { weights: [1, 2, 1, 2, 4, 4, 8], r: 2 }, out: 10, why: 'Six sets weigh 1, 2, 4, and four sets weigh 2, 4, 8. The second 2 alone is the middle of four sets: two bells of 1 before it, two of 4 after it.' },
    { in: { weights: [5, 5, 5, 5], r: 1 }, out: 4, why: 'With the factor 1 all three have to be equally heavy. From four bells you can leave out any one.' },
    { in: { weights: [9, 3, 1], r: 3 }, out: 0, why: 'The weights would fit, but from right to left.' },
    { in: { weights: [2, 3, 6, 9, 18], r: 3 }, out: 1, why: 'Only 2, 6, 18. For 3 and 9 the bell with 27 is missing.' },
  ],
  cases: [
    { name: 'Only two bells', in: { weights: [3, 9], r: 3 } },
    { name: 'Factor 1, five equal bells', in: { weights: [4, 4, 4, 4, 4], r: 1 } },
    { name: 'Factor 1, two weights', in: { weights: [7, 3, 7, 7, 3, 3], r: 1 } },
    { name: 'Factor 1, only a pair', in: { weights: [6, 2, 6], r: 1 } },
    { name: 'A weight that cannot be divided', in: { weights: [1, 3, 6], r: 2 } },
    { name: 'One fits, one only nearly', in: { weights: [2, 5, 10, 20], r: 2 } },
    { name: 'Good and bad order mixed', in: { weights: [1, 9, 3, 9, 1, 3, 9], r: 3 } },
    { name: 'The largest numbers', in: { weights: [1, 1000, 1000000, 1000000000, 1000000000], r: 1000 } },
    { name: 'A product beyond 32 bits', in: { weights: [171798692, 858993460, 4], r: 5 } },
    { name: 'A single number', in: { weights: [7], r: 1 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 9)) {
    if (n <= 9) { const by = r.int(1, 3); return { weights: r.list(n, () => r.pick([1, by, by, by * by, by ** 3, 5])), r: by } }
    const by = r.int(2, 5), base = r.ints(40, 1, 1000)
    return { weights: r.list(n, () => r.pick(base) * by ** r.int(0, 5)), r: by }
  },
  worst: (n) => ({ weights: Array(n).fill(1000000000), r: 1 }),
  approaches: [{ code: { js: `
function chimes(weights, r) {
  const singles = new Map(), pairs = new Map();  //@ begin
  let total = 0;                                 //@ begin
  const raise = (map, key, by) => map.set(key, (map.get(key) ?? 0) + by);
  for (const w of weights) {
    total += pairs.get(w) ?? 0;                  //@ done
    raise(pairs, w * r, singles.get(w) ?? 0);    //@ pair
    raise(singles, w * r, 1);                    //@ single
  }
  return total;                                  //@ end
}
` } }],
}
