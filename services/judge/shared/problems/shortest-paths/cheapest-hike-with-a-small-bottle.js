// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 2, 2], [1, 0, 1], [1, 2, 2], [2, 4, 4], [1, 3, 3], [4, 3, 2]]
const row = (n, m, price, length) => ({ prices: range(0, n).map(price), paths: range(0, m).map((i) => { const a = n - 2 - Math.floor((i * (n - 1)) / m); return [a, a + 1, length(i)] }) })
function anyMap(r, n, m, longest) {
  const paths = range(1, n).map((v) => [r.int(0, v - 1), v, r.int(1, longest)])
  while (paths.length < m) { const a = r.int(0, n - 1); paths.push([a, (a + r.int(1, n - 1)) % n, r.int(1, longest)]) }
  return r.shuffle(paths)
}
export default {
  level: 'hard',
  sections: ['dp-advanced', 'graph-search'],
  call: {
    name: 'cheapestHike',
    takes: {
      prices: { type: 'int[]', label: 'Prices', min: 1, max: 10000, least: 1, upTo: 1000, most: 6 },
      paths: { type: 'int[][]', label: 'Paths (two huts, kilometres)', min: 0, max: 999, least: 0, upTo: 30000, most: 8 },
      bottle: { type: 'int', label: 'Bottle', min: 1, max: 100, most: 6 },
      start: { type: 'int', label: 'Start', min: 0, max: 999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 999 },
    },
    gives: 'int',
    valid({ prices, paths, start, goal }) {
      const n = prices.length
      for (const path of paths) {
        if (path.length !== 3) return 'Each path needs two huts and its kilometres, such as [0, 2, 3].'
        if (path[0] >= n || path[1] >= n) return `There is no hut ${Math.max(path[0], path[1])}. With ${n} prices the last one is ${n - 1}.`
        if (path[0] === path[1]) return `A path leads from hut ${path[0]} to itself.`
        if (path[2] < 1 || path[2] > 200) return 'A path is 1 to 200 kilometres long.'
      }
      if (start >= n || goal >= n) return `Start and goal are huts, from 0 to ${n - 1}.`
    },
  },
  examples: [
    { in: { prices: [6, 1, 3, 8, 2], paths: FIRST, bottle: 4, start: 0, goal: 4 }, out: 16, why: 'Buy 1 sip in hut 0 for 6 and walk to hut 1. Fill the bottle there for 4 and walk to hut 2, where 2 sips are left. Buy 2 more for 6 and walk to hut 4. Together that is 6 + 4 + 6.' },
    { in: { prices: [9, 2, 5], paths: [[0, 1, 1], [2, 0, 5]], bottle: 6, start: 0, goal: 2 }, out: 21, why: 'Hut 1 is a dead end, but water is cheap there. Buy 1 sip for 9, then 6 in hut 1 for 12. One is drunk on the way back to 0, and 5 are left for the path to 2. Buying 5 sips at once in hut 0 would cost 45.' },
    { in: { prices: [3, 3, 3], paths: [[0, 1, 2], [1, 2, 5]], bottle: 4, start: 0, goal: 2 }, out: -1, why: 'The path from 1 to 2 needs 5 sips, and the bottle holds only 4.' },
  ],
  hidden: [
    { name: 'There already', in: { prices: [4], paths: [], bottle: 3, start: 0, goal: 0 }, breaks: 'Buying before asking whether the goal is reached. The hike is over before it begins and costs nothing.' },
    { name: 'The bottle is empty at first', in: { prices: [8, 1], paths: [[1, 0, 3]], bottle: 5, start: 0, goal: 1 }, breaks: 'Beginning with a full bottle. The 3 sips have to be bought in hut 0, for 24.', catches: ['Begins with a full bottle', 'Walks the paths in one direction only'] },
    { name: 'Fill it up where it is cheap', in: { prices: [1, 9, 1], paths: [[0, 1, 2], [1, 2, 3]], bottle: 5, start: 0, goal: 2 }, breaks: 'Keeping only the cheapest arrival in hut 1. It costs 2, but the bottle is empty. Arriving with 3 sips left costs 5 and is far better.', catches: ['Keeps one price for each hut'] },
    { name: 'Do not fill it up where it is dear', in: { prices: [9, 1, 1], paths: [[0, 1, 2], [1, 2, 3]], bottle: 5, start: 0, goal: 2 }, breaks: 'Always filling the bottle. In hut 0 only the 2 sips to hut 1 are worth their price.', catches: ['Always fills the bottle'] },
    { name: 'A detour for cheap water', in: { prices: [30, 1, 30, 5], paths: [[0, 1, 1], [0, 2, 2], [2, 3, 3]], bottle: 6, start: 0, goal: 3 }, breaks: 'Never going back to a hut. It pays to fetch water in hut 1 and to walk back through hut 0.', catches: ['Never comes back to the first hut'] },
    { name: 'Out and back before the long path', in: { prices: [20, 1, 9], paths: [[0, 1, 2], [0, 2, 3]], bottle: 5, start: 0, goal: 2 }, breaks: 'Never going back to the first hut. Two sips for 40 lead to hut 1, where five cost 5, and the way to the goal leads back through hut 0. Straight on costs 60.', catches: ['Never comes back to the first hut'] },
    { name: 'Too small for the cheap hut', in: { prices: [2, 7, 1], paths: [[0, 1, 3], [1, 2, 3]], bottle: 4, start: 0, goal: 2 }, breaks: 'Forgetting how little the bottle holds. Six sips from hut 0 would do, but only four fit in.', catches: ['Forgets the size of the bottle'] },
    { name: 'A path that nobody can walk', in: { prices: [1, 1, 1], paths: [[0, 2, 6], [0, 1, 5], [1, 2, 5]], bottle: 5, start: 0, goal: 2 }, breaks: 'Taking the straight path. It needs one sip more than the bottle holds, so the hike leads over hut 1.', catches: ['Forgets the size of the bottle'] },
    { name: 'No paths at all', in: { prices: [5, 5], paths: [], bottle: 1, start: 0, goal: 1 }, breaks: 'Returning something else than -1 when the goal is out of reach.' },
    { name: 'Largest size, by chance', size: 30000, make: 'random', breaks: 'Keeping one price for each hut. With 1,000 huts and 30,000 paths a little more water in the bottle is often worth its price.', catches: ['Keeps one price for each hut'], near: ['rounds: js, python'] },
    { name: 'Largest size, the goal is cut off', size: 30000, make: (r, m) => { const n = Math.min(1000, Math.max(3, Math.floor(m / 10))); return { prices: r.list(n, () => r.int(1, 10000)), paths: anyMap(r, n - 1, m, 200), bottle: 100, start: 0, goal: n - 1 } }, want: () => -1, breaks: 'Giving back a large number for ∞. All huts but one are reached with every amount of water, and the goal is not.', catches: ['Gives back what is reached last'], near: ['rounds: python'] },
    { name: 'Largest size, all in a row', size: 30000, make: (r, m) => { const n = Math.min(1000, Math.max(2, Math.floor(m / 10))); return { ...row(n, m, (i) => 1 + ((i * 7) % 50), (i) => 1 + (i % 3)), bottle: 100, start: 0, goal: n - 1 } }, breaks: 'Going over all cases in rounds. The paths are listed from the far end, so a round gets only one hut further.', catches: ['rounds'] },
    { name: 'Largest cost', size: 1000, make: (r, n) => { const { prices, paths } = row(n, n - 1, () => 10000, () => 100); return { prices, paths: paths.reverse(), bottle: 100, start: 0, goal: n - 1 } }, want: ({ prices }) => (prices.length - 1) * 1000000, breaks: 'Taking too small a number for ∞. Each path needs a full bottle for 1,000,000, and the whole hike costs 999,000,000.', near: ['rounds: python'] },
  ],
  random(r, n) {
    if (n) { const huts = Math.min(1000, Math.max(2, Math.floor(n / 10))); return { prices: r.list(huts, () => r.int(1, 1000)), paths: anyMap(r, huts, n, 200), bottle: 100, start: 0, goal: huts - 1 } }
    const few = r.int(3, 5), pairs = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(few - 1, 7)), start = r.int(0, few - 1)
    return { prices: r.list(few, () => r.int(1, 9)), paths: pairs.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 4)] : [b, a, r.int(1, 4)])), bottle: r.int(2, 5), start, goal: (start + r.int(1, few - 1)) % few }
  },
  worst: (n) => ({ ...row(n, n, (i) => 1 + (i % 9), () => 1), bottle: 10, start: 0, goal: n - 1 }),
  approaches: [{ code: { js: `
// JavaScript has no heap of its own, so here is a small one, ordered by what is paid
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}

function takeCheapest(heap) {
  const top = heap[0], last = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let kid; (kid = 2 * i + 1) < size; i = kid) {
    if (kid + 1 < size && heap[kid + 1][0] < heap[kid][0]) kid++;
    if (heap[kid][0] >= last[0]) break;
    heap[i] = heap[kid];
  }
  heap[i] = last;
  return top;
}

function cheapestHike(prices, paths, bottle, start, goal) {
  const near = prices.map(() => []);
  for (const [a, b, length] of paths) {
    near[a].push([b, length]);
    near[b].push([a, length]);
  }

  const best = prices.map(() => Array(bottle + 1).fill(Infinity));     //@ begin
  const heap = [[0, start, 0]];                      //@ begin
  best[start][0] = 0;                                //@ begin
  while (heap.length) {
    const [paid, hut, water] = takeCheapest(heap);   //@ take
    if (paid > best[hut][water]) continue;
    if (hut === goal) return paid;                   //@ end
    const more = paid + prices[hut];
    if (water < bottle && more < best[hut][water + 1]) {
      best[hut][water + 1] = more;                   //@ buy
      add(heap, [more, hut, water + 1]);             //@ buy
    }
    for (const [other, length] of near[hut]) {
      if (length <= water && paid < best[other][water - length]) {
        best[other][water - length] = paid;          //@ walk
        add(heap, [paid, other, water - length]);    //@ walk
      }
    }
  }
  return -1;                                         //@ none
}
` } }],
}
