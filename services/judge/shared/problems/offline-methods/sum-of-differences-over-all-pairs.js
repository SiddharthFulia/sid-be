// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'cableLength',
    takes: { places: { type: 'int[]', label: 'Places in metres', min: 0, max: 1000000, least: 1, upTo: 100000, most: 5 } },
    gives: 'long',
  },
  examples: [
    { in: { places: [7, 2, 10, 4, 7] }, out: 38, why: 'Five lighthouses have ten pairs. The cables are 5, 3, 3, 0, 8, 2, 5, 6, 3 and 3 metres long. The two at metre 7 need no cable between them, but each has one to all others.' },
    { in: { places: [20, 50, 20] }, out: 60, why: 'Two cables of 30 metres go to the one at 50. They run side by side, and both count.' },
    { in: { places: [15] }, out: 0, why: 'A single lighthouse has no partner.' },
  ],
  cases: [
    { name: 'Two lighthouses', in: { places: [90, 25] } },
    { name: 'All at the same place', in: { places: [6, 6, 6, 6] } },
    { name: 'Same distance everywhere', in: { places: [0, 10, 20, 30, 40] } },
    { name: 'From right to left', in: { places: [31, 18, 9, 5, 2] } },
    { name: 'Two groups far apart', in: { places: [1, 2, 900, 1, 901] } },
    { name: 'One, two and three digits', in: { places: [100, 9, 20, 3, 11] } },
    { name: 'Both ends of the coast', in: { places: [1000000, 0, 1000000, 0] } },
  ],
  large: [1000, 100000],
  random(r, n) { const top = n === undefined ? r.pick([6, 30, 400]) : 1000000; return { places: r.ints(n ?? r.int(1, 5), 0, top) } },
  worst: (n) => ({ places: range(0, n).map((i) => (i % 2 ? 1000000 - (i % 1000) : i % 1000)) }),
  approaches: [{ code: { js: `
function cableLength(places) {
  const sorted = [...places].sort((a, b) => a - b), n = sorted.length;   //@ sort
  let total = 0;
  for (let i = 1; i < n; i++) {
    const gap = sorted[i] - sorted[i - 1];       //@ gap
    total += gap * i * (n - i);                  //@ add
  }
  return total;                                  //@ end
}
` } }],
}
