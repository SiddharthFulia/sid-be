// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const add = (list) => list.reduce((sum, x) => sum + x, 0)
const even = (heaps) => { let rest = add(heaps) % heaps.length; return heaps.map((h) => { const less = Math.min(h, rest); rest -= less; return h - less }) }
export default {
  level: 'hard',
  sections: ['sorting', 'greedy'],
  call: {
    name: 'fewestCarries',
    takes: { heaps: { type: 'int[]', label: 'Shovels in each heap', min: 0, max: 1000000, least: 3, upTo: 200000, most: 8 } },
    gives: 'long',
    valid: ({ heaps }) => (add(heaps) % heaps.length ? 'The gravel cannot be shared out evenly: the sum has to be a multiple of the number of heaps.' : undefined),
  },
  examples: [
    { in: { heaps: [8, 5, 1, 2, 4] }, out: 9, why: 'Each heap should have 4. The heap with 8 gives 2 to each neighbour, the one with 5 gives 3 to the one with 1, and the one with 4 gives 2 to the one with 2. That is 2 + 2 + 3 + 2.' },
    { in: { heaps: [9, 0, 0] }, out: 6, why: 'Both empty heaps lie beside the full one. Each of them gets 3 shovels, with one carry for each shovel.' },
    { in: { heaps: [0, 3, 6, 3] }, out: 6, why: 'Three shovels have to get from the heap with 6 to the empty one. Both ways round take two carries for each.' },
  ],
  hidden: [
    { name: 'All gravel in the last of three', in: { heaps: [0, 0, 3] }, breaks: 'Treating the heaps as a line. The last heap lies right beside the first, so two carries are enough.', catches: ['Cuts the ring before the first heap', 'Sends everything the same way round'] },
    { name: 'No gravel at all', in: { heaps: [0, 0, 0, 0] }, breaks: 'Starting with a guess above 0. There is nothing to carry.' },
    { name: 'Two neighbours swap', in: { heaps: [20, 0, 10, 10, 10] }, breaks: 'Taking the average of what crosses the gaps. One gap needs 10 and the others nothing, and the average of 2 makes every gap cost something.', catches: ['Uses the average instead of the middle'] },
    { name: 'Rich and poor face each other', in: { heaps: [6, 3, 0, 0, 3, 6] }, breaks: 'Counting each shovel once. Six of them have to move here, and each of the six has to pass two gaps.', catches: ['Counts each shovel once'] },
    { name: 'Numbers with one and two digits', in: { heaps: [15, 15, 12, 1, 2] }, breaks: 'Sorting numbers as text, where 12 and 15 stand before 6.', catches: ['Sorts as text', 'Takes the middle one without sorting'] },
    { name: 'Only two heaps are wrong, far apart', in: { heaps: [5, 9, 5, 5, 5, 1, 5] }, breaks: 'Going the long way round. Between the two lie three heaps on one side and two on the other.', catches: ['Cuts the ring before the first heap', 'Counts each shovel once'] },
    { name: 'Largest size, one half full', size: 200000, make: (r, n) => ({ heaps: range(0, n).map((i) => (i < n >> 1 ? 1000000 : 0)) }), want: ({ heaps: { length: n } }) => 2 * (n / 4) ** 2 * 500000, breaks: 'A walk round the ring for each heap, and sums in 32 bits. No other ring of this size needs more carries.', catches: ['cut-everywhere', 'Adds up in 32 bits', 'Cuts the ring before the first heap'] },
    { name: 'Largest size, full and empty in turn', size: 200000, make: (r, n) => ({ heaps: range(0, n).map((i) => (i % 2 ? 0 : 1000000)) }), want: ({ heaps: { length: n } }) => (n / 2) * 500000, breaks: 'Stopping only when one cut beats all others. Here every cut costs the same, and only two different numbers cross the gaps.', catches: ['cut-everywhere'] },
    { name: 'Largest size, one heap has it all', size: 200000, make: (r, n) => ({ heaps: range(0, n).map((i) => (i === n >> 2 ? n * Math.floor(1000000 / n) : 0)) }), want: ({ heaps: { length: n } }) => 5 * (n / 2) ** 2, breaks: 'Sending all shovels the same way round instead of half of them each way.', catches: ['cut-everywhere', 'Sends everything the same way round', 'Cuts the ring before the first heap'] },
    { name: 'Largest size, all full', size: 200000, make: (r, n) => ({ heaps: Array(n).fill(1000000) }), want: () => 0, breaks: 'Adding up all shovels in 32 bits. There are 200 billion, and with a wrong sum the heaps no longer look equal.', catches: ['cut-everywhere', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Everything that is only right for short rings, and a walk for each heap.', catches: ['cut-everywhere', 'Adds up in 32 bits', 'Uses the average instead of the middle', 'Cuts the ring before the first heap', 'Takes the middle one without sorting'] },
  ],
  random: (r, n = r.int(3, 7)) => ({ heaps: even(r.ints(n, 0, n > 7 ? 1000000 : r.pick([4, 9, 20]))) }),
  worst(n) { const half = Math.floor(n / 2); return { heaps: range(0, n).map((i) => (i < half ? 5 : i >= n - half ? 1 : 3)) } },
  approaches: [{ code: { js: `
function fewestCarries(heaps) {
  const n = heaps.length, flows = new Float64Array(n);
  let sum = 0, flow = 0, cost = 0;
  for (const heap of heaps) sum += heap;
  const fair = sum / n;                                //@ fair
  for (let i = 0; i < n; i++) {
    flow += heaps[i] - fair;                           //@ flow
    flows[i] = flow;                                   //@ flow
  }
  const middle = flows.slice().sort()[n >> 1];         //@ sort
  for (const f of flows) cost += Math.abs(f - middle); //@ end
  return cost;                                         //@ end
}
` } }],
}
