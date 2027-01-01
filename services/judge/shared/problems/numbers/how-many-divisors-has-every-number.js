// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'boxSizes',
    takes: { n: { type: 'int', label: 'Largest order', min: 1, max: 100000, most: 14 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 10 }, out: [1, 2, 2, 3, 2, 4, 2, 4, 3, 4], why: '4 eggs go into boxes of 1, 2 and 4: three sizes. 8 eggs go into 1, 2, 4 and 8, that is one more.' },
    { in: { n: 4 }, out: [1, 2, 2, 3], why: 'For 2 and 3 only one large box or single eggs work. With 4 there is also the box of 2, and it counts once.' },
    { in: { n: 1 }, out: [1], why: 'One egg, one box of size 1.' },
  ],
  cases: [
    { name: 'Two orders', in: { n: 2 } },
    { name: 'Up to the first square', in: { n: 5 } },
    { name: 'Up to 9, the square of 3', in: { n: 9 } },
    { name: 'Up to 12, with six divisors', in: { n: 12 } },
    { name: 'Up to 36', in: { n: 36 } },
    { name: 'Up to 200', in: { n: 200 } },
  ],
  large: [2000, 100000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 14) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function boxSizes(n) {
  const prime = Array(n + 1).fill(0);
  for (let p = 2; p <= n; p++) {
    if (prime[p] !== 0) continue;
    for (let k = p; k <= n; k += p) {
      if (prime[k] === 0) prime[k] = p;      //@ mark
    }
  }
  const counts = Array(n + 1).fill(0);
  counts[1] = 1;                             //@ one
  for (let k = 2; k <= n; k++) {
    let rest = k, choices = 1;
    while (rest % prime[k] === 0) {
      rest /= prime[k];
      choices++;
    }
    counts[k] = counts[rest] * choices;      //@ count
  }
  return counts.slice(1);                    //@ end
}
` } }],
}
