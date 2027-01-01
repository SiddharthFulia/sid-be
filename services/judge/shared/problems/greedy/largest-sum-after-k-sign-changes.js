// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['heaps'],
  call: {
    name: 'largestSum',
    takes: {
      cards: { type: 'int[]', label: 'Numbers on top', min: -10000, max: 10000, least: 1, upTo: 20000, most: 8 },
      k: { type: 'int', label: 'How many turns, k', min: 0, max: 100000, most: 12 },
    },
    gives: 'int',
  },
  examples: [
    { in: { cards: [4, -5, 2, -1, -3], k: 4 }, out: 13, why: 'Turn over -5, -3 and -1. One turn is left, and it does the least harm on the 1. That makes 4 + 5 + 2 - 1 + 3.' },
    { in: { cards: [-3, -7, 2, -5], k: 2 }, out: 11, why: 'Two turns are not enough for all three negative numbers. Turn over -7 and -5.' },
    { in: { cards: [5, -2, 3], k: 3 }, out: 10, why: 'Turn over -2. The two turns that are left can both go to the same card, which then lies as before.' },
  ],
  cases: [
    { name: 'No turns', in: { cards: [-4, 3], k: 0 } },
    { name: 'One card, turned often', in: { cards: [7], k: 100000 } },
    { name: 'One card, an odd number of turns', in: { cards: [7], k: 5 } },
    { name: 'A zero takes what is left', in: { cards: [-4, 0, 6, 2], k: 4 } },
    { name: 'Nothing negative, one turn', in: { cards: [6, 3, 8], k: 1 } },
    { name: 'The smallest one was negative', in: { cards: [-1, 3, -8, 5], k: 5 } },
    { name: 'A turn for each negative number', in: { cards: [-2, 4, -6, -3, 1], k: 3 } },
    { name: 'Two turns for four negative numbers', in: { cards: [-1, 4, -6, -2, -8], k: 2 } },
    { name: 'All negative, one turn too few', in: { cards: [-2, -9, -4, -1, -6], k: 4 } },
    { name: 'The largest numbers', in: { cards: [-10000, 10000, -10000, 9999], k: 3 } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(2, 8)) {
    const high = n > 8 ? 10000 : 9
    return { cards: r.ints(n, -high, high), k: r.int(1, n > 8 ? n : n + 3) }
  },
  worst: (n) => ({ cards: range(n).map((i) => ((i * 7919) % 20001) - 10000), k: n }),
  approaches: [{ code: { js: `
function largestSum(cards, k) {
  const bySize = [...cards].sort((a, b) => Math.abs(b) - Math.abs(a));   //@ sort
  for (let i = 0; i < bySize.length; i++) {
    if (bySize[i] < 0 && k > 0) {                            //@ look
      bySize[i] = -bySize[i];                                //@ turn
      k--;                                                   //@ turn
    }
  }
  const last = bySize.length - 1;
  if (k % 2 === 1) bySize[last] = -bySize[last];             //@ rest flip
  return bySize.reduce((sum, x) => sum + x, 0);              //@ end
}
` } }],
}
