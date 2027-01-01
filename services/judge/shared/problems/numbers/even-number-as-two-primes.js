// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'lighterWeights',
    takes: { loads: { type: 'int[]', label: 'Loads', min: 4, max: 1000000, least: 1, upTo: 20000, most: 5 } },
    gives: 'int[]',
    valid: ({ loads }) => (loads.some((x) => x % 2) ? 'Loads: only even numbers.' : undefined),
  },
  examples: [
    { in: { loads: [38, 10, 28] }, out: [7, 3, 5], why: '38 is 7 + 31. It is 19 + 19 as well, but 7 is lighter. 10 is 3 + 7, and 28 is 5 + 23.' },
    { in: { loads: [4] }, out: [2], why: '2 + 2. This is the only load that needs the weight of 2 grams.' },
    { in: { loads: [98, 8] }, out: [19, 3], why: 'With 3, 5, 7, 11, 13 or 17 grams on one side, the other side of 98 is never prime. 19 + 79 is the first pair that works.' },
  ],
  cases: [
    { name: 'The smallest load', in: { loads: [4, 6] } },
    { name: 'The same load twice', in: { loads: [12, 12] } },
    { name: 'Two equal weights', in: { loads: [6, 4, 6] } },
    { name: 'A square of a prime in the way', in: { loads: [52, 28, 124] } },
    { name: 'The rest is a product of two primes', in: { loads: [94, 98, 220] } },
    { name: 'The largest load', in: { loads: [1000000] } },
    { name: 'The lighter weight is 523', in: { loads: [503222] } },
    { name: 'Loads out of order', in: { loads: [100, 8, 30, 4, 68] } },
  ],
  large: [1000, 20000],
  random: (r, n) => ({ loads: r.list(n ?? r.int(1, 5), () => 2 * r.int(2, n ? 500000 : 34)) }),
  worst: (n) => ({ loads: range(0, n).map((i) => (i % 2 ? 503222 : 1000000 - 2 * i)) }),
  approaches: [{ code: { js: `
function lighterWeights(loads) {
  const top = Math.max(...loads);
  const prime = Array(top + 1).fill(true);
  prime[0] = prime[1] = false;                //@ begin
  for (let p = 2; p * p <= top; p++) {
    if (!prime[p]) continue;
    for (let k = p * p; k <= top; k += p) prime[k] = false;   //@ cross
  }
  const answer = [];
  for (const load of loads) {
    let light = 2;
    while (!prime[light] || !prime[load - light]) light++;   //@ look
    answer.push(light);                       //@ found
  }
  return answer;                              //@ end
}
` } }],
}
