// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const hill = (n, box) => range(0, n).map((i) => 1000000 - 4 * Math.abs(i - box))
export default {
  level: 'hard',
  sections: ['arrays', 'greedy'],
  call: {
    name: 'bestChain',
    takes: {
      panels: { type: 'int[]', label: 'Power of each panel', min: 1, max: 1000000, least: 1, upTo: 200000, most: 9 },
      box: { type: 'int', label: 'Panel at the cable, from 0', min: 0, max: 199999 },
    },
    gives: 'long',
    valid: ({ panels, box }) => (box >= panels.length ? `There are ${panels.length} panels, so the one at the cable is at most ${panels.length - 1}.` : undefined),
  },
  examples: [
    { in: { panels: [3, 5, 6, 2, 7, 4, 6, 1], box: 4 }, out: 14, why: 'The cable starts at the 7. Without the 1 at the end, seven panels are in the chain. The weakest gives 2, and 7 · 2 = 14. The chain 7, 4, 6 gives only 3 · 4 = 12.' },
    { in: { panels: [8, 3, 4, 9], box: 0 }, out: 12, why: 'The cable starts at the first panel. Alone it gives 8, but all four together give 4 · 3 = 12.' },
    { in: { panels: [5, 1, 5, 5], box: 1 }, out: 4, why: 'The weakest panel lies at the cable, so every chain gives 1 for each panel, and the longest one is best. The last two would give 10, but they do not reach the cable.' },
  ],
  hidden: [
    { name: 'A single panel', in: { panels: [7], box: 0 }, breaks: 'Looking at a neighbour first. There is none, so the panel at the cable is the whole answer.' },
    { name: 'The cable at the first panel', in: { panels: [2, 3, 3, 3], box: 0 }, breaks: 'Stopping as soon as the chain reaches one end of the row. Here it stands there from the beginning.', catches: ['Stops at the first end of the row'] },
    { name: 'The cable at the last panel', in: { panels: [6, 5, 9, 4, 8], box: 4 }, breaks: 'Waiting for a neighbour on the right. There is none, and the chain has to take all four panels on the left to give 5 · 4 = 20.', catches: ['Stops at the first end of the row'] },
    { name: 'First worse, then much better', in: { panels: [4, 4, 4, 4, 9, 1], box: 4 }, breaks: 'Stopping when the next panel lowers the power. The first 4 makes 8 out of 9, but all four of them make 20.', catches: ['Stops when the power falls'] },
    { name: 'Strong panels on one side only', in: { panels: [1, 1, 1, 6, 5, 5, 4], box: 3 }, breaks: 'Growing to both sides in the same step. That takes a 1 into the chain at once, and the four strong panels give 16.', catches: ['Grows to both sides at once'] },
    { name: 'The best chain lies elsewhere', in: { panels: [9, 9, 9, 1, 2, 3], box: 5 }, breaks: 'Looking for the best chain of the whole row. The three 9s give 27, but the cable does not reach them without the 1.', catches: ['Forgets the cable'] },
    { name: 'The cable at a weak panel', in: { panels: [6, 2, 7, 5], box: 1 }, breaks: 'Keeping the panel at the cable out of the count because it is weak. It sets the limit: 4 · 2 = 8.', catches: ['Forgets the cable'] },
    { name: 'The cable at the strongest panel', in: { panels: [5, 6, 8, 6, 5], box: 2 }, breaks: 'Taking only panels that give at least as much as the one at the cable. That leaves 8, and the whole row gives 25.', catches: ['Nobody weaker than the panel at the cable'] },
    { name: 'All the same', in: { panels: [3, 3, 3, 3], box: 2 }, breaks: 'Waiting for a neighbour that is stronger than the other one. Equal panels have to be taken too, from either side.' },
    { name: 'Largest size, all at full power', size: 200000, make: (r, n) => ({ panels: Array(n).fill(1000000), box: n >> 1 }), want: ({ panels }) => panels.length * 1000000, breaks: 'A product in 32 bits. 200,000 panels with 1,000,000 each make 200 billion.', catches: ['every-chain', 'Multiplies in 32 bits'] },
    { name: 'Largest size, a hill around the cable', size: 200000, make: 'worst', breaks: 'Trying each left end with each right end. That makes 10 billion chains, and no panel here is a reason to stop early.', catches: ['every-chain', 'Multiplies in 32 bits'] },
    { name: 'Largest size, the cable at the far end', size: 200000, make: (r, n) => ({ panels: range(0, n).map((i) => 300000 + i + r.int(0, 300000)), box: n - 1 }), breaks: 'Code that wants a neighbour on both sides. The chain can only grow to the left here, 199,999 times.', catches: ['Stops at the first end of the row', 'Stops when the power falls', 'Multiplies in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying all pairs of ends. Large and small panels lie side by side here, so the power falls and rises again and again.', catches: ['every-chain', 'Grows to both sides at once'] },
  ],
  random: (r, n) => {
    if (n) return { panels: r.ints(n, 1, 1000000), box: (n >> 2) + r.int(0, n >> 1) }
    const k = r.int(1, 9)
    return { panels: r.ints(k, 1, r.pick([4, 9])), box: r.int(0, k - 1) }
  },
  worst: (n) => ({ panels: hill(n, n >> 1), box: n >> 1 }),
  approaches: [{ code: { js: `
function bestChain(panels, box) {
  let left = box, right = box;                              //@ begin
  let weakest = panels[box], best = weakest;                //@ begin
  const last = panels.length - 1;                           //@ begin
  while (left > 0 || right < last) {
    const before = left > 0 ? panels[left - 1] : 0;         //@ look
    const behind = right < last ? panels[right + 1] : 0;    //@ look
    if (before > behind) {
      left--;                                               //@ goLeft
      weakest = Math.min(weakest, before);                  //@ goLeft
    } else {
      right++;                                              //@ goRight
      weakest = Math.min(weakest, behind);                  //@ goRight
    }
    best = Math.max(best, weakest * (right - left + 1));    //@ measure
  }
  return best;                                              //@ end
}
` } }],
}
