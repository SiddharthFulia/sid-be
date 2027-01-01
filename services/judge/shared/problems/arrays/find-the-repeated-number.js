// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['two-pointers', 'linked-lists'],
  call: {
    name: 'doubleKey',
    takes: { keys: { type: 'int[]', label: 'Numbers on the keys', min: 1, max: 99999, least: 2, upTo: 100000, most: 8, stays: true } },
    gives: 'int',
    valid({ keys }) {
      const n = keys.length - 1, far = keys.find((x) => x > n)
      if (far !== undefined) return `Numbers on the keys: with ${n + 1} keys only 1 to ${n} are allowed, not ${far}.`
      const seen = new Set(), twice = new Set()
      for (const x of keys) (seen.has(x) ? twice : seen).add(x)
      if (twice.size !== 1) return `Numbers on the keys: exactly one number has to occur more than once, here ${twice.size} do.`
    },
  },
  examples: [
    { in: { keys: [3, 6, 4, 1, 5, 2, 4] }, out: 4, why: '7 keys for the lockers 1 to 6. The 4 hangs at place 2 and at place 6, all others are there once.' },
    { in: { keys: [2, 5, 2, 1, 2, 3] }, out: 2, why: 'The 2 is there three times. In return locker 4 has no key.' },
    { in: { keys: [1, 1] }, out: 1, why: 'Two keys, but only the number 1 to choose from.' },
  ],
  cases: [
    { name: 'Every key the same', in: { keys: [2, 2, 2, 2] } },
    { name: 'In order, the last one double', in: { keys: [1, 2, 3, 4, 4] } },
    { name: 'In order, the first one double', in: { keys: [1, 1, 2, 3, 4] } },
    { name: 'The largest number is double', in: { keys: [5, 1, 4, 5, 2, 3] } },
    { name: 'Far apart', in: { keys: [3, 5, 1, 2, 4, 6, 3] } },
    { name: 'Three times, two lockers without a key', in: { keys: [5, 3, 5, 1, 5, 6, 7, 4] } },
    { name: 'The double one leads to itself', in: { keys: [4, 3, 1, 2, 4] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(2, 8)) {
    const m = n - 1, twice = r.int(1, m), copies = r.chance(0.6) ? 2 : r.int(2, Math.min(n, n > 8 ? n >> 2 : n))
    const others = r.shuffle(range(1, m + 1).filter((x) => x !== twice)).slice(0, n - copies)
    return { keys: r.shuffle([...others, ...Array(copies).fill(twice)]) }
  },
  worst: (n) => ({ keys: [...range(1, n), n - 1] }),
  approaches: [{ code: { js: `
function doubleKey(keys) {
  let slow = keys[0];            //@ begin
  let fast = keys[keys[0]];      //@ begin
  while (slow !== fast) {
    slow = keys[slow];           //@ chase
    fast = keys[keys[fast]];     //@ chase
  }

  slow = 0;                      //@ back
  while (slow !== fast) {
    slow = keys[slow];           //@ single
    fast = keys[fast];           //@ single
  }
  return slow;                   //@ door
}
` } }],
}
