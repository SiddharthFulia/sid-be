// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sumOf = (xs) => xs.reduce((s, x) => s + x, 0)
export default {
  level: 'medium',
  call: {
    name: 'waysToEnd',
    takes: {
      steps: { type: 'int[]', label: 'Numbers from the wheel', min: 0, max: 100, least: 1, upTo: 50, most: 6 },
      goal: { type: 'int', label: 'Field to end on', min: -5000, max: 5000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { steps: [1, 1, 2, 2], goal: 2 }, out: 3, why: 'The three ways are +1 +1 +2 −2, +1 +1 −2 +2 and −1 −1 +2 +2. The first two differ in which of the 2s goes forwards.' },
    { in: { steps: [2, 1], goal: 2 }, out: 0, why: 'The counter can end on 3, 1, −1 or −3, but never on 2.' },
    { in: { steps: [0, 3, 0], goal: 3 }, out: 4, why: 'The 3 has to go forwards. Each 0 can go in both directions, and that makes 2 · 2 ways.' },
  ],
  cases: [
    { name: 'One number, forwards', in: { steps: [5], goal: 5 } },
    { name: 'Odd sum, so no way', in: { steps: [1, 2, 1], goal: 1 } },
    { name: 'Only a zero', in: { steps: [0], goal: 0 } },
    { name: 'A zero among others', in: { steps: [2, 0, 1, 1], goal: 2 } },
    { name: 'Further than all together', in: { steps: [2, 3], goal: 9 } },
    { name: 'Just as far below 0', in: { steps: [2, 3], goal: -9 } },
    { name: 'Missed by one', in: { steps: [2, 2, 3], goal: 2 } },
    { name: 'Six times the same', in: { steps: [1, 1, 1, 1, 1, 1], goal: 2 } },
    { name: 'Back to the start', in: { steps: [3, 1, 2, 4], goal: 0 } },
    { name: 'The large one must go backwards', in: { steps: [2, 7, 3, 1], goal: -1 } },
  ],
  large: [18, 50],
  random: (r, n) => {
    const steps = r.ints(n ?? r.int(1, 5), 0, n ? 100 : r.pick([2, 4])), end = sumOf(steps.map((x) => (r.chance(0.6) ? x : -x)))
    return { steps, goal: n || r.chance(0.7) ? end : end + r.int(1, 2) }
  },
  worst: (n) => { const steps = upTo(n).map((i) => 100 - i); return { steps, goal: sumOf(steps) % 2 } },
  approaches: [{ code: { js: `
function waysToEnd(steps, goal) {
  const total = steps.reduce((sum, step) => sum + step, 0);
  if (Math.abs(goal) > total || (total + goal) % 2 === 1) return 0;   //@ none
  const forwards = (total + goal) / 2;           //@ half
  const ways = new Array(forwards + 1).fill(0);
  ways[0] = 1;                                   //@ begin
  for (const step of steps) {
    for (let s = forwards; s >= step; s--) {
      ways[s] += ways[s - step];                 //@ add
    }
  }
  return ways[forwards];                         //@ end
}
` } }],
}
