// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function never(r, n) {
  const out = Array(n).fill(0), todo = [[0, n, 0]]
  while (todo.length) {
    const [a, b, low] = todo.pop()
    if (a >= b) continue
    const top = r.int(a, b - 1), behind = b - top - 1
    out[top] = low + b - a - 1
    todo.push([a, top, low + behind], [top + 1, b, low])
  }
  return out
}
export default {
  level: 'medium',
  call: {
    name: 'lowHighMiddle',
    takes: { heights: { type: 'int[]', label: 'Height each minute', least: 0, upTo: 50000, most: 10, min: 0, max: 1000000000 } },
    gives: 'bool',
  },
  examples: [
    { in: { heights: [7, 9, 4, 6, 3, 5, 10, 1] }, out: true, why: 'Low 4, then high 6, and later 5 lies in between. It is the only way.' },
    { in: { heights: [6, 9, 2, 3, 8] }, out: true, why: 'Low 6, high 9, in between 8. The 2 and the 3 on the way do not matter.' },
    { in: { heights: [2, 4, 4, 7, 9] }, out: false, why: 'The balloon only rises. After a high height nothing lower comes.' },
    { in: { heights: [5, 8, 5] }, out: false, why: 'It sinks back to exactly 5, so the last height is not above the first one.' },
  ],
  cases: [
    { name: 'No heights', in: { heights: [] } },
    { name: 'The shortest one that fits', in: { heights: [1, 3, 2] } },
    { name: 'High, low, middle', in: { heights: [3, 1, 2] } },
    { name: 'Only sinking', in: { heights: [9, 7, 4, 2] } },
    { name: 'Only the oldest gap fits', in: { heights: [6, 9, 3, 5, 1, 2, 7] } },
    { name: 'Two could lie in between, and a low end', in: { heights: [4, 9, 5, 7, 2] } },
    { name: 'Everything equal', in: { heights: [4, 4, 4, 4] } },
    { name: 'Back to the low one, never above it', in: { heights: [5, 9, 1, 5, 0, 1] } },
    { name: 'First and last minute', in: { heights: [2, 8, 8, 8, 2, 1, 3] } },
    { name: 'Largest heights', in: { heights: [0, 1000000000, 999999999] } },
    { name: 'Two of the same height round a hill', in: { heights: [4, 5, 4] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 9)) {
    if (n < 10 && r.chance(0.3)) return { heights: r.ints(n, 0, 9) }
    const heights = never(r, n)
    if (n && r.chance(0.5)) heights[r.int(0, n - 1)] = r.int(0, n)
    return { heights: r.chance(0.3) ? heights.map((h) => h >> 1) : heights }
  },
  worst: (n) => ({ heights: range(1, n + 1) }),
  approaches: [{ code: { js: `
function lowHighMiddle(heights) {
  const waiting = [];                              //@ begin
  let between = -1;                                //@ begin
  for (let i = heights.length - 1; i >= 0; i--) {
    const height = heights[i];
    if (height < between) return true;             //@ found
    while (waiting.at(-1) < height) {
      between = waiting.pop();                     //@ higher
    }
    waiting.push(height);                          //@ wait
  }
  return false;                                    //@ end
}
` } }],
}
