// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 1000000, LATEST = 1000000000
function stepsBy(r, n, { most = LATEST, kinds = [1, 1, 1, 2, 2, 3], near = Infinity, longest = MOST } = {}) {
  const sizes = [0], steps = []
  while (steps.length < n) {
    const last = sizes.length - 1, old = () => r.int(Math.max(0, last - near), last), s = old()
    let kind = r.pick(kinds), x = kind === 1 ? r.int(0, most) : r.int(0, 3) ? old() : r.int(0, last)
    if (kind === 3 && sizes[s] + sizes[x] > longest || kind === 1 && sizes[s] >= longest) kind = 2
    steps.push(kind === 2 ? [2, s] : [kind, s, x])
    sizes.push(kind === 1 ? sizes[s] + 1 : kind === 2 ? Math.max(0, sizes[s] - 1) : sizes[s] + sizes[x])
  }
  return { steps }
}
function million() {
  const steps = [[1, 0, LATEST]]
  for (const bit of MOST.toString(2).slice(1)) {
    steps.push([3, steps.length, steps.length])
    if (bit === '1') steps.push([1, steps.length, MOST + 7 * (steps.length - 2)])
  }
  return [...steps, ...range(0, 5).map((i) => [2, steps.length + i])]
}
export default {
  level: 'very hard',
  sections: ['design', 'binary-trees'],
  call: {
    name: 'ordersBaked',
    takes: { steps: { type: 'int[][]', label: 'Steps', min: 0, max: LATEST, least: 1, upTo: 50000, most: 8 } },
    gives: 'int[]',
    valid({ steps }) {
      const sizes = [0]
      for (const [i, step] of steps.entries()) {
        const [kind, s, x] = step
        if (![1, 2, 3].includes(kind) || step.length !== (kind === 2 ? 2 : 3)) return 'A step looks like [1, sheet, order], [2, sheet] or [3, sheet, sheet].'
        if (s > i || (kind === 3 && x > i)) return `There is no sheet ${Math.max(s, kind === 3 ? x : 0)} yet at step ${i + 1}.`
        const size = kind === 1 ? sizes[s] + 1 : kind === 2 ? Math.max(0, sizes[s] - 1) : sizes[s] + sizes[x]
        if (size > MOST) return `The line of sheet ${i + 1} would have more than 1,000,000 orders.`
        sizes.push(size)
      }
    },
  },
  examples: [
    { in: { steps: [[1, 0, 8], [1, 1, 5], [3, 2, 2], [2, 3], [2, 4], [2, 5], [2, 2]] }, out: [5, 5, 8, 5], why: 'Sheet 2 holds 5 and 8, and sheet 3 holds both twice: 5, 5, 8, 8. Three orders are baked from there, one after the other. The last step goes back to sheet 2, where the 5 still stands.' },
    { in: { steps: [[1, 0, 7], [1, 0, 3], [1, 2, 9], [3, 1, 3], [2, 4], [2, 5], [2, 3]] }, out: [3, 7, 3], why: 'Sheet 4 joins the 7 of sheet 1 with the 3 and the 9 of sheet 3. First 3 is baked, then 7. Sheet 3 has not changed.' },
    { in: { steps: [[2, 0], [1, 1, 4], [3, 2, 0], [2, 3], [2, 4]] }, out: [-1, 4, -1], why: 'Nothing can be taken from sheet 0, but sheet 1 is written all the same. It is empty, and so is sheet 4.' },
  ],
  hidden: [
    { name: 'A single step', in: { steps: [[2, 0]] }, breaks: 'Looking for the smallest of nothing. There is one answer all the same, and it is -1.', catches: ['Says nothing about an empty line'] },
    { name: 'The order with the number 0', in: { steps: [[1, 0, 0], [2, 1], [2, 2], [1, 2, 0], [3, 4, 4], [2, 5], [2, 6], [2, 7]] }, breaks: 'Taking 0 for an empty line. The order 0 is real, and after the self-join it stands there twice.', catches: ['Joins a line with itself only once', 'Writes equal numbers once'] },
    { name: 'The older sheet is asked again', in: { steps: [[1, 0, 6], [1, 1, 2], [2, 2], [2, 2], [3, 1, 2], [2, 1], [2, 2]] }, breaks: 'Changing a sheet that is used again. Sheet 2 gives its 2 three times, and sheet 1 gives 6.', catches: ['Changes the older sheet', 'Always goes on from the newest sheet'] },
    { name: 'Empty lines are sheets as well', in: { steps: [[2, 0], [3, 0, 1], [2, 2], [1, 3, 7], [2, 4], [2, 5]] }, breaks: 'Leaving out a sheet because its line is empty. Then all later numbers mean other sheets.', catches: ['Writes no sheet for an empty line', 'Says nothing about an empty line'] },
    { name: 'Not first come, first served', in: { steps: [[1, 0, 9], [1, 1, 4], [1, 2, 6], [2, 3], [2, 4], [2, 5]] }, breaks: 'Baking in the order in which the numbers came. 9 came first but is baked last.', catches: ['Bakes in the order they came'] },
    { name: 'Equal numbers from two sheets', in: { steps: [[1, 0, 5], [1, 0, 5], [3, 1, 2], [1, 3, 5], [2, 4], [2, 5], [2, 6], [2, 7]] }, breaks: 'Keeping equal numbers only once. Three orders 5 are baked one after the other, and only then the line is empty.', catches: ['Writes equal numbers once'] },
    { name: 'Exactly a million orders', in: { steps: million() }, breaks: 'Writing out the lines. Only the smallest order is baked again and again, but the last sheet holds 1,000,000 of them.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Copying whole lines. Many sheets hold thousands of different numbers, and each one is still needed.', catches: ['write-every-line-anew'] },
    { name: 'Largest size, full trees', size: 50000, make: 'worst', breaks: 'Copying more than the two right edges. The trees are as full as they can be, so both edges have 18 nodes at each join.' },
    { name: 'Largest size, one long line for ever', size: 50000, make: (r, n) => { const half = n >> 1; return { steps: [...range(0, half).map((i) => [1, i, i + 1]), ...range(half, n).map((i) => (i % 2 ? [1, half, n + i] : [2, i % 4 ? half : i]))] } }, breaks: 'A heap that is flat only on average. The same long line is used again and again, and each time it costs the whole way.', catches: ['write-every-line-anew'] },
    { name: 'Largest size, one right edge that grows', size: 50000, make: (r, n) => { const half = n >> 1; return { steps: range(0, n).map((i) => (i === n - 1 ? [2, i] : i < half ? [1, i, i % 2 ? 900000000 + i : half - i] : [1, half, 900000000 + i])) } }, breaks: 'Exchanging the branches at every node without looking at the edges. Here that makes a right edge of 12,500 nodes, and every later step has to walk all of it.', catches: ['write-every-line-anew'] },
    { name: 'Largest size, doubled and baked', size: 50000, make: (r, n) => stepsBy(r, n, { kinds: [1, 1, 2, 3, 3], near: 3, most: 30000 }), breaks: 'Writing out lines that double. Nearly all of them come close to a million orders, and many numbers are equal.', catches: ['write-every-line-anew: js, java, cpp'], near: ['write-every-line-anew: python'] },
  ],
  random: (r, n = 0) => (n ? stepsBy(r, n, { near: 3, kinds: [1, 1, 1, 1, 2, 3] }) : stepsBy(r, r.int(1, 8), { most: r.pick([2, 9]), longest: 40 })),
  worst(n) {
    const steps = []
    let full = 0, size = 0, number = 1000
    while (size * 4 + 2 <= MOST && steps.length + 4 <= n) {
      const i = steps.length
      steps.push([1, 0, number--], [3, i + 1, full], [3, i + 2, full])
      full = i + 3
      size = size * 2 + 1
    }
    while (steps.length < n) steps.push(steps.length % 10 ? [3, full, full] : [2, steps.length])
    return { steps }
  },
  approaches: [{ code: { js: `
function ordersBaked(steps) {
  const empty = { edge: 0 };         // edge: so many nodes when you always go right
  const sheets = [empty], baked = [];                     //@ begin

  // Writes new nodes and never changes one
  function join(a, b) {
    if (a === empty || b === empty) return a === empty ? b : a;   //@ ready
    if (b.order < a.order) [a, b] = [b, a];               //@ small
    const left = a.left, right = join(a.right, b);        //@ down
    if (left.edge >= right.edge) {                        //@ write
      return { order: a.order, edge: right.edge + 1, left, right };
    }
    return { order: a.order, edge: left.edge + 1, left: right, right: left };
  }

  for (const [kind, s, other] of steps) {
    let line = sheets[s];
    if (kind === 1) {
      line = join(line, { order: other, edge: 1, left: empty, right: empty });   //@ add
    } else if (kind === 3) {
      line = join(line, sheets[other]);                   //@ both
    } else if (line === empty) {
      baked.push(-1);                                     //@ none
    } else {
      baked.push(line.order);                             //@ bake
      line = join(line.left, line.right);                 //@ rest
    }
    sheets.push(line);                                    //@ keep
  }
  return baked;                                           //@ done
}
` } }],
}
