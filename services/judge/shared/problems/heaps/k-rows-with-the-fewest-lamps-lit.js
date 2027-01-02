// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const chainOf = (lit, lamps) => '1'.repeat(lit) + '0'.repeat(lamps - lit)
const lamps = { type: 'grid', label: 'lamps: 1 = lit, 0 = dark' }
export default {
  level: 'easy',
  sections: ['binary-search', 'matrices'],
  call: {
    name: 'weakestChains',
    takes: {
      chains: { type: 'string[]', label: 'Chains, 1 is lit and 0 is dark', least: 1, upTo: 1000, most: 6 },
      k: { type: 'int', label: 'New batteries', min: 1, max: 1000, most: 6 },
    },
    gives: 'int[]',
    valid({ chains, k }) {
      if (!chains[0].length || chains.some((chain) => chain.length !== chains[0].length)) return 'Chains: all need the same number of lamps, at least one.'
      if (chains[0].length > 1000) return 'Chains: at most 1,000 lamps each.'
      if (chains.some((chain) => /[^01]/.test(chain))) return 'Chains: use 1 for a lit lamp and 0 for a dark one.'
      if (chains.some((chain) => chain.includes('01'))) return 'Chains: in each one all lit lamps (1) have to come before the dark ones (0).'
      if (k > chains.length) return `There are only ${chains.length} chains.`
    },
  },
  examples: [
    { in: { chains: ['111000', '100000', '111111', '100000', '111100'], k: 3 }, out: [1, 3, 0], why: 'Chains 1 and 3 have one lit lamp each, and chain 1 hangs higher. After them comes chain 0 with three.' },
    { in: { chains: ['110', '000', '111'], k: 2 }, out: [1, 0], why: 'Chain 1 is completely dark, so it is the weakest. Chain 0 has two lit lamps.' },
    { in: { chains: ['11', '11', '10'], k: 2 }, out: [2, 0], why: 'Chain 2 has the fewest. Chains 0 and 1 are equal, so the upper one is next.' },
  ],
  hidden: [
    { name: 'One dark lamp', in: { chains: ['0'], k: 1 }, breaks: 'Counting the chains from 1. The only one has the number 0.' },
    { name: 'One chain, all lit', in: { chains: ['1111'], k: 1 }, breaks: 'Searching for the first dark lamp in a chain that has none, or returning how many are lit.', catches: ['Returns the numbers of lamps'] },
    { name: 'Dark beside one lit lamp', in: { chains: ['100', '000', '100'], k: 2 }, breaks: 'A search that begins behind the first lamp. Then a dark chain counts as if one lamp were lit.', catches: ['Never looks at the first lamp'] },
    { name: 'All lit beside one dark lamp', in: { chains: ['1111', '1110', '1111'], k: 2 }, breaks: 'A search that leaves out the last lamp. Then all three chains seem to be equal.', catches: ['Never looks at the last lamp'] },
    { name: 'All equally weak', in: { chains: ['10', '10', '10', '10'], k: 3 }, breaks: 'Taking the lower one of two equal chains. The order is from top to bottom.', catches: ['Puts the lower one of equal chains first', 'Returns the numbers of lamps'] },
    { name: 'Every chain, weakest at the bottom', in: { chains: ['1110', '1100', '1000', '0000'], k: 4 }, breaks: 'Returning the numbers in rising order. The weakest chain hangs at the bottom here, so 3 is first.', catches: ['Returns the chains from top to bottom', 'Puts the strongest first'] },
    { name: 'The weakest comes last', in: { chains: ['111', '110', '100'], k: 1 }, breaks: 'Stopping as soon as k chains are found. Every chain has to be looked at, also the last one.', catches: ['Looks only at the first k chains', 'Puts the strongest first'] },
    { name: 'Ten lamps and two', in: { chains: ['111111111100', '110000000000', '111000000000'], k: 2 }, breaks: 'Comparing numbers as text. Then 10 comes before 2.', catches: ['Sorts the numbers as text'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'A wrong order among equal chains. With 1,000 chains there are always some of them.', catches: ['Puts the lower one of equal chains first', 'Puts the strongest first', 'Sorts the numbers as text', 'Returns the chains from top to bottom'] },
    { name: 'Largest size, everything lit', size: 1000, make: (r, n) => ({ chains: Array(n).fill('1'.repeat(n)), k: n }), want: ({ chains }) => range(0, chains.length), breaks: 'Searching for a dark lamp behind the end. No chain has one, and all are equally strong.', catches: ['Puts the lower one of equal chains first', 'Returns the numbers of lamps'] },
    { name: 'Largest size, weaker and weaker', size: 1000, make: 'worst', breaks: 'Throwing the wrong chain out. Each one is weaker than all above it, so every one has to come in.', catches: ['Looks only at the first k chains', 'Puts the strongest first', 'Returns the chains from top to bottom'] },
    { name: 'Largest size, three batteries', size: 1000, make: (r, n) => ({ chains: r.list(n, () => chainOf(r.int(0, n), n)), k: 3 }), breaks: 'Mistakes at the edges: a completely dark chain or one with a single lamp can be among the three.', catches: ['Puts the strongest first', 'Sorts the numbers as text'] },
  ],
  random(r, n) {
    const rows = n ?? r.int(1, 6), width = n ?? r.int(1, 6)
    return { chains: r.list(rows, () => chainOf(r.int(0, width), width)), k: n ? Math.max(1, n >> 1) : r.int(1, rows) }
  },
  worst: (n) => ({ chains: range(0, n).map((r) => chainOf(n - r, n)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function weakestChains(chains, k) {
  const r = chains.length, heap = [];
  for (let row = 0; row < r; row++) {
    let low = 0, high = chains[row].length;              //@ halve
    while (low < high) {                                 //@ halve
      const mid = (low + high) >> 1;                     //@ halve
      if (chains[row][mid] === "1") low = mid + 1;       //@ halve
      else high = mid;                                   //@ halve
    }
    const key = low * r + row;
    if (heap.length < k) add(heap, key);                 //@ add
    else if (key < heap[0]) replaceTop(heap, key);       //@ compare swap
  }
  return heap.sort((a, b) => a - b).map((key) => key % r);   //@ sort
}

function add(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[(i - 1) >> 1] < x) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = x;
}

function replaceTop(heap, x) {
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
    if (heap[child] <= x) break;
    heap[i] = heap[child];
    i = child;
  }
  heap[i] = x;
}
` } }],
}
