// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
const least = (list) => list.reduce((a, b) => Math.min(a, b)), most = (list) => list.reduce((a, b) => Math.max(a, b))
export default {
  level: 'medium',
  call: {
    name: 'longestWalk',
    takes: { kiosks: { type: 'int[][]', label: 'Places of the kiosks', min: -1000000000, max: 1000000000, least: 1, upTo: 50000, wide: 2, most: 7 } },
    gives: 'long',
    valid({ kiosks }) { if (kiosks.some((p) => p.length !== 2)) return 'Every kiosk needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { kiosks: [[4, 4], [0, 8], [2, 2], [9, 7], [5, 6]] }, out: 12, why: 'From (2, 2) to (9, 7). As the crow flies (0, 8) and (9, 7) are farther apart, but there the walk has only 10 blocks.' },
    { in: { kiosks: [[7, 2], [0, 9], [3, 3], [6, 5]] }, out: 14, why: 'From (0, 9) down to (7, 2): 7 blocks across and 7 down.' },
    { in: { kiosks: [[5, 5], [5, 5]] }, out: 0, why: 'Both kiosks stand at the same crossing.' },
  ],
  cases: [
    { name: 'A single kiosk', in: { kiosks: [[-3, 8]] } },
    { name: 'All along one street', in: { kiosks: [[14, 2], [7, 2], [19, 2], [10, 2]] } },
    { name: 'All above each other', in: { kiosks: [[3, 7], [3, -4], [3, 0]] } },
    { name: 'A level pair and a slanted pair', in: { kiosks: [[0, 3], [10, 3], [2, 0], [8, 5]] } },
    { name: 'On a line that falls', in: { kiosks: [[2, 6], [0, 8], [8, 0], [5, 3]] } },
    { name: 'A square on its tip', in: { kiosks: [[4, 0], [8, 4], [4, 8], [0, 4]] } },
    { name: 'All below zero', in: { kiosks: [[-12, -5], [-2, -6], [-9, -9], [-4, -2]] } },
    { name: 'The four corners of the largest city', in: { kiosks: [[-1000000000, -1000000000], [1000000000, 1000000000], [-1000000000, 1000000000], [1000000000, -1000000000]] } },
    { name: 'Only two corners, one above the other', in: { kiosks: [[-1000000000, 1000000000], [999999999, -999999999], [0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const m = n ? 1000000000 : 9
    return { kiosks: r.list(n ?? r.int(2, 7), () => [r.int(n ? -m : 0, m), r.int(n ? -m : 0, n ? m : 8)]) }
  },
  worst: (n) => ({ kiosks: range(0, n).map((i) => { const far = 900000000 - (n - i) * 1000; return i % 2 ? [far, 500 - i] : [-far, i - 500] }) }),
  approaches: [{ code: { js: `
function longestWalk(kiosks) {
  let left = Infinity, right = -Infinity;    // the box on the turned map   //@ start
  let low = Infinity, top = -Infinity;       //@ start
  for (const [x, y] of kiosks) {
    left = Math.min(left, x + y);            //@ across
    right = Math.max(right, x + y);          //@ across
    low = Math.min(low, y - x);              //@ up
    top = Math.max(top, y - x);              //@ up
  }
  return Math.max(right - left, top - low);  //@ end
}
` } }],
}
