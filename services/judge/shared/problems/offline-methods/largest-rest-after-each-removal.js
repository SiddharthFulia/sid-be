// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['arrays', 'graph-search'],
  call: {
    name: 'strongestPart',
    takes: {
      power: { type: 'int[]', label: 'Power of each panel', min: 1, max: 1000000000, least: 1, upTo: 150000, most: 9 },
      failures: { type: 'int[]', label: 'Places, in the order of failure', min: 0, max: 149999, least: 1, upTo: 150000, most: 9 },
    },
    gives: 'long[]',
    valid({ power, failures }) {
      const far = failures.find((i) => i >= power.length)
      if (far !== undefined) return `Failures: there is no panel ${far}. The last one is ${power.length - 1}.`
      if (new Set(failures).size < failures.length) return 'Failures: a panel breaks only once.'
    },
  },
  examples: [
    { in: { power: [4, 2, 7, 1, 5, 3, 8], failures: [3, 5, 2, 0, 6] }, out: [16, 13, 8, 8, 5], why: 'Without panel 3 the parts give 4 + 2 + 7 = 13 and 5 + 3 + 8 = 16. Then panel 5 breaks, and 13 is the best. After panel 2 the parts give 6, 5 and 8, and after panel 0 they give 2, 5 and 8. At the end panels 1 and 4 are left.' },
    { in: { power: [8, 8], failures: [1, 0] }, out: [8, 0], why: 'After the second failure nothing works.' },
  ],
  hidden: [
    { name: 'The only panel', in: { power: [3], failures: [0] }, breaks: 'Writing down the strongest part before the panel is gone. After the failure nothing is left, so the answer is 0.' },
    { name: 'The strongest one goes first', in: { power: [2, 8, 1], failures: [1, 0, 2] }, breaks: 'Collecting the answers backwards and returning them like that. The first failure leaves 2 watts, and the last one leaves 0.', catches: ['Returns the answers from last to first'] },
    { name: 'Another part takes over', in: { power: [5, 1, 9, 1], failures: [1, 2] }, breaks: 'Looking only at the two halves of the part that breaks. After panel 2 the best one is the 5 at the other end.', catches: ['Looks only at the two halves'] },
    { name: 'Broken on both sides', in: { power: [2, 6, 3, 9], failures: [1, 2, 3, 0] }, breaks: 'Joining a panel that comes back with both neighbours, although they are still broken at this time.', catches: ['Joins with panels that are still broken'] },
    { name: 'Most of them never break', in: { power: [3, 4, 5, 2, 6], failures: [2] }, breaks: 'Beginning at the end with an empty roof. Four panels never break, and they work from the first step backwards.', catches: ['Begins with an empty roof'] },
    { name: 'Short but strong', in: { power: [1, 1, 1, 5, 20], failures: [3] }, breaks: 'Taking the part with the most panels. Here three panels give 3 watts, and a single one gives 20.', catches: ['Takes the longest part'] },
    { name: 'Strong at the edge', in: { power: [50, 1, 2, 3, 4], failures: [1, 3] }, breaks: 'Counting panels instead of watts. Panel 0 stands alone after the first failure and is stronger than the three others together.', catches: ['Takes the longest part'] },
    { name: 'Three billion watts', in: { power: [1000000000, 1000000000, 1000000000, 7], failures: [3, 0] }, breaks: 'Adding up in 32 bits. Three panels with a billion each are already too much.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, from left to right', size: 150000, make: (r, n) => ({ power: r.ints(n, 1, 10000000), failures: range(0, n) }), want: ({ power }) => { const out = []; let rest = 0; for (let i = power.length - 1; i >= 0; i--) { out.push(rest); rest += power[i] } return out.reverse() }, breaks: 'A walk over the roof after each failure. All 150,000 panels break, and the long rest is added up again each time.', catches: ['walk-over-the-roof', 'Adds up in 32 bits'] },
    { name: 'Largest size, every second one', size: 150000, make: (r, n) => ({ power: Array(n).fill(1000000000), failures: r.shuffle(range(0, n).filter((i) => i % 2)) }), breaks: 'Beginning at the end with an empty roof. Half of the panels never break, and each of them stands alone in the end.', catches: ['walk-over-the-roof', 'Begins with an empty roof'] },
    { name: 'Largest size, by chance', size: 150000, make: 'random', breaks: 'A walk over the roof after each failure. Some panels break early, some late, and the strongest part is somewhere else each time.', catches: ['walk-over-the-roof', 'Joins with panels that are still broken'] },
  ],
  random(r, size) {
    const n = size ?? r.int(1, 9), top = size ? 1000000000 : 9, all = r.shuffle(range(0, n))
    return { power: r.ints(n, 1, top), failures: all.slice(0, size ? n : r.int(1, n)) }
  },
  worst: (n) => ({ power: range(0, n).map((i) => 1 + ((i * 7919) % 1000003)), failures: range(0, n).map((i) => (i % 2 ? n - 1 - (i >> 1) : i >> 1)) }),
  approaches: [{ code: { js: `
function strongestPart(power, failures) {
  const n = power.length, before = [0], other = new Array(n).fill(-1);  //@ begin
  for (const watts of power) before.push(before[before.length - 1] + watts);  //@ begin
  let best = 0;                                       //@ begin
  const put = (i) => {
    const first = i > 0 && other[i - 1] >= 0 ? other[i - 1] : i;     //@ back
    const last = i < n - 1 && other[i + 1] >= 0 ? other[i + 1] : i;  //@ back
    other[i] = i;                                     //@ ends
    other[first] = last;                              //@ ends
    other[last] = first;                              //@ ends
    best = Math.max(best, before[last + 1] - before[first]);  //@ best
  };
  const broken = new Set(failures), answers = new Array(failures.length).fill(0);  //@ begin
  for (let i = 0; i < n; i++) if (!broken.has(i)) put(i);  //@ begin
  for (let k = failures.length - 1; k >= 0; k--) {
    answers[k] = best;                                //@ note
    put(failures[k]);                                 //@ back
  }
  return answers;                                     //@ end
}
` } }],
}
