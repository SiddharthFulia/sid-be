// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 20000
export default {
  level: 'hard',
  sections: ['sorting', 'backtracking'],
  call: {
    name: 'bestSelections',
    takes: {
      gains: { type: 'int[]', label: 'What each request brings', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 6 },
      k: { type: 'int', label: 'How many selections', min: 1, max: MOST, most: 12 },
    },
    gives: 'long[]',
    valid: ({ gains, k }) => (k > 2 ** gains.length ? `With ${gains.length === 1 ? '1 request' : `${gains.length} requests`} there are only ${2 ** gains.length} selections.` : undefined),
  },
  examples: [
    { in: { gains: [7, -2, 12, -5, 3], k: 6 }, out: [22, 20, 19, 17, 17, 15], why: 'Best of all is 7 + 12 + 3 = 22. With the -2 it is 20, without the 3 it is 19. Both changes together make 17, and so does the 22 with the -5.' },
    { in: { gains: [-8, -1], k: 4 }, out: [0, -1, -8, -9], why: 'No request pays, so it is best to stay at home. There are only four selections, and all four are wanted.' },
    { in: { gains: [4, 4], k: 3 }, out: [8, 4, 4], why: 'Each of the two requests can be the one that is accepted. These are two selections with the same sum.' },
  ],
  hidden: [
    { name: 'One request', in: { gains: [5], k: 2 }, breaks: 'Believing that at least one request has to be accepted. No concert is a selection too, and it brings 0.', catches: ['Leaves out the empty selection'] },
    { name: 'Only the best one', in: { gains: [9, -4, 6], k: 1 }, breaks: 'Adding the -4 to the first sum, or listing a change that nobody asked for. The answer has one number.', catches: ['Begins with the sum of everything'] },
    { name: 'Nothing pays', in: { gains: [-4, -9, -2], k: 4 }, breaks: 'Beginning with the sum of all numbers. Here the best selection is the empty one.', catches: ['Begins with the sum of everything', 'Lists only what can be left out'] },
    { name: 'Two small changes, one large one', in: { gains: [50, 2, 3, 40], k: 5 }, breaks: 'Changing the best selection in one place only. Without 2 and 3 it still brings 90, much more than without the 40.', catches: ['Changes one request only'] },
    { name: 'Costs in any order', in: { gains: [30, 1, 20, 2], k: 6 }, breaks: 'Going through the costs without sorting them. Then 23 comes out long before 51.', catches: ['Does not sort the costs'] },
    { name: 'Twice the same gain', in: { gains: [6, 6], k: 4 }, breaks: 'Keeping each sum once. Two selections bring 6.', catches: ['Lists equal sums only once'] },
    { name: 'Every selection there is', in: { gains: [-3, 10, 4], k: 8 }, breaks: 'Reaching one selection in two ways, and then missing others. All eight have to come out once.', catches: ['Reaches some selections twice', 'Lists only what can be left out'] },
    { name: 'Minus by its amount', in: { gains: [-6, 2, -1], k: 5 }, breaks: 'Sorting the numbers with their sign. The -6 is the most expensive change here, not the cheapest.', catches: ['Does not sort the costs', 'Lists only what can be left out'] },
    { name: 'A concert for nothing', in: { gains: [0, 5], k: 4 }, breaks: 'Dropping a gain of 0. Accepting it or not are two selections, so every sum comes twice.', catches: ['Lists equal sums only once', 'Leaves out the empty selection'] },
    { name: 'More than 32 bits', in: { gains: [1000000000, 1000000000, -1000000000, 1000000000], k: 3 }, breaks: 'Adding up in 32 bits. The best selection brings 3 billion.', catches: ['Adds up in 32 bits'] },
    { name: 'Sixteen requests', size: 16, make: (r, n) => ({ gains: r.ints(n, -40, 40), k: Math.min(3000, 2 ** n) }), breaks: 'Small mistakes that show only after some hundred sums. Three different ways have to agree here.', catches: ['Changes one request only', 'Reaches some selections twice', 'Lists equal sums only once'] },
    { name: 'Middle size', size: 1500, make: (r, n) => ({ gains: r.ints(n, -2000, 2000), k: n }), breaks: 'Writing down every selection. 1,500 requests have more of them than the universe has atoms.', catches: ['every-selection', 'Changes one request only'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through all requests and keeping the best 20,000 sums each time. That is 4 billion steps.', catches: ['every-selection', 'one-request-after-another', 'Adds up in 32 bits'] },
    { name: 'Largest size, all pay the most', size: 200000, make: (r, n) => ({ gains: Array(n).fill(1000000000), k: Math.min(MOST, n) }), want: ({ gains, k }) => range(0, k).map((i) => (gains.length - (i > 0 ? 1 : 0)) * 1000000000), breaks: 'Sums that do not fit into 32 bits. The best selection brings 200,000,000,000,000 euros.', catches: ['every-selection', 'one-request-after-another', 'Adds up in 32 bits'] },
    { name: 'Largest size, costs from 1 up', size: 200000, make: (r, n) => ({ gains: range(1, n + 1).map((x) => (x % 2 ? x : -x)), k: Math.min(MOST, n) }), breaks: 'Changing only a few requests at a time. The next best selections differ from the best one in many cheap ones.', catches: ['every-selection', 'one-request-after-another', 'Changes one request only'] },
  ],
  random(r, n) {
    if (n) return { gains: r.ints(n, -1000000000, 1000000000), k: Math.min(MOST, n) }
    const many = r.int(1, 6), high = r.pick([3, 9, 50])
    return { gains: r.ints(many, -high, high), k: r.int(1, Math.min(12, 2 ** many)) }
  },
  worst: (n) => ({ gains: range(1, n + 1).map((x) => (x % 2 ? x : -x)), k: Math.min(MOST, n) }),
  approaches: [{ code: { js: `
function bestSelections(gains, k) {
  let best = 0;                                          //@ best
  for (const gain of gains) if (gain > 0) best += gain;  //@ best
  const costs = gains.map((gain) => Math.abs(gain)).sort((a, b) => a - b);   //@ best
  const sums = [best], heap = [];                        //@ best
  add(heap, [costs[0], 0]);                              //@ first
  while (sums.length < k) {
    const [cost, i] = takeTop(heap);                     //@ take
    sums.push(best - cost);                              //@ take
    if (i + 1 < costs.length) {
      add(heap, [cost + costs[i + 1], i + 1]);           //@ more
      add(heap, [cost - costs[i] + costs[i + 1], i + 1]);   //@ move
    }
  }
  return sums;                                           //@ end
}

function add(heap, set) {
  let i = heap.push(set) - 1;
  while (i > 0 && heap[(i - 1) >> 1][0] > set[0]) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = set;
}

function takeTop(heap) {
  const top = heap[0], last = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (heap[child][0] >= last[0]) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = last;
  return top;
}
` } }],
}
