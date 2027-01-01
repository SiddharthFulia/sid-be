// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'pairsByRowLength',
    takes: { sizes: { type: 'int[]', label: 'Groups', min: 1, max: 1500, least: 1, upTo: 100000, most: 8 } },
    gives: 'long[]',
  },
  examples: [
    { in: { sizes: [8, 6, 4, 8, 3] }, out: [3, 3, 1, 2, 0, 0, 0, 1], why: 'Rows of 8 suit only the two groups of 8. Rows of 4 are taken by two pairs, the 4 with each 8. The 6 walks with the 3 in rows of 3. All ten pairs are in the list once.' },
    { in: { sizes: [4, 4, 4] }, out: [0, 0, 0, 3], why: 'All groups could also walk in pairs, but rows of 4 are longer. So nothing stands under the 2.' },
    { in: { sizes: [2, 3, 5] }, out: [3, 0, 0, 0, 0], why: 'No two of them have a row length above 1 in common. They walk one behind the other.' },
    { in: { sizes: [3] }, out: [0, 0, 0], why: 'One group makes no pair, but the list still has an entry for 1, 2 and 3.' },
  ],
  cases: [
    { name: 'Two groups of one', in: { sizes: [1, 1] } },
    { name: 'One size divides the next', in: { sizes: [2, 4, 8, 16] } },
    { name: 'Six is under two and three', in: { sizes: [6, 12, 18, 24, 30] } },
    { name: 'All sizes from 1 to 20', in: { sizes: range(1, 21) } },
    { name: 'A hundred equal groups', in: { sizes: range(0, 100).map(() => 10) } },
    { name: 'Only one large group', in: { sizes: [5, 40, 15, 10] } },
    { name: 'The largest sizes', in: { sizes: [1500, 1499, 750, 1500, 1125, 500, 1260] } },
  ],
  large: [1000, 10000, 100000],
  random: (r, n) => (n ? { sizes: r.list(n, () => r.int(1, 1500)) } : { sizes: r.list(r.int(2, 7), () => r.int(1, 20)) }),
  worst: (n) => ({ sizes: range(0, n).map((i) => 1500 - (i % 1500)) }),
  approaches: [{ code: { js: `
function pairsByRowLength(sizes) {
  const top = sizes.reduce((a, b) => Math.max(a, b));
  const amount = new Array(top + 1).fill(0);
  for (const size of sizes) amount[size]++;

  const count = new Array(top + 1).fill(0);  //@ start
  for (let d = top; d >= 1; d--) {
    let groups = 0, longer = 0;
    for (let m = d; m <= top; m += d) {
      groups += amount[m];                   //@ multiples
      longer += count[m];                    //@ longer
    }
    count[d] = groups * (groups - 1) / 2 - longer;   //@ rest
  }
  return count.slice(1);                     //@ end
}
` } }],
}
