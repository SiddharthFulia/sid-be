// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
function listed(values, kids) {
  const out = [], waiting = [0]
  for (const i of waiting) { out.push(i === null ? null : values[i]); if (i !== null) waiting.push(...kids[i]) }
  while (out.at(-1) === null) out.pop()
  return out
}
function named(cells, names) { let k = 0; return cells.map((v) => (v === null ? null : names[k++])) }
const redrawn = (r, cells, share = 0.5) => listed(cells, kidsOf(cells).map((k) => (r.chance(share) ? [k[1], k[0]] : k)))
function moved(r, cells) {
  const kids = kidsOf(cells), last = cells.length - 1, free = range(0, last).filter((i) => cells[i] !== null && kids[i].includes(null) && !kids[i].includes(last))
  if (!free.length) return cells
  const goal = r.pick(free), up = kids.findIndex((k) => k.includes(last))
  kids[up] = kids[up].map((x) => (x === last ? null : x))
  kids[goal][kids[goal].indexOf(null)] = last
  return listed(cells, kids)
}
const line = (n, side, value = (i) => i) => { const out = [value(0)]; for (let i = 1; i < n; i++) out.push(...(side(i) ? [null, value(i)] : i < n - 1 ? [value(i), null] : [value(i)])); return out }
export default {
  level: 'medium',
  sections: ['hashing', 'tree-techniques'],
  call: {
    name: 'sameRiver',
    takes: {
      first: { type: 'tree', label: 'First map, level by level', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 9 },
      second: { type: 'tree', label: 'Second map, level by level', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 9 },
    },
    gives: 'bool',
    valid({ first, second }) {
      for (const map of [first, second]) { const posts = map.filter((v) => v !== null); if (new Set(posts).size < posts.length) return 'Within one map every signpost needs a number of its own.' }
      return undefined
    },
  },
  examples: [
    { in: { first: [7, 3, 9, null, 5, 12, 8], second: [7, 9, 3, 12, 8, 5] }, out: true, why: 'Swap the sides at 7, and at 3, where the single stream to 5 moves to the left. At 9 nothing is swapped.' },
    { in: { first: [4, 6, 2, 1, null, null, 3], second: [4, 2, 6, 1, null, 3] }, out: false, why: 'On the first map the stream to 1 begins at 6, on the second one at 2. No swap moves a stream to another signpost.' },
    { in: { first: [20, 0], second: [20, null, 0] }, out: true, why: 'A single stream has changed its side. The number 0 is a signpost like any other.' },
  ],
  hidden: [
    { name: 'One signpost each', in: { first: [3], second: [4] }, breaks: 'Comparing only the shape. Both maps have one signpost and nothing behind it, but the numbers differ.' },
    { name: 'Swapped in the middle only', in: { first: [1, 2, 6, 4, 5], second: [1, 2, 6, 5, 4] }, breaks: 'Comparing the map as it is and its full mirror image. Here only the fork at 2 is swapped.', catches: ['Swaps everywhere or nowhere'] },
    { name: 'One stream that winds', in: { first: [6, 2, null, 9, null, 4], second: [6, null, 2, 9, null, null, 4] }, breaks: 'Swapping only where two streams go on. From 6 and from 9 a single one leads on, and it has changed its side.', catches: ['Swaps only where two streams go on'] },
    { name: 'The second map has more', in: { first: [5, 8], second: [5, 8, 1] }, breaks: 'Looking up everything from the first map in the second one and stopping there. Nobody has asked about 1.', catches: ['Checks only the signposts of the first map'] },
    { name: 'One more spring far up', in: { first: [4, 1, 6, null, 2], second: [4, 6, 1, null, null, 2, null, null, 7] }, breaks: 'Being content when every signpost of the first map is found. The second one goes on behind 2, to signpost 7.', catches: ['Checks only the signposts of the first map'] },
    { name: 'A stream begins elsewhere', in: { first: [10, 3, 7, 1, 2, 4], second: [10, 3, 7, 1, 4, 2] }, breaks: 'Comparing the numbers level by level. 2 and 4 have changed places, and each level still holds the same numbers.', catches: ['Compares the numbers of each level'] },
    { name: 'The same numbers in another order', in: { first: [1, 2, null, 3], second: [1, 3, null, 2] }, breaks: 'Comparing the numbers alone. 2 comes before 3 on one map and behind it on the other.', catches: ['Compares only which numbers there are'] },
    { name: 'Signpost 0', in: { first: [8, 3, 5, null, 0], second: [8, 3, 5, 0] }, breaks: 'Taking the number 0 for a missing stream. Then nothing seems to begin on the left of 3, on either map.', catches: ['Takes 0 for no stream'] },
    { name: 'A single stream to signpost 0', in: { first: [3, 5, 9, 0], second: [3, 9, 5, null, null, null, 0] }, breaks: 'Asking whether the number is there instead of the stream. 0 stands on the left of 5 on one map and on the right on the other.', catches: ['Takes 0 for no stream', 'Swaps only where two streams go on'] },
    { name: 'Largest numbers', in: { first: [1000000000, 999999999, 0], second: [1000000000, 0, 999999999] }, breaks: 'Using the numbers as places in an array, which would need a billion places.' },
    { name: 'Largest size, by chance', size: 100000, make(r, n) { const first = named(r.tree(n, 1, 1), r.shuffle(range(0, n))); return { first, second: redrawn(r, first) } }, want: () => true, breaks: 'Trying both ways at every fork without looking at the numbers first. Half of all forks are swapped here.', catches: ['Swaps everywhere or nowhere', 'Swaps only where two streams go on'] },
    { name: 'Largest size, one stream moved', size: 100000, make(r, n) { const first = named(r.tree(n, 1, 1), r.shuffle(range(0, n))); return { first, second: redrawn(r, moved(r, first)) } }, breaks: 'Comparing a few numbers, or only some levels. A single signpost of 100,000 hangs behind another one.', catches: ['Compares only which numbers there are'] },
    { name: 'Largest size, no fork at all', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)), sides = r.list(n, () => r.chance(0.5)); return { first: line(n, () => false, (i) => names[i]), second: line(n, (i) => sides[i], (i) => names[i]) } }, want: () => true, breaks: 'A recursion. The river is a single stream with 100,000 signposts, and so the calls would be just as deep.', catches: ['Swaps only where two streams go on'] },
  ],
  random(r, n) {
    const first = named(r.tree(n ?? r.int(1, 7), 1, 1), r.shuffle(range(0, n ? n * 2 : 9))), kind = n ? 0 : r.int(0, 7)
    let second = redrawn(r, first, r.pick([0.3, 0.5, 0.5, 1]))
    if (kind === 1 || kind === 2) second = moved(r, second)
    if (kind === 3 && second.length > 1) { const [a, b] = r.shuffle(range(0, second.length).filter((i) => second[i] !== null)), v = second[a]; second = [...second]; second[a] = second[b]; second[b] = v }
    if (kind === 4 || kind === 5) { const free = kidsOf(second), i = r.pick(range(0, second.length).filter((x) => second[x] !== null && free[x].includes(null))); free[i][free[i].indexOf(null)] = second.length; second = listed([...second, 15], free.concat([[null, null]])) }
    return { first, second }
  },
  worst: (n) => ({ first: line(n, () => false), second: line(n, () => true) }),
  approaches: [{ code: { js: `
function sameRiver(first, second) {
  const leftOf = (post) => (post.left ? post.left.value : -1);
  const pile = [[first, second]];                              //@ begin
  while (pile.length > 0) {
    const [a, b] = pile.pop();                                 //@ take
    if (!a && !b) continue;
    if (!a || !b || a.value !== b.value) {
      return false;                                            //@ differ
    }
    if (leftOf(a) === leftOf(b)) {                             //@ sides
      pile.push([a.left, b.left], [a.right, b.right]);         //@ straight
    } else {
      pile.push([a.left, b.right], [a.right, b.left]);         //@ crossed
    }
  }
  return true;                                                 //@ end
}
` } }],
}
