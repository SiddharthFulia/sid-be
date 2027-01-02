// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const isles = (r, n, on, dear, famous, budget) => ({ ferryFrom: range(0, n).map((i) => (i ? on(i) : -1)), rent: range(0, n).map(() => r.int(1, dear)), rating: range(0, n).map(() => r.int(1, famous)), budget })
export default {
  level: 'very hard',
  sections: ['heaps', 'binary-trees'],
  call: {
    name: 'bestWorth',
    takes: {
      ferryFrom: { type: 'int[]', label: 'Ferry comes from island', min: -1, max: 99998, least: 1, upTo: 100000, most: 8 },
      rent: { type: 'int[]', label: 'Rent of a stand', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      rating: { type: 'int[]', label: 'Rating as kitchen', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      budget: { type: 'int', label: 'Budget for all rents', min: 1, max: 1000000000 },
    },
    gives: 'long',
    valid({ ferryFrom, rent, rating }) {
      const n = ferryFrom.length
      if (ferryFrom[0] !== -1) return 'No ferry goes to island 0, so its entry is -1.'
      const odd = ferryFrom.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The ferry to island ${odd} has to come from an island with a smaller number, 0 to ${odd - 1}.`
      return rent.length !== n || rating.length !== n ? `There are ${n} islands, so ${n} rents and ${n} ratings are needed.` : undefined
    },
  },
  examples: [
    { in: { ferryFrom: [-1, 0, 0, 1, 1, 4, 2, 6], rent: [4, 9, 5, 2, 3, 6, 1, 7], rating: [3, 8, 4, 5, 2, 1, 6, 9], budget: 11 }, out: 24, why: 'The kitchen is on island 1. On 1, 3, 4 and 5 the rents are 9, 2, 3 and 6. Take the three cheap ones for 11, without a stand at the kitchen. That is worth 8 × 3 = 24.' },
    { in: { ferryFrom: [-1, 0, 1, 2], rent: [2, 2, 2, 2], rating: [1, 3, 7, 10], budget: 5 }, out: 14, why: 'For 5 you get two stands. Island 3 has the best name but only room for one, which gives 10. Island 2 has two, which gives 14.' },
    { in: { ferryFrom: [-1, 0, 0], rent: [8, 7, 9], rating: [5, 6, 4], budget: 6 }, out: 0, why: 'Every stand costs more than the budget.' },
  ],
  hidden: [
    { name: 'One island', in: { ferryFrom: [-1], rent: [6], rating: [1000000000], budget: 6 }, breaks: 'Looking only at the islands beyond the kitchen. The kitchen island may have a stand too, and the budget may be used up completely.', catches: ['Leaves out the kitchen island'] },
    { name: 'Nothing to be had', in: { ferryFrom: [-1, 0], rent: [1000000000, 2], rating: [3, 5], budget: 1 }, breaks: 'Counting at least one stand for every kitchen. Nobody can pay the rent here.' },
    { name: 'A dear kitchen', in: { ferryFrom: [-1, 0, 0, 0], rent: [10, 3, 4, 3], rating: [5, 1, 1, 1], budget: 10 }, breaks: 'Insisting on a stand at the kitchen. It alone uses up the budget, while the three others fit in together.', catches: ['Wants a stand at the kitchen'] },
    { name: 'Two arms', in: { ferryFrom: [-1, 0, 0, 1, 2], rent: [9, 1, 2, 2, 1], rating: [4, 1, 1, 1, 1], budget: 6 }, breaks: 'Keeping only the better one of two arms. Together they give four stands.', catches: ['Takes only the best arm', 'Counts only islands one ferry away'] },
    { name: 'The dear ones come first', in: { ferryFrom: [-1, 0, 0, 0, 0], rent: [5, 3, 1, 1, 1], rating: [2, 1, 1, 1, 1], budget: 8 }, breaks: 'Taking the stands in the order of their numbers. Then 5 and 3 use up the budget, and the cheap ones stay away.', catches: ['Takes the stands in the order of their numbers'] },
    { name: 'More than one has to go', in: { ferryFrom: [-1, 0, 0, 0], rent: [1, 6, 6, 6], rating: [7, 1, 1, 1], budget: 8 }, breaks: 'Throwing out one stand at most. With one 6 less the rents still come to 13.', catches: ['Throws out only one stand'] },
    { name: 'Great names', in: { ferryFrom: [-1, 0, 1, 2], rent: [1, 1, 1, 1], rating: [999999999, 900000000, 3, 1000000000], budget: 1000000000 }, breaks: 'Multiplying in 32 bits. The worth is nearly 4 billion.', catches: ['Multiplies in 32 bits'] },
    { name: 'Everything is dear', in: { ferryFrom: [-1, 0, 0, 0, 0, 0], rent: [1000000000, 333333333, 1000000000, 333333333, 333333333, 1000000000], rating: [1000000000, 1, 2, 3, 4, 5], budget: 1000000000 }, breaks: 'Adding the rents in 32 bits. Before the three dear ones fall out they come to 4 billion, and the worth is 3 billion.', catches: ['Multiplies in 32 bits'] },
    { name: 'Two thousand by chance', size: 2000, make: (r, n) => isles(r, n, (i) => r.int(Math.max(0, i - 6), i - 1), 1e6, 1e9, 5e7), breaks: 'A bag that gets another sum than its stands have, after many of them were thrown out.', catches: ['Wants a stand at the kitchen', 'Throws out only one stand', 'Takes the stands in the order of their numbers'] },
    { name: 'Largest size, one long chain', size: 100000, make: (r, n) => isles(r, n, (i) => i - 1, 1e4, 1e9, 1e9), breaks: 'Collecting and sorting everything beyond each island. That is 5 billion rents.', catches: ['collect-for-every-kitchen'] },
    { name: 'Largest size, a bush at the end', size: 100000, make: (r, n) => isles(r, n, (i) => Math.min(i - 1, n >> 1), 1e9, 1e9, 1e9), breaks: 'Going through the bush of 50,000 islands again for each of the 50,000 islands before it.', catches: ['collect-for-every-kitchen'] },
    { name: 'Largest size, a comb', size: 100000, make: (r, n) => isles(r, n, (i) => (i % 2 ? i - 1 : Math.max(0, i - 2)), 9e3, 1e9, 1e9), breaks: 'Emptying the large bag into the small one. On this comb that moves up to 100,000 stands for each tooth.', catches: ['collect-for-every-kitchen'] },
    { name: 'Largest size, two ferries everywhere', size: 100000, make: (r, n) => isles(r, n, (i) => (i - 1) >> 1, 9e3, 1e9, 1e9), breaks: 'Two bags of the same size meet on every island. So half of the stands move each time, and nothing is thrown out.' },
    { name: 'Largest size, all from island 0', size: 100000, make: (r, n) => isles(r, n, () => 0, 1e9, 1e9, 1e9), breaks: 'Adding the rents of all bags in 32 bits before anything is thrown out.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), dear = r.pick([4, 9, 30])
    return isles(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), dear, n > 8 ? 1e9 : r.pick([9, 30, 400]), r.int(1, dear * Math.ceil(n / 2)))
  },
  worst: (n) => ({ ferryFrom: range(-1, n - 1), rent: range(0, n).map((i) => ((i * 37) % 101) + 1), rating: range(0, n).map((i) => (i % 7) + 1), budget: 1e9 }),
  approaches: [{ code: { js: `
function push(heap, x) {
  let i = heap.length;
  heap.push(x);
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up] >= x) break;
    heap[i] = heap[up];
    i = up;
  }
  heap[i] = x;
}

function pop(heap) {
  const top = heap[0], x = heap.pop(), size = heap.length;
  if (size === 0) return top;
  let i = 0;
  while (2 * i + 1 < size) {
    let kid = 2 * i + 1;
    if (kid + 1 < size && heap[kid + 1] > heap[kid]) kid++;
    if (heap[kid] <= x) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = x;
  return top;
}

function bestWorth(ferryFrom, rent, rating, budget) {
  const bags = rent.map(() => []);                //@ begin
  const cost = rent.map(() => 0);
  let best = 0;                                   //@ begin
  for (let i = rent.length - 1; i >= 0; i--) {
    let bag = bags[i];
    push(bag, rent[i]);                           //@ own
    cost[i] += rent[i];                           //@ own
    while (cost[i] > budget) cost[i] -= pop(bag); //@ out
    best = Math.max(best, rating[i] * bag.length); //@ worth
    if (i === 0) break;
    const p = ferryFrom[i];
    if (bag.length > bags[p].length) {
      [bag, bags[p]] = [bags[p], bag];            //@ swap
    }
    for (const stand of bag) push(bags[p], stand);
    cost[p] += cost[i];                           //@ pour
    bags[i] = [];
  }
  return best;                                    //@ end
}
` } }],
}
