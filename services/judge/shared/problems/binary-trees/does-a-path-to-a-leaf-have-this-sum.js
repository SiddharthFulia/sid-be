// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
const line = (n, v) => [v, ...Array.from({ length: 2 * n - 3 }, (_, i) => (i % 2 ? null : v))]
function deep(n) {
  const long = n < 4 ? n : Math.min(480, n >> 1), value = (i) => 1 + ((i * 7) % 90), cells = [value(0)]
  for (let i = 1; i < long; i++) cells.push(value(i), null)
  if (n === long && n > 1) cells.pop()
  for (let i = long; i < n; i++) cells.push(value(i))
  return cells
}
function wayTo(kids, i) {
  const way = [i]
  while (way[0] !== 0) way.unshift(kids.findIndex((k) => k.includes(way[0])))
  return way
}
const add = (numbers) => numbers.reduce((a, b) => a + b, 0)
export default {
  level: 'easy',
  call: {
    name: 'hasPathWithSum',
    takes: {
      root: { type: 'tree', label: 'Chambers, level by level', min: -1000, max: 1000, least: 0, upTo: 20000, most: 11 },
      target: { type: 'int', label: 'Coins at the end', min: -500000, max: 500000 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { root: [6, 4, 9, 3, 8, null, -5, null, null, 1], target: 10 }, out: true, why: '6 + 9 - 5 = 10, and the chamber with -5 has a ladder. On the way there you had 15 for a while.' },
    { in: { root: [6, 4, 9, 3, 8, null, -5, null, null, 1], target: 15 }, out: false, why: '6 + 9 = 15, but the 9 is no exit: a passage goes on to -5. The three ways out bring 13, 19 and 10.' },
    { in: { root: [7, 3], target: 7 }, out: false, why: 'In the hall you have 7 coins. It has a passage on the left, so there is no ladder. The only way out brings 10.' },
  ],
  hidden: [
    { name: 'No chamber', in: { root: [], target: 0 }, breaks: 'Code that takes a missing passage for an exit.', catches: ['Takes a missing passage for an exit'] },
    { name: 'Only the hall, right', in: { root: [4], target: 4 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Only the hall, wrong', in: { root: [4], target: 5 }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Right too early', in: { root: [2, 3, 4, 1, 5, 6, 7], target: 5 }, breaks: 'Code that is content with any chamber, not only a leaf.', catches: ['Is content with any chamber, not only a leaf'] },
    { name: 'A chamber with one passage', in: { root: [5, null, 8, 2], target: 13 }, breaks: 'Code that is content with any chamber, not only a leaf.', catches: ['Is content with any chamber, not only a leaf', 'Takes a missing passage for an exit'] },
    { name: 'All values negative', in: { root: [-2, -3, -4, null, -5], target: -10 }, breaks: 'Code that turns round as soon as there are more coins than wanted.', catches: ['Turns round as soon as there are more coins than wanted'] },
    { name: 'Down to zero', in: { root: [3, -3, 1, 0, 2], target: 0 }, breaks: 'Code that looks only at the richer of two passages.', catches: ['Turns round as soon as there are more coins than wanted', 'Looks only at the richer of two passages'] },
    { name: 'More than wanted on the way', in: { root: [1, 20, 30, -9, -8, -25, 4], target: 6 }, breaks: 'Code that looks only at the richer of two passages, or that turns round as soon as there are more coins than wanted.', catches: ['Turns round as soon as there are more coins than wanted', 'Looks only at the richer of two passages'] },
    { name: 'One passage with 500 levels', in: { root: line(500, 1000), target: 500000 }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: '80 levels with tolls only', in: { root: line(80, -1000), target: -80000 }, breaks: 'Code that turns round as soon as there are more coins than wanted.', catches: ['Turns round as soon as there are more coins than wanted'] },
    { name: '500 levels down to -500,000', in: { root: Array.from({ length: 999 }, (_, i) => (i % 2 ? null : -1000)), target: -500000 }, breaks: 'Code that gives up as soon as the sum falls below the goal or below 0.', catches: ['Turns round as soon as there are more coins than wanted'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Code that looks only at the richer of two passages, or that turns round as soon as there are more coins than wanted.', catches: ['Turns round as soon as there are more coins than wanted', 'Looks only at the richer of two passages'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.' },
  ],
  random(r, n = r.int(0, 11)) {
    const cells = r.tree(n, n > 11 ? -99 : -4, n > 11 ? 99 : 9), kids = kidsOf(cells)
    if (!n) return { root: [], target: r.int(-1, 1) }
    const places = cells.map((_, i) => i).filter((i) => cells[i] !== null), leaves = places.filter((i) => kids[i].every((k) => k === null))
    const target = r.chance(0.15) ? r.int(-5, 20) : add(wayTo(kids, r.pick(r.chance(0.6) ? leaves : places)).map((i) => cells[i]))
    return { root: cells, target }
  },
  worst: (n) => ({ root: deep(n), target: 500000 }),
  approaches: [{ code: { js: `
function hasPathWithSum(root, target) {
  const todo = root ? [[root, root.value]] : [];         //@ begin
  while (todo.length) {
    const [node, sum] = todo.pop();                      //@ take
    const { left, right } = node;
    if (!left && !right && sum === target) return true;  //@ leaf out
    if (right) todo.push([right, sum + right.value]);    //@ push
    if (left) todo.push([left, sum + left.value]);       //@ push
  }
  return false;                                          //@ end
}
` } }],
}
