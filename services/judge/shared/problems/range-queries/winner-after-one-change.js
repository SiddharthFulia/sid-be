// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const powerBelow = (n) => 2 ** Math.floor(Math.log2(n))
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'easy',
  call: {
    name: 'cupWinners',
    takes: {
      strength: { type: 'int[]', label: 'Strength of each robot', min: 0, max: 999, least: 1, upTo: 65536, most: 8 },
      changes: { type: 'int[][]', label: 'Changes: robot, new strength', min: 0, max: 65535, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ strength, changes }) {
      const n = strength.length
      if (powerBelow(n) !== n) return 'The number of robots has to be a power of two: 1, 2, 4, 8 and so on.'
      if (changes.some((c) => c.length !== 2)) return 'Each change has two numbers: a robot and its new strength.'
      if (changes.some((c) => c[0] >= n)) return `A change names a robot that is not there. The last one is ${n - 1}.`
      if (changes.some((c) => c[1] > 999)) return 'A strength goes from 0 to 999.'
      return undefined
    },
  },
  examples: [
    { in: { strength: [5, 8, 3, 8, 6, 2, 7, 4], changes: [[4, 9], [4, 6], [1, 1], [6, 8]] }, out: [4, 1, 3, 3], why: 'With 9 robot 4 beats all. Back at 6 it does not, and of the two with 8 robot 1 goes on. Then 1 gets weak and 3 wins. At the end 3 and 6 both have 8.' },
    { in: { strength: [2, 7, 7, 1], changes: [[0, 7], [0, 3], [3, 50]] }, out: [0, 1, 3], why: 'Three robots with 7: the smallest number wins, first robot 0, then robot 1.' },
    { in: { strength: [12, 20], changes: [[1, 12], [0, 11]] }, out: [0, 1], why: 'In the tie robot 0 goes on. Then it loses one point, and the changes before still count.' },
  ],
  cases: [
    { name: 'A single robot', in: { strength: [5], changes: [[0, 0], [0, 7]] } },
    { name: 'The champion gets weaker', in: { strength: [1, 9, 4, 6], changes: [[1, 5], [1, 0]] } },
    { name: 'The champion gets weaker but still wins', in: { strength: [1, 90, 4, 6], changes: [[1, 50], [1, 7]] } },
    { name: 'A change that changes nothing', in: { strength: [3, 3, 3, 3], changes: [[2, 3], [3, 1]] } },
    { name: 'All equal, then each one weaker', in: { strength: [6, 6, 6, 6], changes: [[0, 5], [1, 5], [2, 5], [3, 5]] } },
    { name: 'The same robot every evening', in: { strength: [4, 8, 2, 7, 5, 1, 3, 6], changes: [[5, 9], [5, 8], [5, 7], [5, 100]] } },
    { name: 'Sixteen robots', in: { strength: range(0, 16).map((i) => (i * 7) % 16), changes: [[7, 0], [14, 0], [5, 0], [12, 99], [0, 99]] } },
    { name: 'A single change', in: { strength: [3, 8], changes: [[0, 9]] } },
  ],
  large: [1024, 65536],
  random(r, size) {
    const small = size === undefined, n = small ? r.pick([1, 2, 4, 8, 8]) : powerBelow(size), top = small ? 9 : 999
    return { strength: r.ints(n, 0, top), changes: r.list(small ? r.int(1, 5) : Math.min(size, 50000), () => [r.int(0, n - 1), r.int(0, top)]) }
  },
  worst(size) {
    const n = powerBelow(size)
    return { strength: range(0, n).map((i) => (i * 37) % 900), changes: range(0, Math.min(size, 50000)).map((j) => [(j * 61) % n, j % 2 ? 999 - (j % 50) : j % 7]) }
  },
  approaches: [{ code: { js: `
function cupWinners(strength, changes) {
  const power = [...strength], n = power.length, win = Array(2 * n).fill(0);
  for (let i = 0; i < n; i++) win[n + i] = i; //@ begin

  function game(i) {
    const a = win[2 * i], b = win[2 * i + 1];
    win[i] = power[b] > power[a] ? b : a;     //@ game
  }
  for (let i = n - 1; i > 0; i--) game(i);    //@ first

  return changes.map(([robot, value]) => {
    power[robot] = value;                     //@ change
    for (let i = (n + robot) >> 1; i >= 1; i >>= 1) game(i);   //@ up
    return win[1];                            //@ winner
  });
}
` } }],
}
