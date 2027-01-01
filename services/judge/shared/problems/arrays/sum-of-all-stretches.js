// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'costOfAllTrips',
    takes: { prices: { type: 'int[]', label: 'Price per section', min: 0, max: 10000, least: 1, upTo: 10000, most: 5 } },
    gives: 'long',
  },
  examples: [
    { in: { prices: [3, 1, 4, 2] }, out: 50, why: 'Four trips over one section cost 10, three over two sections 15, two over three sections 15, and the whole line costs 10.' },
    { in: { prices: [5] }, out: 5, why: 'One section, one trip.' },
    { in: { prices: [2, 6] }, out: 16, why: '2 and 6 alone, and both together for 8. Each price is paid twice.' },
    { in: { prices: [1, 1, 1] }, out: 10, why: 'Three trips for 1, two for 2 and one for 3. The middle section is used four times, the outer ones three times each.' },
  ],
  cases: [
    { name: 'A free section in the middle', in: { prices: [4, 0, 7] } },
    { name: 'The whole line is free', in: { prices: [0, 0, 0, 0] } },
    { name: 'Only the first costs something', in: { prices: [9, 0, 0, 0, 0] } },
    { name: 'Only the last costs something', in: { prices: [0, 0, 0, 0, 9] } },
    { name: 'Only the middle costs something', in: { prices: [0, 0, 9, 0, 0] } },
    { name: 'Getting dearer', in: { prices: [1, 2, 3, 4, 5, 6] } },
    { name: '120 sections at the highest price', in: { prices: Array(120).fill(10000) } },
    { name: 'One dear section in a long free line', in: { prices: [...Array(500).fill(0), 10000, ...Array(500).fill(0)] } },
  ],
  large: [1000, 10000],
  random: (r, n = r.int(1, 5)) => ({ prices: r.ints(n, 0, n > 5 ? 10000 : 9) }),
  worst: (n) => ({ prices: Array(n).fill(10000) }),
  approaches: [{ code: { js: `
function costOfAllTrips(prices) {
  const n = prices.length;
  let total = 0;                              //@ begin
  for (let i = 0; i < n; i++) {
    const starts = i + 1;                     //@ count
    const ends = n - i;                       //@ count
    total += starts * ends * prices[i];       //@ pay
  }
  return total;                               //@ end
}
` } }],
}
