// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const walkFrom = (sorted, top) => {
  const out = [], waiting = [[0, sorted.length - 1]]
  while (waiting.length) {
    const [lo, hi] = waiting.pop()
    if (lo > hi) continue
    const middle = top(lo, hi)
    out.push(sorted[middle])
    waiting.push([middle + 1, hi], [lo, middle - 1])
  }
  return out
}
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'canBeWalk',
    takes: { values: { type: 'int[]', label: 'List of the pupil', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'bool',
    valid: ({ values }) => (new Set(values).size < values.length ? 'Every number may occur only once.' : undefined),
  },
  examples: [
    { in: { values: [50, 30, 10, 42, 36, 25, 70, 60] }, out: false, why: '42 comes after 30 and is larger, so it hangs on the right of 30. From then on nothing smaller than 30 may follow on that side, but 25 does.' },
    { in: { values: [50, 30, 10, 42, 36, 70, 60, 90] }, out: true, why: '30, 10, 42 and 36 hang on the left of 50, the last three on its right. Each side follows the rule as well.' },
    { in: { values: [2, 3, 1] }, out: false, why: '3 is on the right of 2, and then it is too late for the 1 on the left.' },
  ],
  cases: [
    { name: 'Empty list', in: { values: [] } },
    { name: 'One number', in: { values: [4] } },
    { name: 'Rising, all to the right', in: { values: [1, 2, 3, 4, 5, 6] } },
    { name: 'Falling, all to the left', in: { values: [6, 5, 4, 3, 2, 1] } },
    { name: 'Too small for a node far down', in: { values: [90, 50, 30, 10, 70, 20] } },
    { name: 'Just large enough', in: { values: [90, 50, 30, 10, 70, 51] } },
    { name: 'Wrong only below the root', in: { values: [90, 30, 50, 20] } },
    { name: 'Wrong for the root, others between', in: { values: [50, 80, 70, 30] } },
    { name: 'One number passes two nodes at once', in: { values: [40, 30, 50, 35] } },
    { name: 'Smallest and largest number', in: { values: [0, 1000000000, 1] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 10)) {
    const step = n > 100 ? 9000 : 9
    let x = 0
    const values = walkFrom(r.list(n, () => { x += r.int(1, step); return x }), r.int)
    if (n > 2 && r.chance(0.6)) { const [a, b] = [r.int(0, n - 1), r.int(0, n - 1)]; [values[a], values[b]] = [values[b], values[a]] }
    return { values }
  },
  worst: (n) => ({ values: walkFrom(Array.from({ length: n }, (_, i) => 3 * i), (lo, hi) => (lo + 3 * hi) >> 2) }),
  approaches: [{ code: { js: `
function canBeWalk(values) {
  let size = 0, floor = -1;
  for (const value of values) {
    if (value < floor) return false;             //@ fault
    while (size > 0 && values[size - 1] < value) {
      floor = values[--size];                    //@ close
    }
    values[size++] = value;                      //@ push
  }
  return true;                                   //@ done
}
` } }],
}
