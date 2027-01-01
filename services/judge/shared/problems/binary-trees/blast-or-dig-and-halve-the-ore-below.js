// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function mine(cells) {
  const kids = cells.map(() => [null, null]), level = [0], all = []
  let at = 1
  cells.forEach((v, i) => { if (v === null) return; all.push(i); for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) { kids[i][side] = at; level[at] = level[i] + 1 } at++ } })
  return { kids, level, all, deepest: Math.max(...all.slice(-60).map((i) => level[i])) }
}
function shafts(n, pick, ore) {
  const cells = [ore(0)]
  let made = 1
  for (let k = 0; made < n; k++) {
    let pair = pick(k)
    if (made === k + 1 && !pair[0] && !pair[1]) pair = [true, false]
    for (const side of pair) { const there = side && made < n; cells.push(there ? ore(made) : null); made += there ? 1 : 0 }
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
function known({ root: cells, k }) {
  const { kids, all } = mine(cells), seen = all.map(() => null), place = [], memory = new Map()
  all.forEach((i, n) => { place[i] = n })
  for (let n = seen.length - 1; n >= 0; n--) {
    const i = all[n], [a, b] = kids[i], ask = (x, h) => (x === null || h > 14 ? 0 : memory.get(place[x] * 16 + h))
    for (let h = 0; h < 15; h++) memory.set(n * 16 + h, Math.max(Math.floor(cells[i] / 2 ** h) - k + ask(a, h) + ask(b, h), Math.floor(cells[i] / 2 ** (h + 1)) + ask(a, h + 1) + ask(b, h + 1)))
  }
  return memory.get(0)
}
export default {
  level: 'hard',
  sections: ['dp-advanced', 'bits'],
  call: {
    name: 'mostOre',
    takes: {
      root: { type: 'tree', label: 'Carts of ore, level by level', min: 0, max: 10000, least: 1, upTo: 50000, most: 9 },
      k: { type: 'int', label: 'Price of one blast', min: 0, max: 10000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { root: [3, 2, 17, 8, 7, 14], k: 6 }, out: 20, why: 'Blast at the entrance, 3 − 6 = −3, so that the right side stays whole: 17 − 6 = 11 and 14 − 6 = 8. Dig by hand in the chamber with 2 for 1, then in those below it for 2 and 1. Together that is 20.' },
    { in: { root: [13], k: 5 }, out: 8, why: 'A blast gives 13 − 5 = 8, digging only 6.' },
    { in: { root: [5, null, 9], k: 6 }, out: 4, why: 'Dig twice: first 2 of the 5, then the 9 has become 4, and half of it is 2. Blasting at the entrance and digging below gives only −1 + 4 = 3.' },
  ],
  hidden: [
    { name: 'One empty chamber', in: { root: [0], k: 3 }, breaks: 'Blasting a chamber without ore. Digging by hand gives 0, and that is better than −3.' },
    { name: 'Worth a loss', in: { root: [1, 20, 20], k: 4 }, breaks: 'Deciding for each chamber alone. At the entrance digging gives 0 and a blast −3, but digging costs 20 carts further down.', catches: ['Decides for each chamber alone'] },
    { name: 'Powder dearer than any find', in: { root: [2, 12, 1, 12], k: 13 }, breaks: 'Counting a loss as 0. Nobody would blast here, so all is dug by hand, and only 1 + 3 + 0 + 1 carts come out.', catches: ['Counts a loss as zero'] },
    { name: 'Far below the digging', in: { root: [6, 1, null, 1, null, 40], k: 5 }, breaks: 'Halving only the chambers right below. Digging at the entrance also halves the 40, three chambers further down.', catches: ['Halves only the chambers right below'] },
    { name: 'Rounded down each time', in: { root: [7, 7, 7, 7, 7], k: 10 }, breaks: 'Going on with half carts. 7 becomes 3 and then 1, not 3.5 and 1.75.', catches: ['Goes on with half carts'] },
    { name: 'Powder for nothing', in: { root: [9, 0, 4, null, 5, 8], k: 0 }, breaks: 'Digging by hand out of habit. When the powder is free, a blast is never worse, and all 26 carts are yours.' },
    { name: 'Halved thirteen times', size: 14, make: (r, n) => ({ root: shafts(n, (i) => [i % 2 === 0, i % 2 === 1], () => 10000), k: 10000 }), want: () => 9995, breaks: 'A table that ends too early. Halved ten times, 9 of 10,000 carts are still there, and after thirteen times still 1.', catches: ['Believes that ten halvings leave nothing'] },
    { name: 'Largest size, broad', size: 50000, make: (r, n) => ({ root: shafts(n, () => [true, true], () => r.int(0, 10000)), k: r.int(1500, 2500) }), want: known, breaks: 'Trying both ways in every chamber and asking again for what lies below. Fifteen levels below the entrance each chamber is asked over 30,000 times.', catches: ['try-both-ways', 'Halves only the chambers right below'] },
    { name: 'Largest size, one line', size: 50000, make: (r, n) => ({ root: shafts(n, () => (r.chance(0.5) ? [true, false] : [false, true]), () => r.int(0, 10000)), k: 10000 }), want: known, breaks: 'A table with a place for each number of halvings up to 50,000, and a recursion just as deep.', catches: ['try-both-ways'] },
    { name: 'Largest size, free powder', size: 50000, make: (r, n) => ({ root: shafts(n, () => r.pick([[true, true], [true, false], [false, true], [false, false]]), () => r.int(0, 10000)), k: 0 }), want: ({ root }) => root.reduce((s, x) => s + (x ?? 0), 0), breaks: 'Losing ore somewhere in the sum. Here the answer is all ore of the mine.', catches: ['try-both-ways'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', want: known, breaks: 'Small mistakes with halves and losses. In a large mine they add up.', catches: ['try-both-ways', 'Goes on with half carts', 'Counts a loss as zero', 'Believes that ten halvings leave nothing'] },
  ],
  random(r, n = r.int(1, 9)) {
    if (n <= 9) { const most = r.pick([9, 20, 60]); return { root: r.tree(n).map((v) => (v === null ? null : r.int(0, most))), k: r.int(0, Math.ceil(most / 2)) } }
    return { root: shafts(n, () => r.pick([[true, true], [true, true], [true, false], [false, true], [false, false]]), () => (r.chance(0.3) ? r.int(8000, 10000) : r.int(0, 900))), k: r.int(3000, 4000) }
  },
  worst: (n) => ({ root: range(0, n).map((i) => (i * 7919) % 10001), k: 2000 }),
  approaches: [{ code: { js: `
function mostOre(root, k) {
  const chambers = [root], left = [], right = [];
  for (const chamber of chambers) {
    for (const [side, below] of [[left, chamber.left], [right, chamber.right]]) {
      side.push(below ? chambers.length : -1);
      if (below) chambers.push(below);
    }
  }
  const nothing = new Array(15).fill(0), best = [];
  for (let i = chambers.length - 1; i >= 0; i--) {
    const ore = chambers[i].value;
    const a = best[left[i]] ?? nothing, b = best[right[i]] ?? nothing;
    best[i] = new Array(15).fill(0);
    for (let h = 0; h < 14; h++) {
      const blast = (ore >> h) - k + a[h] + b[h];          //@ blast
      const dig = (ore >> (h + 1)) + a[h + 1] + b[h + 1];  //@ dig
      best[i][h] = Math.max(blast, dig);                   //@ better
    }
  }
  return best[0][0];                                       //@ end
}
` } }],
}
