// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['linked-lists', 'heaps'],
  call: {
    name: 'bestContracts',
    takes: {
      gain: { type: 'int[]', label: 'Gain on each day', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 9 },
      contracts: { type: 'int', label: 'Contracts at most', min: 1, max: 100000, most: 9 },
    },
    gives: 'long',
  },
  examples: [
    { in: { gain: [3, -1, 4, -7, 3, -5, 6, -2, 5], contracts: 2 }, out: 15, why: 'One contract for the first three days brings 3 − 1 + 4 = 6, one for the last three brings 6 − 2 + 5 = 9. The single 3 between them stays out.' },
    { in: { gain: [5, -2, 6], contracts: 2 }, out: 11, why: 'Two contracts for one day each. Whoever takes the best single stretch first, all three days for 9, has no use for the second.' },
    { in: { gain: [-4, -1, -3], contracts: 1 }, out: 0, why: 'Every day loses money, so you sign nothing.' },
  ],
  hidden: [
    { name: 'One cold day', in: { gain: [-4], contracts: 1 }, breaks: 'Code that always signs something. Nothing is better than a loss of 4.', catches: ['Signs at least one'] },
    { name: 'More contracts than gains', in: { gain: [2, -1, 3], contracts: 5 }, breaks: 'Using up all contracts. There are only three days, and the cold one is best left alone.', catches: ['Signs every contract'] },
    { name: 'The best stretch has to be split', in: { gain: [4, 4, -3, 7, -9, 2], contracts: 3 }, breaks: 'Taking the best stretch, then the best of what is left. The first one swallows the loss of 3 for good.', catches: ['Takes the best stretch each time'] },
    { name: 'Cold days at both ends', in: { gain: [-1, 5, -3, 4, -1], contracts: 1 }, breaks: 'Treating the loss at the edge as a gap. There is nothing behind it, so covering it saves no contract.', catches: ['Covers the loss at the edge'] },
    { name: 'A small gain between large losses', in: { gain: [6, -5, 1, -5, 7], contracts: 2 }, breaks: 'Only covering losses. To give up the 1 is cheaper than to cover a 5.', catches: ['Only covers losses'] },
    { name: 'A second melt beside the first', in: { gain: [5, -1, 4, -2, 6, -9, 7], contracts: 1 }, breaks: 'Taking the 4 from the heap. It melted into a larger block before, so giving it up saves nothing.', catches: ['Uses blocks that are gone'] },
    { name: 'Losses at the edge, and a gone block', in: { gain: [-2, 9, -3, 2, -8, 8, -1, 5, -2], contracts: 1 }, breaks: 'Both at once: the loss of 2 outside is not a gap, and the 2 inside goes with the 3 beside it.', catches: ['Covers the loss at the edge', 'Uses blocks that are gone'] },
    { name: 'Days that bring nothing', in: { gain: [0, 4, 0, 4, -3, 2, 0], contracts: 1 }, breaks: 'Ending a contract at a day with 0. It costs nothing to cover it.' },
    { name: 'Largest size, warm and cold in turn', size: 100000, make: (r, n) => ({ gain: range(0, n).map((d) => (d % 2 ? -1000000 : 1000000)), contracts: n }), want: ({ gain }) => (gain.length / 2) * 1000000, breaks: 'A sum in 32 bits. All gains together are 50 billion, and there are contracts enough.', catches: ['table-of-contracts', 'Adds in 32 bits'] },
    { name: 'Largest size, small losses', size: 100000, make: (r, n) => ({ gain: range(0, n).map((d) => (d % 2 ? -1 : 1000000)), contracts: 1 }), want: ({ gain }) => (gain.length / 2) * 1000000 - (gain.length / 2 - 1), breaks: 'Choosing among the gains alone. One contract can cover all losses of 1 and keeps almost everything.', catches: ['Takes the largest gains', 'Adds in 32 bits'] },
    { name: 'Largest size, covering never pays', size: 100000, make: (r, n) => ({ gain: range(0, n).map((d) => (d % 2 ? -1000000 : 1)), contracts: n >> 2 }), want: ({ contracts }) => contracts, breaks: 'Joining contracts to get down to the allowed number. Here half of the gains have to be given up.', catches: ['table-of-contracts', 'Only covers losses'] },
    { name: 'Largest size, all blocks alike', size: 100000, make: (r, n) => ({ gain: range(0, n).map((d) => (d % 2 ? -1000000 : 1000000)), contracts: 1 }), want: () => 1000000, breaks: 'Walking step by step over the blocks that are gone to find a neighbour. One block can melt again and again here.' },
    { name: 'Largest size, in turn by chance', size: 100000, make: (r, n) => ({ gain: range(0, n).map((d) => (d % 2 ? -r.int(1, 1000000) : r.int(1, 1000000))), contracts: Math.floor(n * 0.4) }), breaks: 'A table of days and contracts. It would need 4 billion steps.', catches: ['table-of-contracts'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ gain: r.ints(n, -1000000, 1000000), contracts: Math.min(50, n) }), breaks: 'A heap that is out of order somewhere. Almost every block melts here, most of them many times, and one wrong choice shows in the total.', catches: ['Only covers losses', 'Takes the largest gains'] },
  ],
  random(r, n = r.int(1, 9)) {
    const turn = r.chance(0.6)
    return { gain: r.list(n, (d) => (turn ? (d % 2 ? -1 : 1) * r.int(1, 9) : r.int(-9, 9))), contracts: turn ? r.int(1, 2) : r.int(1, 3) }
  },
  worst: (n) => ({ gain: range(0, n).map((d) => (d % 2 ? -1 : 1) * ((d * 7919) % 1000000 + 1)), contracts: Math.max(1, n >> 2) }),
  approaches: [{ code: { js: `
function bestContracts(gain, contracts) {
  const WALL = 1e15, blocks = [-WALL];
  for (const x of gain) {
    if (x > 0 === blocks[blocks.length - 1] > 0) blocks[blocks.length - 1] += x;
    else blocks.push(x);
  }
  if (blocks[blocks.length - 1] > 0) blocks.push(0);
  blocks[blocks.length - 1] -= WALL;

  const m = blocks.length, heap = [], gone = new Uint8Array(m);
  const before = blocks.map((_, i) => i - 1), after = blocks.map((_, i) => i + 1);
  const cheaper = (i, j) => Math.abs(blocks[i]) < Math.abs(blocks[j]);

  function push(i) {
    let at = heap.push(i) - 1;
    while (at > 0 && cheaper(i, heap[(at - 1) >> 1])) {
      heap[at] = heap[(at - 1) >> 1];
      at = (at - 1) >> 1;
    }
    heap[at] = i;
  }

  function pop() {
    const top = heap[0], last = heap.pop(), size = heap.length;
    if (!size) return top;
    let at = 0;
    for (let kid = 1; kid < size; kid = 2 * at + 1) {
      if (kid + 1 < size && cheaper(heap[kid + 1], heap[kid])) kid++;
      if (!cheaper(heap[kid], last)) break;
      heap[at] = heap[kid];
      at = kid;
    }
    heap[at] = last;
    return top;
  }

  blocks.forEach((_, i) => push(i));
  let count = blocks.filter((x) => x > 0).length;            //@ begin
  let total = blocks.reduce((t, x) => t + Math.max(0, x), 0);  //@ begin
  while (count > contracts) {
    const i = pop();                                         //@ pop
    if (gone[i]) {
      continue;                                              //@ skip
    }
    total -= Math.abs(blocks[i]);                            //@ melt
    count--;                                                 //@ melt
    const a = before[i], b = after[i];
    blocks[i] += blocks[a] + blocks[b];                      //@ melt
    gone[a] = gone[b] = 1;                                   //@ melt
    before[i] = before[a];
    after[i] = after[b];
    if (before[i] >= 0) after[before[i]] = i;
    if (after[i] < m) before[after[i]] = i;
    push(i);                                                 //@ melt
  }
  return total;                                              //@ end
}
` } }],
}
