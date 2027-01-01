// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'smallestTeams',
    takes: { sizes: { type: 'int[]', label: 'Children in each class', min: 2, max: 1000000, least: 1, upTo: 50000, most: 6 } },
    gives: 'int[]',
  },
  examples: [
    { in: { sizes: [35, 25, 30, 23, 27] }, out: [5, 5, 2, 23, 3], why: '35 is 7 teams of 5, and 30 is 15 teams of 2. The class with 23 stays together, since 23 is prime.' },
    { in: { sizes: [49, 77, 91] }, out: [7, 7, 7], why: 'None of the three can be divided by 2, 3 or 5. Teams of 7 work for all of them.' },
    { in: { sizes: [2, 4] }, out: [2, 2], why: 'Two children are one team, four are two teams.' },
  ],
  cases: [
    { name: 'The smallest class', in: { sizes: [2] } },
    { name: 'The same class again and again', in: { sizes: [15, 15, 15] } },
    { name: 'Squares of primes', in: { sizes: [4, 9, 25, 49, 121, 169] } },
    { name: 'Only primes', in: { sizes: [31, 3, 101, 59] } },
    { name: 'Several factors, the smallest counts', in: { sizes: [105, 1001, 2310, 385] } },
    { name: 'From large to small', in: { sizes: [60, 33, 13, 6] } },
    { name: 'The largest prime below a million', in: { sizes: [999983] } },
    { name: 'A large square and the largest size', in: { sizes: [994009, 1000000] } },
  ],
  large: [1000, 50000],
  random: (r, n) => ({ sizes: n ? r.ints(n, 2, 1000000) : r.ints(r.int(1, 6), 2, 60) }),
  worst: (n) => ({ sizes: Array.from({ length: n }, (_, i) => (i ? 999983 : 1000000)) }),
  approaches: [{ code: { js: `
function smallestTeams(sizes) {
  let top = 0;
  for (const x of sizes) if (x > top) top = x;
  const note = new Int32Array(top + 1), primes = [];
  for (let x = 2; x <= top; x++) {
    if (note[x] === 0) {
      note[x] = x;                         //@ number
      primes.push(x);                      //@ number
    }
    for (const p of primes) {
      if (p > note[x] || p * x > top) break;   //@ reach
      note[p * x] = p;                     //@ reach
    }
  }
  return sizes.map((x) => note[x]);        //@ end
}
` } }],
}
