// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['greedy', 'advanced-graphs'],
  call: {
    name: 'largestHarvest',
    takes: {
      wheat: { type: 'int[]', label: 'Kilograms of wheat', min: 1, max: 1000000, least: 2, upTo: 200000, most: 8 },
      maize: { type: 'int[]', label: 'Kilograms of maize', min: 1, max: 1000000, least: 2, upTo: 200000, most: 8 },
      a: { type: 'int', label: 'Fields with wheat', min: 1, max: 199999 },
      b: { type: 'int', label: 'Fields with maize', min: 1, max: 199999 },
    },
    gives: 'long',
    valid({ wheat, maize, a, b }) {
      if (wheat.length !== maize.length) return 'Each field needs a harvest of wheat and one of maize.'
      return a + b > wheat.length ? 'The contracts need more fields than there are.' : undefined
    },
  },
  examples: [
    { in: { wheat: [28, 24, 1, 29, 10, 3], maize: [14, 1, 7, 29, 6, 5], a: 2, b: 2 }, out: 88, why: 'Wheat on the first two fields brings 28 + 24, and maize on the third and fourth 7 + 29. The fourth field would be the best one for wheat as well, but there it can be replaced with a small loss.' },
    { in: { wheat: [8, 7], maize: [9, 2], a: 1, b: 1 }, out: 16, why: 'The first field is the better one for both. Maize on it and wheat on the other make 9 + 7. The other way round it would be 8 + 2.' },
    { in: { wheat: [11, 3, 4], maize: [6, 6, 2], a: 2, b: 1 }, out: 21, why: 'All three fields are needed. Only the second one gets maize: 11 + 6 + 4.' },
  ],
  hidden: [
    { name: 'The best wheat field is needed for maize', in: { wheat: [9, 9], maize: [10, 4], a: 1, b: 1 }, breaks: 'Planting wheat first and taking any of the equal fields. Then only 4 kilograms of maize are left.', catches: ['Wheat first, then maize'] },
    { name: 'The best maize field is needed for wheat', in: { wheat: [10, 1], maize: [3, 3], a: 1, b: 1 }, breaks: 'Planting maize first. Both fields are equal for it, but not for wheat.', catches: ['Maize first, then wheat'] },
    { name: 'Neither order finds it', in: { wheat: [12, 5, 4], maize: [6, 5, 2], a: 2, b: 1 }, breaks: 'Trying both orders and keeping the better one. Wheat first ends with 19 and maize first with 15, in place of 21.', catches: ['The better one of both orders', 'Wheat first, then maize'] },
    { name: 'One field is the best for both', in: { wheat: [6, 12], maize: [1, 7], a: 1, b: 1 }, breaks: 'Adding up the best wheat and the best maize. Both stand on the second field.', catches: ['Uses a field for both crops'] },
    { name: 'A small difference of large numbers', in: { wheat: [3, 12, 9], maize: [8, 4, 10], a: 1, b: 1 }, breaks: 'Going by the difference alone. The third field hardly prefers maize, but it brings more than the first.', catches: ['Goes by the difference alone'] },
    { name: 'Good fields that all want maize', in: { wheat: [3, 7, 2], maize: [8, 4, 9], a: 1, b: 1 }, breaks: 'Choosing the best fields first and the crops afterwards. Both good ones want maize, and one is forced into wheat.', catches: ['Chooses the best fields before the crops'] },
    { name: 'Nothing stays empty', in: { wheat: [20, 31, 17, 25, 8], maize: [19, 24, 3, 30, 9], a: 3, b: 2 }, breaks: 'A cut that forgets its first or its last possible place. With all fields planted there is only one.' },
    { name: 'Middle size, by chance', size: 1200, make: 'random', breaks: 'Whatever is right only for a few fields. Three different ways have to agree here.', catches: ['Wheat first, then maize', 'The better one of both orders', 'Goes by the difference alone', 'Chooses the best fields before the crops', 'Takes the largest number that is left again and again'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through all fields again for each place of a row. That makes 20 billion steps.', catches: ['row-of-best-sums', 'Uses a field for both crops'] },
    { name: 'Largest size, all fields planted', size: 200000, make: (r, n) => ({ wheat: r.ints(n, 1, 1000000), maize: r.ints(n, 1, 1000000), a: n >> 1, b: n - (n >> 1) }), breaks: 'Too much work for each planted field. There are 200,000 of them, and no field is left over.', catches: ['row-of-best-sums'] },
    { name: 'Largest size, soil that is good for both', size: 200000, make: 'worst', breaks: 'Undoing one step at a time with a search through all fields. Nearly every maize field takes the place of a wheat field here.', catches: ['row-of-best-sums', 'Maize first, then wheat'] },
    { name: 'Largest size, the most there can be', size: 200000, make: (r, n) => ({ wheat: Array(n).fill(1000000), maize: Array(n).fill(1000000), a: n - 1, b: 1 }), want: ({ wheat }) => wheat.length * 1000000, breaks: 'A sum in 32 bits. 200 billion kilograms are far beyond it.', catches: ['row-of-best-sums'] },
  ],
  random(r, n = r.int(2, 7)) {
    const high = n > 8 ? 1000000 : r.pick([6, 30]), a = n > 8 ? n >> 2 : r.int(1, n - 1)
    return { wheat: r.ints(n, 1, high), maize: r.ints(n, 1, high), a, b: n > 8 ? n >> 2 : r.int(1, n - a) }
  },
  worst(n) {
    const soil = range(0, n).map((i) => 100000 + ((i * 7919) % 800011))
    return { wheat: soil.map((s, i) => s + ((i * 31) % 997)), maize: soil.map((s, i) => s + ((i * 17) % 1009)), a: Math.max(1, n >> 2), b: Math.max(1, n >> 2) }
  },
  approaches: [{ code: { js: `
function largestHarvest(wheat, maize, a, b) {
  const n = wheat.length, order = wheat.map((_, i) => i);   //@ sort
  order.sort((x, y) => (wheat[y] - maize[y]) - (wheat[x] - maize[x]));   //@ sort
  const left = bestSums(order.map((i) => wheat[i]), a);
  const right = bestSums(order.map((i) => maize[i]).reverse(), b);
  let best = 0;                                          //@ cut
  for (let i = a; i <= n - b; i++) {                     //@ cut
    best = Math.max(best, left[i] + right[n - i]);       //@ cut
  }
  return best;                                           //@ cut
}

function bestSums(harvests, k) {
  const sums = [0], heap = [];
  let total = 0;
  for (const x of harvests) {
    add(heap, x);                                        //@ add
    total += x;                                          //@ add
    if (heap.length > k) total -= takeTop(heap);         //@ drop
    sums.push(total);                                    //@ note
  }
  return sums;
}

function add(heap, x) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1] > x) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = x;
}

function takeTop(heap) {
  const top = heap[0], last = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;
    if (heap[child] >= last) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = last;
  return top;
}
` } }],
}
