// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'mostSatisfied',
    takes: {
      wishes: { type: 'int[]', label: 'Wishes (cm)', min: 1, max: 1000000, least: 0, upTo: 20000, most: 7 },
      pieces: { type: 'int[]', label: 'Pieces (cm)', min: 1, max: 1000000, least: 0, upTo: 20000, most: 7 },
    },
    gives: 'int',
  },
  examples: [
    { in: { wishes: [60, 30, 90, 45], pieces: [50, 95, 20, 35, 55] }, out: 3, why: '35 for 30, 50 for 45 and 95 for 90 or 60. For the fourth child no piece is long enough any more.' },
    { in: { wishes: [40, 70], pieces: [70, 40] }, out: 2, why: 'Exactly as long as wished is long enough.' },
    { in: { wishes: [80, 90, 85], pieces: [10, 20, 79] }, out: 0, why: 'Even the longest piece is too short for the smallest wish.' },
  ],
  cases: [
    { name: 'No children', in: { wishes: [], pieces: [5, 8] } },
    { name: 'No pieces', in: { wishes: [5, 8], pieces: [] } },
    { name: 'One long piece for many', in: { wishes: [10, 10, 10], pieces: [1000000] } },
    { name: 'More pieces than children', in: { wishes: [7], pieces: [3, 9, 8, 7] } },
    { name: 'All wishes the same', in: { wishes: [6, 6, 6, 6], pieces: [5, 6, 7, 6] } },
    { name: 'The long piece is needed later', in: { wishes: [20, 90], pieces: [95, 25] } },
    { name: 'Short pieces first', in: { wishes: [50, 60], pieces: [10, 20, 30, 55, 65] } },
    { name: 'One, two and three digits', in: { wishes: [100, 9, 10], pieces: [100, 10, 9] } },
    { name: 'A wish with more digits than the pieces', in: { wishes: [5, 10], pieces: [6, 7] } },
    { name: 'Smallest and largest length', in: { wishes: [1000000, 1], pieces: [1, 1000000] } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    if (n) return { wishes: r.ints(n, 1, 1000000), pieces: r.ints(n, 1, 1000000) }
    return { wishes: r.ints(r.int(0, 6), 1, 20), pieces: r.ints(r.int(0, 7), 1, 24) }
  },
  worst: (n) => ({ wishes: range(0, n).map((i) => 1 + ((i * 7919) % n)), pieces: range(0, n).map((i) => 1 + ((i * 6007) % n)) }),
  approaches: [{ code: { js: `
function mostSatisfied(wishes, pieces) {
  const wants = [...wishes].sort((a, b) => a - b);          //@ sort
  const has = [...pieces].sort((a, b) => a - b);            //@ sort
  let satisfied = 0;
  for (const piece of has) {                      //@ short
    if (satisfied === wants.length) break;
    if (piece >= wants[satisfied]) {              //@ give
      satisfied++;                                //@ give
    }
  }
  return satisfied;                               //@ end
}
` } }],
}
