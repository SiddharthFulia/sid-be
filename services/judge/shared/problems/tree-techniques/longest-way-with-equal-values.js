// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const built = (r, n, back, warmth) => { const before = [], warm = []; for (let i = 0; i < n; i++) { before.push(i ? back(i) : -1); warm.push(warmth(i, before[i], warm)) } return { before, warm } }
export default {
  level: 'medium',
  sections: ['binary-trees'],
  call: {
    name: 'longestFlight',
    takes: {
      before: { type: 'int[]', label: 'Door to hall', min: -1, max: 99998, least: 1, upTo: 100000, most: 9 },
      warm: { type: 'int[]', label: 'Degrees in each hall', min: 0, max: 50, least: 1, upTo: 100000, most: 9 },
    },
    gives: 'int',
    valid({ before, warm }) {
      if (before[0] !== -1) return 'Hall 0 is the entrance, so its entry is -1.'
      const odd = before.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The door of hall ${odd} has to lead to one with a smaller number, 0 to ${odd - 1}.`
      return warm.length !== before.length ? `There are ${before.length} halls, so ${before.length} temperatures are needed.` : undefined
    },
  },
  examples: [
    { in: { before: [-1, 0, 1, 1, 2, 1, 0, 6, 7], warm: [20, 24, 24, 24, 24, 21, 20, 20, 24] }, out: 3, why: 'The best flight is 4, 2, 1, 3, always at 24 degrees. It goes through 3 doors and turns in hall 1. Hall 8 has 24 degrees too, but the way there leads through cooler halls.' },
    { in: { before: [-1, 0, 0, 2], warm: [19, 22, 18, 19] }, out: 0, why: 'Behind every door the temperature is another one. That halls 0 and 3 are equally warm is of no use, because 2 lies in between.' },
    { in: { before: [-1, 0, 0, 0], warm: [25, 25, 25, 25] }, out: 2, why: 'From one hall through the entrance to another one. Visiting the third as well would need hall 0 twice.' },
  ],
  hidden: [
    { name: 'Only the entrance', in: { before: [-1], warm: [50] }, breaks: 'Counting halls and not doors. In one hall there is no door to fly through.', catches: ['Counts halls and not doors'] },
    { name: 'Up and down again', in: { before: [-1, 0, 0, 1, 2], warm: [7, 7, 7, 7, 7] }, breaks: 'Looking only at ways that lead straight away from the entrance. The best flight turns in hall 0.', catches: ['Only flies straight away from the entrance'] },
    { name: 'Three ways from one hall', in: { before: [-1, 0, 1, 1, 1], warm: [9, 9, 9, 9, 9] }, breaks: 'Handing on both ways of a hall together. Then hall 0 makes a flight that visits hall 1 and comes back to it.', catches: ['Hands on both ways at once'] },
    { name: 'Far from the entrance', in: { before: [-1, 0, 1, 2, 2], warm: [3, 5, 8, 8, 8] }, breaks: 'Looking only at flights through the entrance. Nothing is as warm as hall 0 here.', catches: ['Only looks at flights through the entrance'] },
    { name: 'Another temperature in between', in: { before: [-1, 0, 1, 2, 3], warm: [6, 6, 4, 6, 6] }, breaks: 'Handing on a way through a door with another temperature behind it. Then the halls before and behind hall 2 are joined.', catches: ['Carries a way through other temperatures'] },
    { name: 'The same everywhere, apart', in: { before: [-1, 0, 1, 0, 3], warm: [0, 1, 0, 1, 0] }, breaks: 'Counting how often a temperature occurs. Three halls have 0 degrees, but no door joins two of them.', catches: ['Counts how often a temperature occurs'] },
    { name: 'Five hundred by chance', size: 500, make: (r, n) => built(r, n, (i) => r.int(Math.max(0, i - 5), i - 1), () => r.int(20, 21)), breaks: 'Every one of these slips once more, in a greenhouse with many small patches of two temperatures.', catches: ['Counts halls and not doors', 'Hands on both ways at once', 'Only flies straight away from the entrance', 'Only looks at flights through the entrance', 'Carries a way through other temperatures'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => built(r, n, (i) => i - 1, () => 22), want: ({ before }) => before.length - 1, breaks: 'A function that calls itself from hall to hall, 100,000 calls deep. Or a search from each hall through all others.', catches: ['search-from-each-hall'] },
    { name: 'Largest size, two long wings', size: 100000, make: (r, n) => built(r, n, (i) => Math.max(0, i - 2), () => 18), want: ({ before }) => before.length - 1, breaks: 'Searching anew from each hall. And the longest flight turns at the entrance, from the end of one wing to the end of the other.', catches: ['search-from-each-hall', 'Only flies straight away from the entrance'] },
    { name: 'Largest size, all at the entrance', size: 100000, make: (r, n) => built(r, n, () => 0, () => 30), want: () => 2, breaks: 'Comparing every two ways that meet in a hall. There are 99,999 of them, and only the two longest count.', catches: ['search-from-each-hall', 'Only flies straight away from the entrance'] },
    { name: 'Largest size, patches by chance', size: 100000, make: (r, n) => built(r, n, (i) => r.int(Math.max(0, i - 40), i - 1), (i, p, warm) => (i && r.chance(0.8) ? warm[p] : r.int(0, 50))), breaks: 'A patch that is left too early or joined with the next one.', catches: ['Carries a way through other temperatures'] },
  ],
  random(r, n = r.int(1, 9)) {
    const near = r.chance(0.5), most = r.int(0, 2)
    return built(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), () => 20 + r.int(0, most))
  },
  worst: (n) => ({ before: range(-1, n - 1), warm: Array(n).fill(20) }),
  approaches: [{ code: { js: `
function longestFlight(before, warm) {
  const arm = before.map(() => 0);
  let best = 0;                                   //@ begin
  for (let i = before.length - 1; i > 0; i--) {
    const p = before[i];
    if (warm[i] === warm[p]) {                    //@ look
      const offer = arm[i] + 1;
      best = Math.max(best, arm[p] + offer);      //@ join
      arm[p] = Math.max(arm[p], offer);           //@ keep
    }
  }
  return best;                                    //@ end
}
` } }],
}
