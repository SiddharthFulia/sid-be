// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const kidsOf = (cells) => {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (let side = 0; side < 2; side++, at++) if (at < cells.length && cells[at] !== null) kids[i][side] = at })
  return kids
}
const treeFrom = (sorted, top) => {
  const out = [], waiting = [[0, sorted.length - 1]]
  for (const [lo, hi] of waiting) {
    if (lo > hi) { out.push(null); continue }
    const middle = top(lo, hi)
    out.push(sorted[middle])
    waiting.push([lo, middle - 1], [middle + 1, hi])
  }
  while (out.at(-1) === null) out.pop()
  return out
}
const misplaced = (cells) => {
  const kids = kidsOf(cells), waiting = cells.length ? [[0, -Infinity, Infinity]] : []
  for (const [i, low, high] of waiting) {
    if (cells[i] <= low || cells[i] >= high) return cells[i]
    const [l, r] = kids[i]
    if (l !== null) waiting.push([l, low, cells[i]])
    if (r !== null) waiting.push([r, cells[i], high])
  }
  return undefined
}
export default {
  level: 'medium',
  call: {
    name: 'nextDeparture',
    takes: {
      root: { type: 'tree', label: 'Departures as a search tree', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 11 },
      now: { type: 'int', label: 'Minute now', min: 0, max: 1000000000 },
    },
    gives: 'int',
    valid({ root }) {
      const odd = misplaced(root)
      return odd === undefined ? undefined : `Search tree: ${odd} is on the wrong side. Earlier departures belong on the left, later ones on the right.`
    },
  },
  examples: [
    { in: { root: [48, 20, 75, 8, 33, 60, 90, null, null, 27, 41], now: 27 }, out: 33, why: 'The bus at 27 is gone. The departures after that are 33, 41, 48 and so on, and 33 comes first.' },
    { in: { root: [48, 20, 75, 8, 33, 60, 90, null, null, 27, 41], now: 50 }, out: 60, why: 'No bus leaves at 50. The first one after it is at 60.' },
    { in: { root: [48, 20, 75, 8, 33, 60, 90, null, null, 27, 41], now: 41 }, out: 48, why: 'The next departure is the root, far above the 41.' },
    { in: { root: [48, 20, 75], now: 75 }, out: -1, why: 'The last bus of the day leaves at 75, so nothing follows.' },
  ],
  cases: [
    { name: 'No departures', in: { root: [], now: 5 } },
    { name: 'One departure, still to come', in: { root: [5], now: 4 } },
    { name: 'One departure, just gone', in: { root: [5], now: 5 } },
    { name: 'Before the first one', in: { root: [40, 20, 60, 10, 30, 50, 70], now: 1 } },
    { name: 'After the last one', in: { root: [40, 20, 60, 10, 30, 50, 70], now: 99 } },
    { name: 'The next one is further down', in: { root: [40, 20, 60, 10, 30, 50, 70], now: 40 } },
    { name: 'The next one is further up', in: { root: [40, 20, 60, 10, 30, 50, 70], now: 30 } },
    { name: 'A long zigzag', in: { root: [10, null, 90, 20, null, null, 80, 30, null, null, 70], now: 70 } },
    { name: 'Smallest and largest time', in: { root: [6, 0, 1000000000], now: 6 } },
    { name: 'It is time 0', in: { root: [5, 0, 9], now: 0 } },
    { name: 'After the last departure', in: { root: [5, 0, 9], now: 1000000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 11)) {
    let x = 0
    const sorted = r.list(n, () => { x += r.int(1, 8); return x })
    return { root: treeFrom(sorted, r.int), now: n && r.chance(0.6) ? r.pick(sorted) : r.int(0, x + 2) }
  },
  worst(n) {
    const long = Math.min(483, n >> 3)
    return { root: treeFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (hi > n - 1 - long ? hi : (lo + hi) >> 1)), now: 3 * (n - long - 2) }
  },
  approaches: [{ code: { js: `
function nextDeparture(root, now) {
  let best = -1;                   //@ begin
  let node = root;
  while (node) {
    if (node.value > now) {        //@ early
      best = node.value;           //@ candidate
      node = node.left;            //@ left
    } else {
      node = node.right;           //@ right
    }
  }
  return best;                     //@ end
}
` } }],
}
