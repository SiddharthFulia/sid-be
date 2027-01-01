// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function listed(net) {
  const cells = [net[0]]
  let row = [net]
  while (row.length) {
    row = row.flatMap(([, left, right]) => [left, right])
    cells.push(...row.map((t) => (t ? t[0] : null)))
    row = row.filter((t) => t)
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
function inner(r, n) {
  if (n < 1) return null
  const left = r.int(0, n - 1)
  return [r.int(0, 999), inner(r, left), inner(r, n - 1 - left)]
}
function edge(r, side, long, inside) {
  let net = [r.int(0, 999), null, null]
  for (let i = long - 1; i > 0; i--) {
    const extra = i <= inside.length ? inner(r, inside[i - 1]) : null, bends = !extra && r.chance(0.5)
    net = (side === 0) !== bends ? [r.int(0, 999), net, extra] : [r.int(0, 999), extra, net]
  }
  return net
}
function deepNet(r, n) {
  const long = Math.min(499, (n - 1) >> 1), rest = n - 1 - 2 * long, many = Math.min(300, long - 1), share = [0, 0].map(() => Array(Math.max(0, many)).fill(0))
  for (let k = 0; k < (many > 0 ? rest : 0); k++) share[k % 2][r.int(0, many - 1)]++
  return { top: listed([r.int(0, 999), edge(r, 0, long, share[0]), edge(r, 1, long, share[1])]) }
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'redRope',
    takes: { top: { type: 'tree', label: 'Net, level by level', min: 0, max: 999, least: 1, upTo: 50000, most: 11 } },
    gives: 'int[]',
  },
  examples: [
    { in: { top: [20, 6, 14, null, 9, 8, null, 4, 11, 2, 5, null, null, 7] }, out: [20, 6, 9, 4, 7, 2, 5, 8, 14], why: 'The left edge is 6, 9 and runs into the end 4. The ends are 4, 7, 2, 5. The right edge comes up through 8 and 14. The 11 hangs inside.' },
    { in: { top: [5, null, 3, 8, 1, 6] }, out: [5, 6, 1, 3], why: 'Nothing hangs on the left of the 5, so there is no left edge. The ends are 6 and 1, then the right edge comes up through 3. The 8 hangs inside.' },
    { in: { top: [7, 7, 2] }, out: [7, 7, 2], why: 'Below the top there are only ends. Two knots have the number 7, and the rope is tied to both.' },
  ],
  hidden: [
    { name: 'One knot', in: { top: [4] }, breaks: 'Writing the top knot down as the start and once more as an end. It has nothing below it, and it is still tied once.', catches: ['Ties a lonely top knot twice'] },
    { name: 'Nothing on the right', in: { top: [3, 1, null, 5, 2] }, breaks: 'Looking for a right edge inside the left branch. Nothing hangs on the right of the top, so the 1 is tied on the way down and not again.', catches: ['Starts both edges at the top knot'] },
    { name: 'Nothing on the left', in: { top: [3, null, 1, 5, 2, null, 6] }, breaks: 'Looking for a left edge inside the right branch. The 1 comes last here, after both ends.', catches: ['Starts both edges at the top knot'] },
    { name: 'The same number everywhere', in: { top: [9, 9, 9, 9, null, null, 9] }, breaks: 'Skipping numbers that are in the list already. All five knots have the number 9, and all five are tied.', catches: ['Skips a number that is tied already'] },
    { name: 'Two ends with the same number', in: { top: [1, 2, 3, 4, 5, 6, 7, null, null, 4] }, breaks: 'Skipping numbers that are in the list already. Two ends have the number 4, and the one inside hangs below the 5.', catches: ['Skips a number that is tied already'] },
    { name: 'The left edge bends', in: { top: [10, 4, 8, null, 7, null, null, 2, 6] }, breaks: 'Following only ropes to the left. Below the 4 hangs something on the right only, so the 7 is on the edge too.', catches: ['Follows an edge only on its own side'] },
    { name: 'The right edge bends', in: { top: [10, 8, 4, null, null, 7, null, 6, 2] }, breaks: 'Following only ropes to the right. Below the 4 hangs something on the left only, so the 7 is on the edge too.', catches: ['Follows an edge only on its own side'] },
    { name: 'Long edges without a bend', in: { top: [1, 2, 3, 4, null, null, 5, 6, null, null, 7] }, breaks: 'Writing the right edge in the order of the way down. The rope comes up there: 7, then 5, then 3.', catches: ['Ties the right edge from the top down'] },
    { name: 'The inside hangs deepest', in: { top: [1, 2, 3, 4, 5, null, null, null, null, 6, null, 8] }, breaks: 'Taking the first and the last knot of each level. On level four only the 6 is left, and it hangs inside, above the end 8.', catches: ['Takes the outer knots of each level'] },
    { name: 'The number 0', in: { top: [0, 0, 5, null, 0, 0] }, breaks: 'Asking whether the number is there instead of the knot. 0 counts as nothing in some languages, and four of these knots would be lost.' },
    { name: 'Largest number', in: { top: [999, 998, 999, 997, 999, 999] }, breaks: 'Knots told apart by their numbers. 999 is the top, two of the three ends and the whole right edge.', catches: ['Skips a number that is tied already'] },
    { name: 'Edges that bend by chance', size: 999, make: (r, n) => ({ top: listed([r.int(0, 999), edge(r, 0, (n - 1) >> 1, []), edge(r, 1, (n - 1) >> 1, [])]) }), breaks: 'Following an edge only on its own side. Here both bend again and again, 500 levels down, and there is nothing else in the net.', catches: ['Follows an edge only on its own side'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Starting a new walk for every knot to find out whether it is an edge or an end. That would be 50,000 walks.', catches: ['Ties the ends of the edges twice', 'Takes the outer knots of each level'] },
    { name: 'Largest size, 500 levels', size: 50000, make: deepNet, breaks: 'Breaking off where an edge bends. Both edges go down all 500 levels here, and about 49,000 knots hang between them.', catches: ['Follows an edge only on its own side', 'Ties the right edge from the top down'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ top: r.tree(n, 0, n > 9 ? 999 : 20) }),
  worst: (n) => ({ top: range(0, n).map((i) => i % 1000) }),
  approaches: [{ code: { js: `
function redRope(top) {
  const rope = [top.value];                                //@ top

  function walk(knot, left, right) {
    if (!knot) return;
    const end = !knot.left && !knot.right;                 //@ look
    if (left || end) {                                     //@ look
      rope.push(knot.value);                               //@ down
    }
    walk(knot.left, left, right && !knot.right);
    walk(knot.right, left && !knot.left, right);
    if (right && !end) {
      rope.push(knot.value);                               //@ up
    }
  }

  walk(top.left, true, false);
  walk(top.right, false, true);
  return rope;                                             //@ done
}
` } }],
}
