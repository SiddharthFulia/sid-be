// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const different = (r, n, most) => {
  const all = new Set()
  while (all.size < n) all.add(r.int(1, most))
  return r.shuffle([...all])
}
const inwards = (n) => range(0, n).map((i) => (i % 2 ? n - (i >> 1) : 1 + (i >> 1)))
export default {
  level: 'hard',
  sections: ['binary-trees', 'linked-lists'],
  call: {
    name: 'greetings',
    takes: { birds: { type: 'int[]', label: 'Rings in the order of landing', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 9 } },
    gives: 'int[]',
    valid({ birds }) {
      const seen = new Set()
      for (const x of birds) {
        if (seen.has(x)) return `Ring ${x} is there twice. Each bird has a number of its own.`
        seen.add(x)
      }
    },
  },
  examples: [
    { in: { birds: [52, 17, 88, 46, 71, 29, 48] }, out: [0, 1, 1, 2, 2, 3, 3], why: '46 passes 52 and 17. Then 29 passes 52, 17 and 46, and so does 48, only to the other side at the end.' },
    { in: { birds: [12, 25, 37, 61] }, out: [0, 1, 2, 3], why: 'Each bird has the largest number so far. It passes all others.' },
    { in: { birds: [90, 10, 80, 20, 70] }, out: [0, 1, 2, 3, 4], why: 'Each one fits between the two before it, so again everybody is greeted.' },
  ],
  hidden: [
    { name: 'A single bird', in: { birds: [1000000000] }, breaks: 'Counting the bird itself. Nobody is there yet, so it greets nobody.' },
    { name: 'The nearer number sits higher', in: { birds: [100, 10, 90] }, breaks: 'Landing below the nearer number. 90 is close to 100, but there 10 has the place on the left already.', catches: ['Lands below the nearer number', 'Lands below the higher of the two'] },
    { name: 'The larger one came later', in: { birds: [40, 80, 60] }, breaks: 'Looking only at the next smaller number. 60 lands below 80, not below 40.', catches: ['Lands below the next smaller one'] },
    { name: 'Somebody squeezes in later', in: { birds: [1, 30, 20, 15] }, breaks: 'Taking the neighbours from the complete row. When 30 lands, 20 is not there yet, so it sits below 1.', catches: ['Looks at birds that land later'] },
    { name: 'Crooked from the beginning', in: { birds: [5, 6, 9, 8, 7] }, breaks: 'Counting with a tree whose levels are full. Here every bird has a level of its own.', catches: ['Thinks that all levels fill up'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Filling the levels in thought. By chance the tree becomes about 40 levels deep, not 18.', catches: ['Thinks that all levels fill up', 'Lands below the nearer number'] },
    { name: 'Largest size, always the largest so far', size: 200000, make: 'worst', want: ({ birds }) => birds.map((_, i) => i), breaks: 'Hopping from bird to bird. The last one alone passes 199,999 others.', catches: ['hop-from-the-top'] },
    { name: 'Largest size, between the last two', size: 200000, make: (r, n) => ({ birds: inwards(n) }), want: ({ birds }) => birds.map((_, i) => i), breaks: 'Hopping from bird to bird, or looking to one side only. The next smaller and the next larger one are the deeper one by turns.', catches: ['hop-from-the-top', 'Lands below the next smaller one'] },
    { name: 'Largest size, two long branches', size: 200000, make: (r, n) => ({ birds: [n >> 1, ...range(0, n - 1).map((i) => (i % 2 ? (n >> 1) + 1 + (i >> 1) : (n >> 1) - 1 - (i >> 1)))].filter((x) => x > 0) }), want: ({ birds }) => birds.map((x) => Math.abs(x - birds[0])), breaks: 'Hopping from bird to bird. Two branches of 100,000 grow at the same time.', catches: ['hop-from-the-top'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ birds: different(r, n, n > 30 ? 1000000000 : 6 * n) }),
  worst: (n) => ({ birds: range(1, n + 1) }),
  approaches: [{ code: { js: `
function greetings(birds) {
  const n = birds.length, order = birds.map((x, i) => i);
  order.sort((a, b) => birds[a] - birds[b]);       //@ sort
  const left = Array(n + 1).fill(n), right = Array(n + 1).fill(n);
  const out = Array(n + 1).fill(-1);
  for (let k = 1; k < n; k++) {
    right[order[k - 1]] = order[k];
    left[order[k]] = order[k - 1];
  }
  for (let i = n - 1; i >= 0; i--) {
    right[left[i]] = right[i];                     //@ away
    left[right[i]] = left[i];                      //@ away
  }
  for (let i = 0; i < n; i++) {
    out[i] = Math.max(out[left[i]], out[right[i]]) + 1;   //@ deeper
  }
  return out.slice(0, n);                          //@ done
}
` } }],
}
