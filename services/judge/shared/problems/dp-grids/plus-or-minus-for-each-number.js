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
  hidden: [
    { name: 'One number, forwards', in: { steps: [5], goal: 5 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Odd sum, so no way', in: { steps: [1, 2, 1], goal: 1 }, breaks: 'Code that rounds the half when the sum is odd.', catches: ['Rounds the half when the sum is odd'] },
    { name: 'Only a zero', in: { steps: [0], goal: 0 }, breaks: 'Code that counts a zero forwards and backwards as one way.', catches: ['Counts a zero forwards and backwards as one way'] },
    { name: 'A zero among others', in: { steps: [2, 0, 1, 1], goal: 2 }, breaks: 'Code that goes from left to right and picks a number twice, or that counts a zero forwards and backwards as one way.', catches: ['Counts a zero forwards and backwards as one way', 'Goes from left to right and picks a number twice'] },
    { name: 'Further than all together', in: { steps: [2, 3], goal: 9 }, breaks: 'A table that reaches as far as all steps together, and is read at a place beyond its end.' },
    { name: 'Just as far below 0', in: { steps: [2, 3], goal: -9 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Missed by one', in: { steps: [2, 2, 3], goal: 2 }, breaks: 'Code that rounds the half when the sum is odd.', catches: ['Rounds the half when the sum is odd'] },
    { name: 'Six times the same', in: { steps: [1, 1, 1, 1, 1, 1], goal: 2 }, breaks: 'Code that drops all ways that go below field 0.', catches: ['Goes from left to right and picks a number twice', 'Drops all ways that go below field 0'] },
    { name: 'Back to the start', in: { steps: [3, 1, 2, 4], goal: 0 }, breaks: 'Code that drops all ways that go below field 0, or that goes from left to right and picks a number twice.', catches: ['Goes from left to right and picks a number twice', 'Drops all ways that go below field 0'] },
    { name: 'The large one must go backwards', in: { steps: [2, 7, 3, 1], goal: -1 }, breaks: 'Code that drops all ways that go below field 0, or that goes from left to right and picks a number twice.', catches: ['Goes from left to right and picks a number twice', 'Drops all ways that go below field 0'] },
    { name: 'Random, size 50', size: 50, make: 'random', breaks: 'Ways that are right but too slow. “Try both directions for each number” runs out of time here.', catches: ['both-directions-each-time', 'Goes from left to right and picks a number twice', 'Drops all ways that go below field 0'] },
    { name: 'Hardest, size 50', size: 50, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try both directions for each number” runs out of time here.', catches: ['both-directions-each-time', 'Goes from left to right and picks a number twice', 'Drops all ways that go below field 0'] },
    { name: 'Largest size, all forwards', size: 50, make: (r, n) => ({ steps: Array(n).fill(100), goal: 100 * n }), breaks: 'A table that is one place too short. Only one way leads to the last field, and it leads forwards all the time.', catches: ['both-directions-each-time'] },
    { name: 'Largest size, all backwards', size: 50, make: (r, n) => ({ steps: Array(n).fill(100), goal: -100 * n }), breaks: 'A table without room for the fields below 0, or one that begins a place too late.', catches: ['both-directions-each-time'] },
  ],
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
