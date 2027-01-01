// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting', 'greedy'],
  call: {
    name: 'lowestRent',
    takes: {
      metres: { type: 'int[]', label: 'Square metres', min: 1, max: 10000, least: 1, upTo: 200000, most: 8 },
      rents: { type: 'int[]', label: 'Least rent in euros', min: 1, max: 1000000, least: 1, upTo: 200000, most: 8 },
      k: { type: 'int', label: 'Meadows needed', min: 1, max: 200000 },
    },
    gives: 'long',
    valid({ metres, rents, k }) {
      if (metres.length !== rents.length) return 'Each meadow needs its square metres and its rent.'
      return k > metres.length ? 'The festival cannot take more meadows than there are.' : undefined
    },
  },
  examples: [
    { in: { metres: [20, 50, 10, 30, 40], rents: [97, 150, 85, 88, 160], k: 3 }, out: 450, why: 'At 5 euros per square metre the meadows with 20, 30 and 40 square metres cost 100, 150 and 200 euros. All three farmers get what they asked for or more. At 4 euros the first one would refuse.' },
    { in: { metres: [7, 4], rents: [30, 30], k: 1 }, out: 32, why: 'The small meadow needs 8 euros per square metre and the large one only 5. Still 4 times 8 is less than 7 times 5.' },
    { in: { metres: [12, 12, 12], rents: [12, 24, 50], k: 3 }, out: 180, why: 'All three are needed, so the last farmer decides. He wants 50 euros for 12 square metres, which takes a price of 5 euros for everybody.' },
  ],
  hidden: [
    { name: 'One meadow', in: { metres: [6], rents: [20], k: 1 }, breaks: 'Taking 20 euros, or a price of 3. Only whole euros per square metre count, and 3 would be too little.', catches: ['Rounds the price down', 'Calculates with parts of a euro', 'Pays each farmer what he asks for'] },
    { name: 'The price comes out even', in: { metres: [5, 8], rents: [20, 32], k: 2 }, breaks: 'Adding one euro although the division has no rest. 4 euros are exactly enough for both.', catches: ['Adds a euro even without a rest'] },
    { name: 'The smallest meadow is dear', in: { metres: [1, 10, 10], rents: [100, 20, 20], k: 2 }, breaks: 'Taking the smallest meadows. The farmer with 1 square metre would drive the price up to 100 euros.', catches: ['Takes the k smallest meadows'] },
    { name: 'The cheapest price is for a giant', in: { metres: [100, 5, 5], rents: [100, 10, 15], k: 2 }, breaks: 'Taking the meadows with the lowest prices. The large one costs 200 euros, and the two small ones together 30.', catches: ['Takes the k lowest prices'] },
    { name: 'A low rent for very little', in: { metres: [1, 9, 11], rents: [12, 18, 22], k: 2 }, breaks: 'Taking the two lowest rents. 12 euros for one square metre are a high price, and all others would get it too.', catches: ['Takes the k lowest rents', 'Pays each farmer what he asks for'] },
    { name: 'All of them', in: { metres: [3, 8, 2, 6], rents: [10, 10, 9, 10], k: 4 }, breaks: 'Comparing before all `k` meadows are there, or never, because nothing is ever dropped.', catches: ['Calculates with parts of a euro'] },
    { name: 'All at the same price', in: { metres: [30, 10, 20, 40], rents: [60, 20, 40, 80], k: 2 }, breaks: 'Looking at a price once only. At 2 euros four farmers agree, and the two smallest meadows are not the first ones.', catches: ['Takes the k lowest prices', 'Adds a euro even without a rest'] },
    { name: 'More than 32 bits', in: { metres: [1, 10000], rents: [1000000, 10000], k: 2 }, breaks: 'Multiplying in 32 bits. A price of a million for 10,001 square metres is ten billion.', catches: ['Calculates in 32 bits'] },
    { name: 'Middle size, by chance', size: 1200, make: 'random', breaks: 'Anything that is right only for a handful of meadows. Here two different ways are compared.', catches: ['Takes the k lowest prices', 'Takes the k smallest meadows', 'Takes the k lowest rents', 'Rounds the price down'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Sorting the meadows again for every price. There are 200,000 farmers and thousands of prices.', catches: ['every-price-afresh', 'Calculates in 32 bits'] },
    { name: 'Largest size, each new one is smaller', size: 200000, make: 'worst', breaks: 'Moving up a sorted list for each new meadow. Every farmer who agrees brings a smaller meadow than all before him.', catches: ['every-price-afresh'] },
    { name: 'Largest size, all are needed', size: 200000, make: (r, n) => ({ metres: range(0, n).map((i) => (i === n >> 1 ? 1 : 10000)), rents: Array(n).fill(1000000), k: n }), want: ({ metres }) => 1000000 * (10000 * (metres.length - 1) + 1), breaks: 'A sum in 32 bits. One farmer with a single square metre asks for a million, and now all get that price.', catches: ['every-price-afresh', 'Calculates in 32 bits'] },
  ],
  random(r, n = r.int(1, 7)) {
    const big = n > 8, metres = r.ints(n, 1, big ? 10000 : r.pick([6, 20]))
    return { metres, rents: metres.map((m) => Math.min(1000000, Math.max(1, m * r.int(1, big ? 90 : 9) - r.int(0, m - 1)))), k: big ? Math.max(1, Math.floor(n / 3)) : r.int(1, n) }
  },
  worst(n) {
    const metres = range(0, n).map((i) => 10000 - Math.floor((i * 9999) / n))
    return { metres, rents: metres.map((m, i) => m * (1 + Math.floor((i * 99) / n))), k: Math.max(1, n >> 1) }
  },
  approaches: [{ code: { js: `
function lowestRent(metres, rents, k) {
  const fields = metres.map((size, i) => [Math.ceil(rents[i] / size), size]);   //@ sort
  fields.sort((a, b) => a[0] - b[0]);                    //@ sort
  const heap = [];
  let total = 0, best = Infinity;
  for (const [price, size] of fields) {
    add(heap, size);                                     //@ add
    total += size;                                       //@ add
    if (heap.length > k) {
      total -= takeLargest(heap);                        //@ drop
    }
    if (heap.length === k) {
      best = Math.min(best, price * total);              //@ compare
    }
  }
  return best;                                           //@ end
}

function add(heap, size) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1] < size) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = size;
}

function takeLargest(heap) {
  const top = heap[0], last = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
    if (heap[child] <= last) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = last;
  return top;
}
` } }],
}
