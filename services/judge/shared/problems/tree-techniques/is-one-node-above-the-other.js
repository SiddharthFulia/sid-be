// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function boxes(outer) {
  const content = outer.map(() => []), crate = outer.indexOf(-1), order = crate < 0 ? [] : [crate]
  outer.forEach((p, i) => content[p]?.push(i))
  for (let i = 0; i < order.length; i++) order.push(...content[order[i]])
  const deep = outer.map(() => 0)
  for (const v of order.slice(1)) deep[v] = deep[outer[v]] + 1
  return { content, crate, order, deep, tree: (tone = {}) => ({ cells: range(0, outer.length), kids: content, root: crate, tone }) }
}
export default {
  level: 'easy',
  call: {
    name: 'mustBeOpened',
    takes: {
      outer: { type: 'int[]', label: 'Box around each box', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 },
      questions: { type: 'int[][]', label: 'Questions: box a, box b', min: 0, max: 49999, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'bool[]',
    valid({ outer, questions }) {
      const n = outer.length
      if (outer.filter((p) => p === -1).length !== 1) return 'There is exactly one crate around everything. Write -1 there.'
      if (outer.some((p) => p >= n)) return `The boxes have the numbers 0 to ${n - 1}.`
      if (boxes(outer).order.length < n) return 'Some boxes would stand in each other in a circle. Every box has to be in the crate somehow.'
      if (questions.some((q) => q.length !== 2)) return 'Each question names two boxes.'
      if (questions.some((q) => q.some((v) => v >= n))) return `A question names a box that is not there. The last one is ${n - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { outer: [2, 6, 5, 7, 6, -1, 2, 5], questions: [[2, 4], [7, 1], [4, 6], [5, 3]] }, out: [true, false, false, true], why: 'Box 4 stands in 6, 6 in 2 and 2 in 5. So 2 must be opened for 4. Box 7 is another branch, and 4 stands in 6, not the other way round.' },
    { in: { outer: [-1, 0, 1, 2], questions: [[0, 3], [3, 0], [2, 2]] }, out: [true, false, true], why: 'All in a row. The outer box 0 has to be opened for 3, but 3 not for 0. For a box itself the answer is yes.' },
    { in: { outer: [3, 3, 0, -1, 1], questions: [[0, 1], [0, 2], [1, 2], [3, 4]] }, out: [false, true, false, true], why: 'Boxes 0 and 1 stand side by side in the crate 3. In 0 is box 2, in 1 is box 4.' },
  ],
  cases: [
    { name: 'Only the crate', in: { outer: [-1], questions: [[0, 0]] } },
    { name: 'All boxes side by side', in: { outer: [4, 4, 4, 4, -1], questions: [[4, 0], [0, 4], [1, 2], [3, 3]] } },
    { name: 'All in each other, all pairs', in: { outer: [1, 2, 3, -1], questions: range(0, 16).map((i) => [i >> 2, i % 4]) } },
    { name: 'Same depth, other branch', in: { outer: [-1, 0, 0, 1, 2], questions: [[1, 4], [2, 3], [3, 4], [1, 3], [2, 4]] } },
    { name: 'Outer boxes with large numbers', in: { outer: [5, 0, 0, 2, 2, 6, -1], questions: [[5, 3], [6, 4], [0, 1], [2, 1], [2, 4]] } },
    { name: 'Every question twice', in: { outer: [2, 2, -1, 0, 0], questions: [[0, 3], [1, 3], [0, 3], [1, 3]] } },
    { name: 'Nine boxes, all pairs', in: { outer: range(0, 9).map((i) => (i ? (i - 1) >> 1 : -1)), questions: range(0, 81).map((i) => [Math.floor(i / 9), i % 9]) } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const small = n === undefined, count = small ? r.int(1, 8) : n, near = small ? r.chance(0.5) : true, names = r.shuffle(range(0, count)), outer = Array(count).fill(-1)
    for (let i = 1; i < count; i++) outer[names[i]] = names[r.int(near ? Math.max(0, i - 3) : 0, i - 1)]
    const questions = r.list(small ? r.int(1, 5) : n, () => {
      const a = r.int(0, count - 1)
      let b = r.int(0, count - 1)
      if (r.chance(0.5)) return [a, b]
      for (let k = r.int(0, 6); k > 0 && outer[b] >= 0; k--) b = outer[b]
      return r.chance(0.7) ? [b, a] : [a, b]
    })
    return { outer, questions }
  },
  worst: (n) => ({ outer: range(0, n).map((i) => (i ? Math.max(0, i - 2) : -1)), questions: range(0, n).map((i) => [i % 3 ? Math.max(0, n - 2 - (i % 2)) : 0, n - 1]) }),
  approaches: [{ code: { js: `
function mustBeOpened(outer, questions) {
  const n = outer.length, content = outer.map(() => []);
  for (let i = n - 1; i >= 0; i--) if (outer[i] >= 0) content[outer[i]].push(i);

  const opened = Array(n).fill(0), closed = Array(n).fill(0);
  const todo = [outer.indexOf(-1)];
  let clock = 0;
  while (todo.length) {
    const v = todo.pop();
    clock++;
    if (v < 0) {                                    // -1 - v means: close box v
      closed[-1 - v] = clock;                       //@ close
      continue;
    }
    opened[v] = clock;                              //@ open
    todo.push(-1 - v);
    for (const w of content[v]) todo.push(w);
  }

  return questions.map(([a, b]) =>
    opened[a] <= opened[b] && closed[b] <= closed[a]);   //@ ask
}
` } }],
}
