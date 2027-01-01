// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function herd(motherOf) {
  const calves = motherOf.map(() => []), first = motherOf.indexOf(-1)
  motherOf.forEach((m, i) => calves[m]?.push(i))
  const all = first < 0 ? [] : [first]
  for (let i = 0; i < all.length; i++) all.push(...calves[all[i]])
  return { calves, first, all, tree: (tone = {}, notes = {}) => ({ cells: range(0, motherOf.length), kids: calves, root: first, tone, notes: { ...notes } }) }
}
export default {
  level: 'easy',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'countGenerations',
    takes: { motherOf: { type: 'int[]', label: 'Mother of each elephant', min: -1, max: 49999, least: 1, upTo: 50000, most: 10 } },
    gives: 'int',
    valid({ motherOf }) {
      const n = motherOf.length
      if (motherOf.filter((m) => m === -1).length !== 1) return 'Exactly one elephant is the founder. Write -1 there, and only there.'
      if (motherOf.some((m) => m >= n)) return `The elephants have the numbers 0 to ${n - 1}, so there is no mother ${Math.max(...motherOf)}.`
      return herd(motherOf).all.length < n ? 'Some elephants are their own grandmothers here. Everybody has to come from the founder.' : undefined
    },
  },
  examples: [
    { in: { motherOf: [4, -1, 1, 4, 1, 3, 5, 3, 2] }, out: 5, why: 'The longest line is 1, 4, 3, 5, 6: from the founder to elephant 6 there are five generations.' },
    { in: { motherOf: [2, 2, -1, 2, 2] }, out: 2, why: 'Elephant 2 is the mother of all others, so there is only the founder and her calves.' },
    { in: { motherOf: [-1] }, out: 1, why: 'A founder alone is one generation.' },
  ],
  cases: [
    { name: 'Mother and calf', in: { motherOf: [1, -1] } },
    { name: 'One long line, founder first', in: { motherOf: [-1, 0, 1, 2, 3, 4] } },
    { name: 'One long line, founder last', in: { motherOf: [1, 2, 3, 4, 5, -1] } },
    { name: 'Two lines of different length', in: { motherOf: [-1, 0, 1, 2, 0, 4] } },
    { name: 'The longest line ends in the middle', in: { motherOf: [3, 3, 4, -1, 5, 0, 1] } },
    { name: 'Everybody has two calves', in: { motherOf: [-1, 0, 0, 1, 1, 2, 2, 3, 3] } },
    { name: 'Many calves, one of them a mother', in: { motherOf: [5, 5, 5, 2, 5, -1, 5, 5] } },
    { name: 'Meets the known way far up', in: { motherOf: [2, 6, 4, 1, 3, 0, -1] } },
    { name: '2,000 generations', in: { motherOf: range(1, 2001).map((m) => (m < 2000 ? m : -1)) } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 10)) {
    const near = n > 10 || r.chance(0.6), names = r.shuffle(range(0, n)), motherOf = Array(n).fill(-1)
    for (let i = 1; i < n; i++) motherOf[names[i]] = names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)]
    return { motherOf }
  },
  worst: (n) => ({ motherOf: range(1, n + 1).map((m) => (m < n ? m : -1)) }),
  approaches: [{ code: { js: `
function countGenerations(motherOf) {
  const level = motherOf.map(() => 0);
  let best = 0;
  for (let i = 0; i < motherOf.length; i++) {
    const way = [];
    let who = i;
    while (who !== -1 && level[who] === 0) {
      way.push(who);                             //@ climb
      who = motherOf[who];
    }
    let number = who === -1 ? 0 : level[who];    //@ known
    while (way.length) {
      number++;
      level[way.pop()] = number;                 //@ fill
    }
    best = Math.max(best, number);               //@ best
  }
  return best;                                   //@ end
}
` } }],
}
