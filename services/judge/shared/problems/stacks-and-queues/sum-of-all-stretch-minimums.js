// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['arrays'],
  call: {
    name: 'totalStrength',
    takes: { links: { type: 'int[]', label: 'Strength of each link', min: 1, max: 1000000, least: 1, upTo: 100000, most: 9 } },
    gives: 'long',
  },
  examples: [
    { in: { links: [4, 2, 5, 3, 3] }, out: 40, why: 'There are 15 pieces. The five single links carry 17 together, the four pairs 10, the three triples 7, the two pieces of four links 4, and the whole chain 2.' },
    { in: { links: [6, 1] }, out: 8, why: 'The pieces are 6, 1 and the whole chain, which carries 1. 6 + 1 + 1 = 8.' },
    { in: { links: [3, 3, 3] }, out: 18, why: 'Six pieces, and each of them carries 3. Equal links do not make a piece count twice.' },
  ],
  cases: [
    { name: 'One link', in: { links: [7] } },
    { name: 'Stronger from link to link', in: { links: [1, 2, 3, 4] } },
    { name: 'Weaker from link to link', in: { links: [9, 7, 4, 1] } },
    { name: 'All links equal', in: { links: [2, 2, 2, 2] } },
    { name: 'The weakest link in the middle', in: { links: [6, 5, 1, 5, 6] } },
    { name: 'The strongest link in the middle', in: { links: [2, 4, 8, 4, 2] } },
    { name: 'Two weakest links standing apart', in: { links: [3, 1, 4, 1, 5] } },
    { name: 'Up and down', in: { links: [4, 9, 4, 9, 4] } },
    { name: 'The strongest links there are', in: { links: [1000000, 1000000, 999999, 1000000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ links: r.ints(n, 1, n > 10 ? 1000000 : r.pick([3, 9, 20])) }),
  worst: (n) => ({ links: Array(n).fill(1000000) }),
  approaches: [{ code: { js: `
function totalStrength(links) {
  const groups = [];                             //@ begin
  let here = 0, total = 0;                       //@ begin
  for (const x of links) {
    let count = 1;
    while (groups.length && groups.at(-1)[0] >= x) {   //@ cut
      const [strength, many] = groups.pop();     //@ cut
      here -= strength * many;                   //@ cut
      count += many;                             //@ cut
    }
    groups.push([x, count]);                     //@ group
    here += x * count;                           //@ group
    total += here;                               //@ add
  }
  return total;                                  //@ end
}
` } }],
}
