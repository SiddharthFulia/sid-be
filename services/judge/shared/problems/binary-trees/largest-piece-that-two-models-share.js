// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function built(r, n, late = 0) {
  const near = [[]], open = [0]
  for (let i = 1; i < n; i++) {
    const at = r.chance(late) ? open.length - 1 - r.int(0, Math.min(2, open.length - 1)) : r.int(0, open.length - 1), to = open[at]
    near[to].push(i); near.push([to])
    if (near[to].length === 3) open.splice(at, 1)
    open.push(i)
  }
  return near
}
function written(r, near, top) {
  const cells = [], line = [[top, -1]]
  let name = 1
  for (const [i, from] of line) {
    if (i < 0) { cells.push(null); continue }
    cells.push(name++)
    const two = near[i].filter((k) => k !== from).map((k) => [k, i])
    while (two.length < 2) two.push([-1, -1])
    line.push(...(r.chance(0.5) ? two : two.reverse()))
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
const free = (near) => range(0, near.length).filter((i) => near[i].length < 3)
function changed(r, near, times) {
  const now = near.map((list) => [...list])
  for (let t = 0; t < times; t++) {
    const ends = range(0, now.length).filter((i) => now[i].length === 1), to = r.pick(free(now)), end = r.pick(ends)
    if (to === undefined || end === undefined || to === end || now.length < 3) continue
    now[now[end][0]] = now[now[end][0]].filter((k) => k !== end)
    now[end] = [to]; now[to].push(end)
  }
  return now
}
const line = (n) => range(0, n).map((i) => [i - 1, i + 1].filter((k) => k >= 0 && k < n))
const comb = (n) => { const near = line(Math.max(1, (n + 1) >> 1)), h = near.length; for (let i = h; i < n; i++) { near[i - h].push(i); near.push([i - h]) } return near }
const full = (n) => range(0, n).map((i) => [(i - 1) >> 1, 2 * i + 1, 2 * i + 2].filter((k) => k >= 0 && k < n))
export default {
  level: 'very hard',
  sections: ['tree-techniques'],
  call: {
    name: 'largestPiece',
    takes: {
      first: { type: 'tree', label: 'First model, level by level', min: 1, max: 1200, least: 1, upTo: 1200, most: 9 },
      second: { type: 'tree', label: 'Second model, level by level', min: 1, max: 1200, least: 1, upTo: 1200, most: 9 },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: [1, 2, 3, 4, 5, 6, 7, null, null, null, null, null, 8], second: [21, 22, 23, null, 24, 25, null, null, null, 26, null, 27, 28] }, out: 7, why: 'Leave out ball 7 and ball 24. Then both are a line of five with two more balls at one end: 8, 6, 3, 1, 2 with 4 and 5, and 22, 21, 23, 25, 26 with 27 and 28. Ball 1 is the highest one of the first piece and lies on ball 25.' },
    { in: { first: [1, 2, 3], second: [21, 22, null, 23] }, out: 3, why: 'Both are three balls in a line. The first one was picked up in the middle, the second one at an end.' },
  ],
  hidden: [
    { name: 'One ball each', in: { first: [1], second: [1] }, breaks: 'Starting at 0, or going on where no stick is. One ball is a piece as well.' },
    { name: 'The same five, held elsewhere', in: { first: [1, 2, 3, 4, null, null, 5], second: [21, null, 22, 23, null, null, 24, 25] }, breaks: 'Comparing the models only as they hang. Both are a line of five balls, one picked up in the middle, one at an end.', catches: ['Lays the two upper balls on each other', 'Never turns the second model', 'Holds a ball only where a stick is'] },
    { name: 'A star and a line', in: { first: [1, 2, null, 3, null, 4, null, 5], second: [21, 22, null, 23, 24] }, breaks: 'Going back through the hole you came from. The star has four balls, but no four of them lie in a line.', catches: ['Goes back along the same stick'] },
    { name: 'The same tree in a mirror', in: { first: [1, 2, 3, 4, 5, null, null, 6], second: [21, 22, 23, null, null, 24, 25, null, null, null, 26] }, breaks: 'Keeping left on the left. The sticks turn freely, so all six balls are in both.', catches: ['Keeps left on the left', 'Compares only the longest lines'] },
    { name: 'The best single pair misleads', in: { first: [1, 2, 3, 4, 5, null, 6, null, null, null, 7, 8], second: [21, 22, 23, 24, null, 25, 26, 27] }, breaks: 'Laying the two branches on each other that fit best, and then the rest. Here the other way round adds up to more.', catches: ['Lays the best fitting branch first', 'Keeps left on the left'] },
    { name: 'The best single pair misleads, turned', in: { first: [1, 2, 3, null, 4, 5, 6, 7], second: [21, null, 22, 23, 24, null, 25, null, null, 26, 27, 28] }, breaks: 'The same trap in a model that has to be held elsewhere first.', catches: ['Lays the best fitting branch first', 'Never turns the second model'] },
    { name: 'Largest size, by chance', size: 1200, make: 'random', breaks: 'Turning the second model anew for each of its balls: that is 1.7 billion pairs of balls.', catches: ['every-top', 'Keeps left on the left', 'Goes back along the same stick'] },
    { name: 'Largest size, the same model twice', size: 1200, make: (r, n) => { const a = built(r, n, 0.6), b = a.map((list) => [...list]); return { first: written(r, a, r.pick(free(a))), second: written(r, b, r.pick(free(b))) } }, want: ({ first }) => first.filter((v) => v !== null).length, breaks: 'Comparing the models as they hang. They are the same one, picked up at two different balls.', catches: ['every-top', 'Lays the two upper balls on each other', 'Never turns the second model'] },
    { name: 'Largest size, a few balls moved', size: 1200, make: (r, n) => { const a = built(r, n, 0.85), b = changed(r, a, 30); return { first: written(r, a, r.pick(free(a))), second: written(r, b, r.pick(free(b))) } }, breaks: 'Small mistakes at the places where the two models differ. Thirty outer balls have moved.', catches: ['every-top', 'Keeps left on the left', 'Compares only the longest lines'] },
    { name: 'Largest size, two long lines', size: 1200, make: (r, n) => ({ first: written(r, line(n), 0), second: written(r, line(n), n >> 1) }), want: ({ first }) => first.filter((v) => v !== null).length, breaks: 'Recursion that is 1,200 calls deep, and forgetting that the line goes on upwards. Here one line hangs from its middle.', catches: ['every-top', 'Lays the two upper balls on each other', 'Holds a ball only where a stick is'] },
    { name: 'Largest size, a bush and a comb', size: 1200, make: (r, n) => ({ first: written(r, full(n), 0), second: written(r, comb(n), 0) }), breaks: 'Two models with little in common. The comb has one long line, the bush has short lines everywhere.', catches: ['every-top', 'Goes back along the same stick'] },
  ],
  random(r, n) {
    if (n !== undefined) { const [a, b] = [built(r, n, 0.3), built(r, n, 0.3)]; return { first: written(r, a, r.pick(free(a))), second: written(r, b, r.pick(free(b))) } }
    const a = built(r, r.int(1, 9), r.pick([0, 0.5, 0.9])), b = r.chance(0.6) ? changed(r, a, r.int(0, 2)) : built(r, r.int(1, 9), r.pick([0, 0.5, 0.9]))
    return { first: written(r, a, r.pick(free(a))), second: written(r, b, r.pick(free(b))) }
  },
  approaches: [{ code: { js: `
function largestPiece(first, second) {
  // Grips 3v+1, 3v+2 and 3v+3: ball v, held at its upper, left or right hole. 0 is no ball.
  const one = [0], two = [0], up = [0], others = [second];
  for (let v = 0; v < others.length; v++) {                      //@ grips
    const sides = [others[v].left, others[v].right].map((child, side) => {
      if (!child) return 0;
      up.push(3 * v + 2 + side);                                 //@ behind
      return 3 * others.push(child) - 2;                         //@ behind
    });
    one.push(sides[0], up[v], up[v]);
    two.push(sides[1], sides[1], sides[0]);
  }

  const balls = [first], left = [0], right = [0];
  for (const ball of balls) {
    left.push(ball.left ? balls.push(ball.left) : 0);
    right.push(ball.right ? balls.push(ball.right) : 0);
  }
  const fits = [new Int32Array(one.length)];
  let largest = 0;
  for (let u = balls.length; u > 0; u--) {
    const a = fits[left[u]], b = fits[right[u]], now = new Int32Array(one.length);
    for (let x = 1; x < now.length; x++) {
      now[x] = 1 + Math.max(a[one[x]] + b[two[x]], a[two[x]] + b[one[x]]);   //@ pair
      largest = Math.max(largest, now[x]);                       //@ most
    }
    fits[u] = now;
  }
  return largest;                                                //@ end
}
` } }],
}
