// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
function reachable(n, rules) {
  const later = Array.from({ length: n }, () => []), needs = Array(n).fill(0)
  for (const [a, b] of rules) { later[a].push(b); needs[b]++ }
  const free = upTo(n).filter((i) => !needs[i])
  for (const x of free) for (const y of later[x]) if (--needs[y] === 0) free.push(y)
  return free.length
}
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'smallestOrder',
    takes: {
      n: { type: 'int', label: 'Scenes', min: 1, max: 20000, most: 7 },
      rules: { type: 'int[][]', label: 'Rules (first, later)', min: 0, max: 19999, least: 0, upTo: 20000, most: 9 },
    },
    gives: 'int[]',
    valid({ n, rules }) {
      if (rules.some((r) => r.length !== 2)) return 'Each rule needs two scenes, such as [0, 3].'
      const far = rules.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no scene ${far}. With ${n} scenes the last one is ${n - 1}.`
      if (reachable(n, rules) < n) return 'These rules run in a circle, so no order is possible.'
    },
  },
  examples: [
    { in: { n: 6, rules: [[3, 1], [4, 0], [1, 5], [2, 4]] }, out: [2, 3, 1, 4, 0, 5], why: 'Only 2 and 3 can be the first, so 2 it is. Then 3 or 4 can follow, and 3 is smaller. The row 2, 4, 0, 3, 1, 5 is allowed too, but larger at its second place.' },
    { in: { n: 5, rules: [[2, 1], [1, 0]] }, out: [2, 1, 0, 3, 4], why: 'After 2 the way is free for 1, and after 1 for 0. Both are smaller than 3 and 4, so those two wait, although they could have started at once.' },
    { in: { n: 4, rules: [[3, 0]] }, out: [1, 2, 3, 0], why: 'Scene 0 waits for 3. Putting 3 first to have 0 early would be worse: the first place would hold a 3 and not a 1.' },
  ],
  cases: [
    { name: 'One scene', in: { n: 1, rules: [] } },
    { name: 'No rules', in: { n: 5, rules: [] } },
    { name: 'A chain against the numbers', in: { n: 6, rules: [[1, 0], [2, 1], [3, 2], [4, 3], [5, 4]] } },
    { name: 'The same rule twice', in: { n: 4, rules: [[2, 0], [2, 0], [1, 3]] } },
    { name: 'A small scene behind the largest one', in: { n: 6, rules: [[5, 0], [0, 1]] } },
    { name: 'A new scene is smaller than the others', in: { n: 7, rules: [[1, 0], [0, 2], [3, 5]] } },
    { name: 'One scene needs all the others', in: { n: 6, rules: [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0]] } },
    { name: 'Two chains that cross in number', in: { n: 6, rules: [[4, 1], [1, 3], [2, 5], [5, 0]] } },
    { name: 'A scene has to pass two others at once', in: { n: 7, rules: [[4, 1], [3, 4], [6, 0]] } },
    { name: 'Neighbours that cannot be swapped', in: { n: 5, rules: [[3, 2], [3, 0], [4, 1], [0, 2]] } },
  ],
  large: [2000, 20000],
  random(r, n) {
    if (n) { const mix = r.shuffle(upTo(n)); return { n, rules: r.list(n, () => { const a = r.int(0, n - 2); return [mix[a], mix[r.int(a + 1, Math.min(n - 1, a + 50))]] }) } }
    n = r.int(2, 7)
    const mix = r.shuffle(upTo(n)), rules = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rules.length < 8 && r.chance(0.3)) rules.push([mix[a], mix[b]])
    return { n, rules: r.shuffle(rules) }
  },
  worst: (n) => ({ n, rules: Array.from({ length: n - 1 }, (_, i) => [i + 1, i]) }),
  approaches: [{ code: { js: `
function smallestOrder(n, rules) {
  const later = Array.from({ length: n }, () => []);     //@ count
  const needs = Array(n).fill(0);              //@ count
  for (const [a, b] of rules) {
    later[a].push(b);                          //@ count
    needs[b]++;                                //@ count
  }

  const free = [];
  for (let scene = 0; scene < n; scene++) {
    if (needs[scene] === 0) push(free, scene); //@ fill
  }
  const order = [];
  while (free.length > 0) {
    const scene = pop(free);                   //@ take
    order.push(scene);                         //@ take
    for (const other of later[scene]) {
      needs[other]--;                          //@ cross
      if (needs[other] === 0) push(free, other);         //@ cross free
    }
  }
  return order;                                //@ end
}

function push(heap, x) {
  let i = heap.length;
  heap.push(x);
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up] <= x) break;
    heap[i] = heap[up];
    i = up;
  }
  heap[i] = x;
}

function pop(heap) {
  const top = heap[0], x = heap.pop();
  if (heap.length === 0) return top;
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let kid = 2 * i + 1;
    if (kid + 1 < heap.length && heap[kid + 1] < heap[kid]) kid++;
    if (x <= heap[kid]) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = x;
  return top;
}
` } }],
}
