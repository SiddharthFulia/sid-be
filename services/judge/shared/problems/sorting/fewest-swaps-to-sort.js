// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'fewestSwaps',
    takes: { pictures: { type: 'int[]', label: 'Pictures', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 8 } },
    gives: 'int',
    valid: ({ pictures }) => (new Set(pictures).size < pictures.length ? 'Pictures: all numbers are different.' : undefined),
  },
  examples: [
    { in: { pictures: [60, 80, 90, 30, 70, 20, 50] }, out: 4, why: 'Six of the seven hang wrong. Swap 60 and 20, then 80 and 30, then 90 and 50, then 80 and 60. Three swaps cannot do it.' },
    { in: { pictures: [40, 30, 20, 10] }, out: 2, why: '40 and 10 want each other’s place, and so do 30 and 20. Each swap brings two pictures home.' },
    { in: { pictures: [20, 30, 40, 10] }, out: 3, why: 'Again all four hang wrong, but no two of them want each other’s place. The first two swaps bring home one picture each, the last one two.' },
  ],
  cases: [

    { name: 'One picture', in: { pictures: [5] } },
    { name: 'Already in order', in: { pictures: [11, 12, 15, 20, 31] } },
    { name: 'The largest hangs first', in: { pictures: [60, 10, 20, 30, 40, 50] } },
    { name: 'The smallest hangs last', in: { pictures: [20, 30, 40, 50, 60, 10] } },
    { name: 'Exactly the other way round', in: { pictures: [80, 70, 60, 50, 40, 30, 20, 10] } },
    { name: 'Two circles of three', in: { pictures: [20, 30, 10, 50, 60, 40] } },
    { name: 'Numbers of different length', in: { pictures: [100, 9, 20, 3] } },
    { name: 'Smallest and largest number', in: { pictures: [1000000000, 1, 999999999, 2] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const top = n > 8 ? 1000000000 : 99, all = new Set()
    while (all.size < n) all.add(r.int(10, top))
    const row = [...all]
    if (n < 9 && r.chance(0.4)) { row.sort((a, b) => a - b); for (let i = r.int(1, 2); i > 0; i--) { const a = r.int(0, n - 1), b = r.int(0, n - 1); [row[a], row[b]] = [row[b], row[a]] } }
    return { pictures: row }
  },
  worst: (n) => ({ pictures: range(0, n).map((i) => (i ? i : n)) }),
  approaches: [{ code: { js: `
function fewestSwaps(pictures) {
  const sorted = [...pictures].sort((a, b) => a - b);
  const home = new Map(sorted.map((x, place) => [x, place]));   //@ home
  const seen = Array(pictures.length).fill(false);
  let circles = 0;
  for (let start = 0; start < pictures.length; start++) {
    if (seen[start]) continue;
    circles++;                                   //@ circle
    let place = start;
    while (!seen[place]) {
      seen[place] = true;
      place = home.get(pictures[place]);         //@ follow
    }
  }
  return pictures.length - circles;              //@ end
}
` } }],
}
