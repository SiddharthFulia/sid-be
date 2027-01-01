// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sliding-window'],
  call: {
    name: 'calmPair',
    takes: {
      levels: { type: 'int[]', label: 'Heights of the water', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Places apart, k', min: 1, max: 100000 },
      d: { type: 'int', label: 'Difference, d', min: 0, max: 1000000000 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { levels: [4, 12, 7, -2, 3, 16, -4], k: 3, d: 2 }, out: true, why: '-2 and -4 differ by 2 and stand 3 places apart. Both are just allowed. 4 and 3 are closer in value, but 4 places apart.' },
    { in: { levels: [-2, 2, 5, -2], k: 2, d: 2 }, out: false, why: 'The two -2 are equal but 3 places apart. All others differ by 3 or more.' },
    { in: { levels: [7, -7, 7], k: 2, d: 0 }, out: true, why: 'With d = 0 only equal heights count. The first and the last 7 are 2 places apart.' },
    { in: { levels: [10, 14, 3], k: 5, d: 3 }, out: false, why: 'All three are close enough in place. But the smallest difference is 4.' },
  ],
  cases: [
    { name: 'One height', in: { levels: [5], k: 1, d: 3 } },
    { name: 'Neighbours, just close enough', in: { levels: [3, 6], k: 1, d: 3 } },
    { name: 'Neighbours, just too different', in: { levels: [-2, 2], k: 1, d: 3 } },
    { name: 'Two below zero, one above', in: { levels: [-2, 2, -1], k: 2, d: 2 } },
    { name: 'On both sides of zero, too far', in: { levels: [-3, 3, 40, -3], k: 2, d: 5 } },
    { name: 'Deep below the mark', in: { levels: [-10, -20, -11, -30], k: 2, d: 1 } },
    { name: 'One place too far', in: { levels: [8, 1, 20, 8], k: 2, d: 1 } },
    { name: 'An old height leaves, a new one matches', in: { levels: [5, 30, 60, 5, 90, 6], k: 2, d: 1 } },
    { name: 'The largest numbers', in: { levels: [1000000000, -1000000000, 0], k: 100000, d: 999999999 } },
    { name: 'Everything is close', in: { levels: [-1000000000, 0], k: 1, d: 1000000000 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 9)) {
    if (n <= 9) return { levels: r.ints(n, -14, 14), k: r.int(1, 4), d: r.int(0, 3) }
    // All at least d + 1 apart, but for one pair near the end
    const wide = r.int(5000, 9999), levels = r.shuffle(range(0, n)).map((x) => (x - (n >> 1)) * wide - 3), k = n >> 3, at = n - r.int(1, 9)
    levels[at] = levels[at - k] + wide - 1
    return { levels, k, d: wide - 1 }
  },
  worst: (n) => ({ levels: range(0, n).map((i) => (i % 2 ? -i : i) * 3), k: Math.min(n, 20000), d: 2 }),
  approaches: [{ code: { js: `
function calmPair(levels, k, d) {
  const boxOf = (level) => Math.floor(level / (d + 1));
  const boxes = new Map();                             //@ begin
  for (let i = 0; i < levels.length; i++) {
    const level = levels[i];
    if (i > k) {
      boxes.delete(boxOf(levels[i - k - 1]));          //@ drop
    }
    const box = boxOf(level);                          //@ look
    for (let near = box - 1; near <= box + 1; near++) {   //@ look
      if (boxes.has(near) && Math.abs(boxes.get(near) - level) <= d) {   //@ near
        return true;                                   //@ yes
      }
    }
    boxes.set(box, level);                             //@ put
  }
  return false;                                        //@ no
}
` } }],
}
