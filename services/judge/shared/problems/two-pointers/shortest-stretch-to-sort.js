// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inOrder = (xs) => [...xs].sort((a, b) => a - b)
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'stretchToSort',
    takes: { pipes: { type: 'int[]', label: 'Lengths of the pipes', min: 1, max: 1000000, least: 1, upTo: 100000, most: 9 } },
    gives: 'int[]',
  },
  examples: [
    { in: { pipes: [2, 4, 7, 9, 12, 5, 8, 10, 13] }, out: [2, 7], why: 'The order breaks only once, from 12 to 5. But the 5 belongs in front of the 7 and the 12 behind the 10, so six pipes have to come out.' },
    { in: { pipes: [3, 6, 9, 7, 2, 8, 10] }, out: [0, 5], why: 'The 2 belongs to the very front, so the stretch begins at place 0. The 9 belongs behind the 8, so it ends at place 5.' },
    { in: { pipes: [4, 4, 6, 5, 5, 8] }, out: [2, 4], why: 'Only the 6 has to move behind the two pipes of 5. The two pipes of 4 may stay side by side.' },
    { in: { pipes: [1, 5, 5, 11] }, out: [], why: 'No pipe is longer than the one after it, so the row is in order.' },
  ],
  cases: [
    { name: 'A single pipe', in: { pipes: [6] } },
    { name: 'All of the same length', in: { pipes: [3, 3, 3, 3] } },
    { name: 'The wrong way round', in: { pipes: [9, 7, 4, 2] } },
    { name: 'Two neighbours swapped', in: { pipes: [1, 3, 2, 5, 8] } },
    { name: 'The shortest one comes last', in: { pipes: [2, 5, 8, 6, 1] } },
    { name: 'The longest one comes first', in: { pipes: [9, 3, 7, 4, 8] } },
    { name: 'Two places far apart', in: { pipes: [2, 1, 4, 5, 6, 9, 8] } },
    { name: 'Equal ones at both borders', in: { pipes: [1, 4, 4, 7, 4, 7, 7] } },
    { name: 'One, two and three digits', in: { pipes: [9, 10, 100, 95, 101] } },
    { name: 'Shortest and longest length', in: { pipes: [1000000, 1] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 9)) {
    const pipes = inOrder(r.ints(n, 1, n > 9 ? 1000000 : r.pick([7, 20])))
    if (r.chance(n > 9 ? 0 : 0.2)) return { pipes: r.shuffle(pipes) }
    const from = r.int(0, Math.floor(n / 2)), to = r.int(from, n)
    return { pipes: [...pipes.slice(0, from), ...r.shuffle(pipes.slice(from, to)), ...pipes.slice(to)] }
  },
  worst: (n) => ({ pipes: range(0, n).map((i) => (i === 3 ? 4 * n : i === n - 3 ? 5 : 3 * i + 1)) }),
  approaches: [{ code: { js: `
function stretchToSort(pipes) {
  const n = pipes.length;
  let longest = pipes[0], last = -1;         //@ begin
  for (let i = 0; i < n; i++) {
    if (pipes[i] < longest) last = i;        //@ less
    else longest = pipes[i];                 //@ higher
  }
  if (last < 0) return [];                   //@ none
  let shortest = pipes[n - 1], first = last; //@ turn
  for (let i = n - 1; i >= 0; i--) {
    if (pipes[i] > shortest) first = i;      //@ more
    else shortest = pipes[i];                //@ lower
  }
  return [first, last];                      //@ end
}
` } }],
}
