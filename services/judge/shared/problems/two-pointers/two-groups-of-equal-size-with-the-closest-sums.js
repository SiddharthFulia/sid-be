// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['offline-methods', 'backtracking'],
  call: {
    name: 'smallestTilt',
    takes: { off: { type: 'int[]', label: 'Grams off the plan', min: -10000000, max: 10000000, least: 2, upTo: 36, most: 8 } },
    gives: 'int',
    valid: ({ off }) => (off.length % 2 ? 'Both sides take the same number of containers, so an even number of them is needed.' : undefined),
  },
  examples: [
    { in: { off: [3, 4, -3, 6, 5, 7] }, out: 2, why: '3 + 4 + 5 = 12 on one side and −3 + 6 + 7 = 10 on the other. 4 + 7 against the other four would be 11 and 11, but both sides need three containers.' },
    { in: { off: [4, 5, 3, -2, 6, 6] }, out: 2, why: 'The first three together have 12, the last three have 10. Nothing comes closer.' },
    { in: { off: [0, -4] }, out: 4, why: 'With two containers there is only one way, one on each side.' },
  ],
  hidden: [
    { name: 'The two extremes', in: { off: [-10000000, 10000000] }, breaks: 'Code that adds up distances from 0, where −10,000,000 and 10,000,000 look alike. The sides differ by 20,000,000.' },
    { name: 'One against three would fit', in: { off: [3, 1, 1, 5] }, breaks: 'Forgetting that both sides take the same number. 5 against 3, 1 and 1 would be even, but that is one against three.', catches: ['Forgets that both sides take the same number'] },
    { name: 'The first half stays together', in: { off: [-1, 1, -3, 3] }, breaks: 'Taking the same number from both halves of the list. The only even way puts the first two on one side.', catches: ['Takes the same number from both halves'] },
    { name: 'Heaviest first goes wrong', in: { off: [-1, 9, 0, 1, 8, -3] }, breaks: 'Putting the next heaviest one on the lighter side. At the end one place is left for −3, beside 8 and 1. It would be needed beside 9.', catches: ['Puts the next heaviest on the lighter side'] },
    { name: 'Two neighbours on one side', in: { off: [-1, 1, 3, 0, 3, 8] }, breaks: 'Sorting and taking one of each two neighbours. Here 8 needs −1 and 0 beside it, which are neighbours.', catches: ['Takes one of each two neighbours'] },
    { name: 'All lighter than planned', in: { off: [-5, -1, -9, -4, -2, -7] }, breaks: 'Going back as soon as one side has more than half. With negative numbers every sum begins above the half and comes down later.', catches: ['Gives up when a side is above the half'] },
    { name: 'All the same', in: { off: [6, 6, 6, 6, 6, 6, 6, 6] }, breaks: 'Taking the chosen ones out by their value to find the other side. With eight equal ones all of them go at once.' },
    { name: 'Four of them exactly as planned', in: { off: [0, 0, 0, 0, 7, 7, 7, 7] }, breaks: 'Remembering only one number of containers for each sum. Here the sum 0 comes from 0, 1, 2, 3 or 4 of them, and the answer needs 2.' },
    { name: 'Largest size, by chance', size: 18, make: 'random', breaks: 'Trying all ways to choose 18 of 36 containers. Even with the first one fixed on one side there are 4.5 billion.', catches: ['every-split', 'Puts the next heaviest on the lighter side', 'Takes one of each two neighbours'] },
    { name: 'Largest size, growing weights', size: 18, make: 'worst', breaks: 'Comparing each sum of one half with each fitting sum of the other. That makes 9 billion pairs again.', catches: ['every-split', 'Puts the next heaviest on the lighter side'] },
    { name: 'Largest size, one lighter than all', size: 18, make: (r, n) => ({ off: [...Array(2 * n - 1).fill(10000000), -10000000] }), want: () => 20000000, breaks: 'Trying all ways although nearly all of them are the same. Whoever gets the light one is 20,000,000 behind.', catches: ['every-split', 'Forgets that both sides take the same number'] },
  ],
  random: (r, n = r.int(1, 4)) => ({ off: r.ints(2 * n, n > 4 ? -10000000 : -6, n > 4 ? 10000000 : 9) }),
  worst: (n) => ({ off: range(0, 2 * n).map((i) => Math.round(1.5 ** i) * (i % 3 ? 1 : -1)).map((x) => x % 9999991) }),
  approaches: [{ code: { js: `
function smallestTilt(off) {
  const n = off.length / 2, total = off.reduce((a, b) => a + b, 0);
  const first = sumsByCount(off.slice(0, n));         //@ lists
  const second = sumsByCount(off.slice(n));           //@ lists
  let best = Infinity;
  for (let k = 0; k <= n; k++) {
    const a = first[k], b = second[n - k];            //@ rows
    let i = 0, j = b.length - 1;                      //@ rows
    while (i < a.length && j >= 0) {
      const tilt = 2 * (a[i] + b[j]) - total;         //@ weigh
      best = Math.min(best, Math.abs(tilt));          //@ weigh
      if (tilt < 0) i++;                              //@ more
      else j--;                                       //@ less
    }
  }
  return best;                                        //@ end
}

function sumsByCount(half) {
  const lists = [[0]];
  for (const x of half) {
    lists.push([]);                                   //@ grow
    for (let k = lists.length - 1; k > 0; k--) {      //@ grow
      lists[k] = merged(lists[k], lists[k - 1], x);   //@ grow
    }
  }
  return lists;
}

function merged(stay, more, x) {
  const result = [];                                  //@ merge
  let p = 0, q = 0;                                   //@ merge
  while (p < stay.length || q < more.length) {        //@ merge
    if (q === more.length || (p < stay.length && stay[p] <= more[q] + x)) {  //@ merge
      result.push(stay[p++]);
    } else {
      result.push(more[q++] + x);                     //@ merge
    }
  }
  return result;                                      //@ merge
}
` } }],
}
