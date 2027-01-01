// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const a = (x) => (/^(8|11|18|8\d)$/.test(x) ? `an ${x}` : `a ${x}`)
export default {
  level: 'medium',
  sections: ['hashing', 'greedy'],
  call: {
    name: 'favourites',
    takes: { scoops: { type: 'int[]', label: 'Flavours', min: 1, max: 1000000, least: 1, upTo: 50000, most: 9 } },
    gives: 'int[]',
  },
  examples: [
    { in: { scoops: [2, 5, 6, 2, 3, 2, 5, 2, 5] }, out: [2], why: 'Flavour 2 has 4 of the 9 scoops. Flavour 5 has 3 of 9, and that is a third, not more.' },
    { in: { scoops: [7, 4, 7, 9, 4, 4, 7, 1] }, out: [4, 7], why: 'Both have 3 of 8 scoops, and a third of 8 is less than 3. The smaller number comes first.' },
    { in: { scoops: [3, 8, 5] }, out: [], why: 'Three flavours share the day evenly. Each has exactly a third.' },
    { in: { scoops: [9, 6] }, out: [6, 9], why: 'With two scoops each one is half of the sales, so both are favourites.' },
  ],
  cases: [
    { name: 'One scoop', in: { scoops: [4] } },
    { name: 'The same flavour all day', in: { scoops: [5, 5, 5, 5] } },
    { name: 'Four flavours, once each', in: { scoops: [1, 2, 3, 4] } },
    { name: 'Two of six is a third', in: { scoops: [1, 1, 2, 2, 3, 3] } },
    { name: 'The first and the last scoop', in: { scoops: [1, 2, 3, 5, 1] } },
    { name: 'Two favourites, the larger one first', in: { scoops: [10, 10, 9, 9, 10, 9, 5] } },
    { name: 'Two pairs behind a single one', in: { scoops: [4, 1, 1, 2, 2] } },
    { name: 'A pair with others in between', in: { scoops: [4, 2, 3, 2, 5] } },
    { name: 'A favourite that comes late', in: { scoops: [1, 2, 3, 4, 7, 7, 7] } },
    { name: 'The largest number', in: { scoops: [1000000, 1, 1000000] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 9)) {
    const third = Math.floor(n / 3), [x, y, z] = [r.int(1, 9), r.int(1, 9), r.int(1, 1000000)]
    const first = Math.min(n, third + r.int(0, 1)), second = Math.min(n - first, third + r.int(0, 1) - (r.chance(0.3) ? 1 : 0))
    return { scoops: r.shuffle([...Array(first).fill(x), ...Array(Math.max(0, second)).fill(y), ...r.list(n - first - Math.max(0, second), () => (n > 9 ? (r.chance(0.5) ? r.int(1, 1000000) : z) : r.int(1, 9)))]) }
  },
  worst: (n) => ({ scoops: range(1, n + 1) }),
  approaches: [{ code: { js: `
function favourites(scoops) {
  let a = 0, b = 0;
  let countA = 0, countB = 0;                 //@ begin
  for (const flavour of scoops) {
    if (flavour === a) {
      countA++;                               //@ more-a
    } else if (flavour === b) {
      countB++;                               //@ more-b
    } else if (countA === 0) {
      a = flavour; countA = 1;                //@ first
    } else if (countB === 0) {
      b = flavour; countB = 1;                //@ second
    } else {
      countA--; countB--;                     //@ leave
    }
  }
  const found = [];
  for (const x of [a, b]) {
    let count = 0;
    for (const flavour of scoops) {
      if (flavour === x) count++;             //@ recount
    }
    if (3 * count > scoops.length) found.push(x);   //@ recount
  }
  return found.sort((x, y) => x - y);         //@ end
}
` } }],
}
