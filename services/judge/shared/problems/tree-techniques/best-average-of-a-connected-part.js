// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const camps = (r, n, on, most = 1000) => ({ before: range(0, n).map((i) => (i ? on(i) : -1)), finds: range(0, n).map(() => r.int(0, most)), cost: range(0, n).map(() => r.int(1, most)) })
export default {
  level: 'very hard',
  sections: ['binary-search', 'dp-advanced'],
  call: {
    name: 'bestYield',
    takes: {
      before: { type: 'int[]', label: 'Supplied from camp', min: -1, max: 998, least: 1, upTo: 1000, most: 8 },
      finds: { type: 'int[]', label: 'Fossils there', min: 0, max: 1000, least: 1, upTo: 1000, most: 8 },
      cost: { type: 'int[]', label: 'Cost of the camp', min: 1, max: 1000, least: 1, upTo: 1000, most: 8 },
      k: { type: 'int', label: 'Number of camps', min: 1, max: 500 },
    },
    gives: 'int',
    valid({ before, finds, cost, k }) {
      if (finds.length !== before.length || cost.length !== before.length) return 'All three rows need the same length, one entry for each camp.'
      if (before[0] !== -1) return 'Camp 0 is the base. Write -1 there.'
      const odd = before.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd >= 0) return `Camp ${odd} needs a camp before it with a smaller number.`
      return k > before.length ? `There are only ${before.length} camps to choose from.` : undefined
    },
  },
  examples: [
    { in: { before: [-1, 0, 0, 1, 1, 2, 3], finds: [5, 6, 2, 3, 2, 8, 3], cost: [4, 4, 9, 5, 4, 6, 2], k: 3 }, out: 1083, why: 'Camps 0, 1 and 4 bring 5 + 6 + 2 = 13 fossils for 4 + 4 + 4 = 12 coins. 13,000 divided by 12 is 1,083 and a bit. With camp 3 in place of 4 it would be 14 for 13, and that is less.' },
    { in: { before: [-1, 0, 1, 2], finds: [4, 0, 3, 9], cost: [5, 2, 8, 3], k: 2 }, out: 571, why: 'The camps lie in a row, so two camps can only be 0 and 1. They bring 4 fossils for 7 coins. The rich camp 3 is out of reach.' },
    { in: { before: [-1, 0, 0, 0], finds: [0, 6, 9, 7], cost: [3, 4, 8, 5], k: 2 }, out: 875, why: 'The base finds nothing, but it has to be there. With camp 1 it makes 6 for 7 coins, with camp 2 it is 9 for 11, and with camp 3 it is 7 for 8. The last one is the best.' },
  ],
  hidden: [
    { name: 'Only the base', in: { before: [-1], finds: [0], cost: [5], k: 1 }, breaks: 'Dividing by the finds, or stopping at a surplus of 0. One camp without a find gives 0.' },
    { name: 'No fossils anywhere', in: { before: [-1, 0, 1, 0], finds: [0, 0, 0, 0], cost: [3, 1, 2, 9], k: 3 }, breaks: 'A search that never leaves 0, or one that takes 0 for a missing result.' },
    { name: 'A poor camp before a rich one', in: { before: [-1, 0, 0, 1, 2], finds: [3, 4, 2, 2, 9], cost: [5, 6, 7, 6, 4], k: 2 }, breaks: 'Taking camp 4 without camp 2, which supplies it.', catches: ['Forgets the camp that supplies another'] },
    { name: 'Two camps would do better', in: { before: [-1, 0, 0, 2, 0], finds: [6, 0, 5, 1, 2], cost: [4, 4, 3, 5, 3], k: 4 }, breaks: 'Stopping as soon as some number of camps reaches the guess. It has to be exactly `k`.', catches: ['Sets up fewer camps if that is better'] },
    { name: 'A cheap camp and two dear ones', in: { before: [-1, 0, 0, 0, 2], finds: [8, 1, 9, 4, 5], cost: [16, 18, 7, 3, 4], k: 3 }, breaks: 'Taking the average of the single results. A dear camp counts more than a cheap one.', catches: ['Takes the average of the single results'] },
    { name: 'The best camp leads nowhere', in: { before: [-1, 0, 0, 2, 3], finds: [2, 5, 1, 1, 9], cost: [2, 3, 2, 2, 3], k: 4 }, breaks: 'Going on with the best camp in reach. Camp 1 looks best, but then camp 4 stays out of reach.', catches: ['Always adds the best camp in reach'] },
    { name: 'The base tips the scales', in: { before: [-1, 0, 0, 1, 2], finds: [2, 5, 7, 8, 3], cost: [4, 3, 5, 5, 1], k: 3 }, breaks: 'Handing up the best quotient of each branch. Camps 2 and 4 alone beat 1 and 3, but not together with the base.', catches: ['Keeps the best result of every branch'] },
    { name: 'Dear camps without a find', in: { before: [-1, 0, 1, 2, 3, 4, 5, 6], finds: [1000, 0, 0, 0, 0, 0, 0, 0], cost: [1, 1000, 1000, 1000, 1000, 1000, 1000, 1000], k: 8 }, breaks: 'Sums of surpluses in 32 bits. Seven times -500,000,000 does not fit.', catches: ['Adds up the surplus in 32 bits'] },
    { name: 'Forty by chance', size: 40, make: (r, n) => ({ ...camps(r, n, (i) => r.int(0, i - 1), 99), k: Math.ceil(n / 4) }), breaks: 'Looking for the most fossils first and dividing only at the end. The dear camps spoil the result.', catches: ['Looks for the most fossils and divides at the end'] },
    { name: 'Three hundred by chance', size: 300, make: (r, n) => ({ ...camps(r, n, (i) => r.int(Math.max(0, i - 9), i - 1)), k: Math.ceil(n / 3) }), breaks: 'Trying all choices, and every rule that looks at one branch alone.', catches: ['every-connected-choice'] },
    { name: 'Largest size, one camp for a coin', size: 1000, make: (r, n) => ({ before: range(0, n).map((i) => i - 1), finds: [1000, ...range(1, n).map(() => r.int(0, 9))], cost: [1, ...range(1, n).map(() => r.int(900, 1000))], k: Math.ceil(n / 2) }), breaks: 'Recursion that goes as deep as the row is long. Here 1,000 camps lie behind each other.', catches: ['Adds up the surplus in 32 bits'] },
    { name: 'Largest size, all from the base', size: 1000, make: (r, n) => ({ ...camps(r, n, () => 0), k: Math.ceil(n / 2) }), breaks: 'Merging the tables of all branches with one loop inside the other, k times k for each camp.', catches: ['every-connected-choice'] },
    { name: 'Five hundred, every camp', size: 500, make: (r, n) => ({ ...camps(r, n, (i) => r.int(Math.max(0, i - 3), i - 1)), k: n }), breaks: 'A table that is one place too short. With `k` equal to all camps the last column is needed.' },
    { name: 'Largest size, by chance', size: 1000, make: (r, n) => ({ ...camps(r, n, (i) => r.int(Math.max(0, i - 30), i - 1)), k: Math.ceil(n / 2) }), breaks: 'Too many guesses. A search with decimals that stops at a tiny difference needs far more rounds than one on whole numbers.', catches: ['every-connected-choice'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), most = r.pick([5, 9, 20])
    return { ...camps(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), most), k: r.int(1, r.chance(0.8) ? Math.ceil(n * 0.7) : n) }
  },
  worst: (n) => ({ before: range(0, n).map((i) => (i ? (i - 1) >> 1 : -1)), finds: range(0, n).map((i) => (i * 37) % 101), cost: range(0, n).map((i) => 1 + ((i * 53) % 97)), k: Math.ceil(n / 2) }),
  approaches: [{ code: { js: `
function bestYield(before, finds, cost, k) {
  const n = before.length;
  const size = Array(n).fill(1), free = Array(n).fill(1), place = Array(n).fill(0);
  const at = [0];
  for (let i = n - 1; i > 0; i--) size[before[i]] += size[i];
  for (let i = 1; i < n; i++) {
    place[i] = free[before[i]];
    free[before[i]] += size[i];
    free[i] = place[i] + 1;
    at[place[i]] = i;
  }
  const table = Array.from({ length: n + 1 }, () => new Float64Array(k + 1));
  table[n].fill(-1e15, 1);
  let found = 0, paid = 1;                                     //@ begin
  while (true) {
    const worth = finds.map((f, i) => paid * f - found * cost[i]);
    for (let i = n - 1; i >= 0; i--) {
      const take = table[i + 1], leave = table[i + size[at[i]]], here = table[i];
      for (let j = 1; j <= k; j++) {
        here[j] = Math.max(take[j - 1] + worth[at[i]], leave[j]);    //@ fill
      }
    }
    let more = 0, price = 0;
    for (let i = 0, left = k; left > 0;) {
      const v = at[i];
      if (table[i][left] === table[i + 1][left - 1] + worth[v]) {
        more += finds[v];                                      //@ walk
        price += cost[v];
        i++;
        left--;
      } else {
        i += size[v];
      }
    }
    if (more * paid <= found * price) return Math.floor((1000 * found) / paid);    //@ end
    [found, paid] = [more, price];                             //@ next
  }
}
` } }],
}
