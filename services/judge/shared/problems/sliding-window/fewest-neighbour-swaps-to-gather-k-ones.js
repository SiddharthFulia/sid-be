// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sumOf = (list) => list.reduce((a, b) => a + b, 0)
export default {
  level: 'hard',
  sections: ['greedy', 'sorting'],
  call: {
    name: 'fewestSwaps',
    takes: {
      glasses: { type: 'int[]', label: 'Glasses, 1 is full', min: 0, max: 1, least: 1, upTo: 200000, most: 10 },
      k: { type: 'int', label: 'Full glasses for the tray k', min: 1, max: 200000, most: 10 },
    },
    gives: 'long',
    valid: ({ glasses, k }) => { const full = sumOf(glasses); return k > full ? `Full glasses for the tray k: only ${full} on the shelf ${full === 1 ? 'is' : 'are'} full, so k can be ${full} at most.` : undefined },
  },
  examples: [
    { in: { glasses: [1, 0, 1, 0, 0, 1, 1, 0, 0, 1], k: 4 }, out: 4, why: 'The last four full ones meet in the middle: the left one moves two places to the right, the last one two places to the left. The first four stand closer together, but they need five swaps.' },
    { in: { glasses: [1, 0, 0, 1, 0], k: 2 }, out: 2, why: 'Two empty glasses stand between them, and each swap gets rid of one.' },
    { in: { glasses: [0, 1, 1, 1, 0, 1], k: 3 }, out: 0, why: 'Three full ones stand side by side already.' },
  ],
  hidden: [
    { name: 'One full glass', in: { glasses: [1], k: 1 }, breaks: 'Looking for a partner. A single full glass is ready for the tray, with 0 swaps.' },
    { name: 'Two pairs and a wide gap', in: { glasses: [1, 1, 0, 0, 0, 1, 1], k: 4 }, breaks: 'Counting the empty glasses in between once. Each of them has to get past two full ones, whichever way it goes.', catches: ['Counts each empty glass once', 'Counts swaps of any two places'] },
    { name: 'One stands far away', in: { glasses: [1, 1, 1, 1, 0, 0, 0, 0, 1], k: 5 }, breaks: 'Meeting at the average. The four that stand together should stay where they are, and only the lonely one moves.', catches: ['Meets at the average'] },
    { name: 'Two against one', in: { glasses: [0, 1, 1, 0, 0, 0, 1], k: 3 }, breaks: 'Letting the two that stand together walk a part of the way. Each step of theirs costs two swaps and saves one.', catches: ['Meets at the average'] },
    { name: 'Every second one is full', in: { glasses: [1, 0, 1, 0, 1], k: 3 }, breaks: 'Counting the way to the middle glass itself. Its place is taken, so each neighbour can stop one place earlier.', catches: ['Forgets that each glass needs its own place'] },
    { name: 'The wider group is cheaper', in: { glasses: [1, 1, 0, 0, 1, 1, 0, 1], k: 4 }, breaks: 'Choosing the group that covers the shortest stretch. The first four do, with 4 swaps, but the last four need only 3.', catches: ['Takes the tightest group'] },
    { name: 'The last group is the best', in: { glasses: [1, 0, 0, 1, 0, 0, 1, 1], k: 2 }, breaks: 'A loop that ends one group too early. The last two full glasses are side by side already.', catches: ['Leaves out the last group'] },
    { name: 'Together at the very end', in: { glasses: [1, 0, 1, 0, 1, 1, 1], k: 3 }, breaks: 'Comparing before the last full glass has joined. Only the last group of three costs nothing.', catches: ['Leaves out the last group'] },
    { name: 'Largest size, small trays', size: 200000, make: (r, n) => { const glasses = r.list(n, () => (r.chance(0.02) ? 1 : 0)); glasses[0] = 1; return { glasses, k: Math.min(6, sumOf(glasses)) } }, breaks: 'Small slips at the edge of the window, on a shelf where only every fiftieth glass is full.', catches: ['Takes the tightest group', 'Forgets that each glass needs its own place', 'Meets at the average'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through 80,000 glasses again for each of the 80,000 groups.', catches: ['each-empty-glass'] },
    { name: 'Largest size, all but ten', size: 200000, make: (r, n) => { const glasses = r.list(n, () => r.int(0, 1)); glasses[0] = 1; return { glasses, k: Math.max(1, sumOf(glasses) - 10) } }, breaks: 'Counting the swaps in 32 bits. About 100,000 full glasses move 25,000 places each.', catches: ['Counts the swaps in 32 bits'] },
    { name: 'Largest size, full and empty in turn', size: 200000, make: (r, n) => { const glasses = range(0, n).map((i) => (i % 2 ? 0 : 1)); return { glasses, k: sumOf(glasses) } }, want: ({ k }) => Math.floor((k * k) / 4), breaks: 'Bringing all to one end, which doubles the work. And 2,500,000,000 swaps do not fit into 32 bits.', catches: ['Brings all to the first one', 'Counts the swaps in 32 bits'] },
    { name: 'Largest size, two crowds', size: 200000, make: (r, n) => { const side = n >> 2; return { glasses: range(0, n).map((i) => (i < side || i >= n - side ? 1 : 0)), k: 2 * side } }, want: ({ glasses, k }) => (glasses.length - k) * (k / 2), breaks: 'The most swaps there can be, 5,000,000,000: half of the full glasses have to cross 100,000 empty ones.', catches: ['Counts the swaps in 32 bits', 'Counts each empty glass once'] },
    { name: 'Largest size, no empty glass', size: 200000, make: (r, n) => ({ glasses: Array(n).fill(1), k: n >> 1 }), want: () => 0, breaks: 'Working out all 100,001 groups although nothing has to move at all.', catches: ['each-empty-glass'] },
    { name: 'Largest size, one tray for all', size: 200000, make: (r, n) => ({ glasses: Array(n).fill(1), k: n }), want: () => 0, breaks: 'Adding up the distances between places. 200,000 full glasses stand far apart, and yet nothing has to be swapped.', catches: ['Forgets that each glass needs its own place'] },
  ],
  random: (r, n = r.int(1, 10)) => {
    const often = n > 12 ? 0.8 : r.pick([0.3, 0.5, 0.7]), glasses = r.list(n, () => (r.chance(often) ? 1 : 0))
    if (!glasses.includes(1)) glasses[r.int(0, n - 1)] = 1
    const full = sumOf(glasses)
    return { glasses, k: n > 12 ? Math.max(1, full >> 1) : r.int(1, full) }
  },
  worst: (n) => { const glasses = Array.from({ length: n }, (_, i) => (i % 5 ? 1 : 0)); glasses[0] = 1; return { glasses, k: Math.max(1, sumOf(glasses) >> 1) } },
  approaches: [{ code: { js: `
function fewestSwaps(glasses, k) {
  const before = [];                                 //@ count
  let empty = 0;                                     //@ count
  for (const glass of glasses) {                     //@ count
    if (glass) before.push(empty);                   //@ count
    else empty++;                                    //@ count
  }
  const half = k >> 1;                               //@ pair
  let price = 0;                                     //@ pair
  for (let i = 0; i < half; i++) price += before[k - 1 - i] - before[i];  //@ pair
  let best = price;                                  //@ pair
  for (let first = 1; first + k <= before.length; first++) {
    const last = first + k - 1;                      //@ slide
    price += before[first - 1] - before[first - 1 + half];  //@ slide
    price += before[last] - before[last - half];     //@ slide
    if (price < best) best = price;                  //@ better
  }
  return best;                                       //@ end
}
` } }],
}
