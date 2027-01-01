// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'sortStack',
    takes: { crates: { type: 'int[]', label: 'Crates, the top one last', min: 1, max: 1000, least: 0, upTo: 1000, most: 6 } },
    gives: 'int[]',
  },
  examples: [
    { in: { crates: [4, 9, 2, 7, 5] }, out: [9, 7, 5, 4, 2], why: 'The heaviest crate, 9, lies at the bottom, and the lightest, 2, is on top.' },
    { in: { crates: [3, 8, 8, 1] }, out: [8, 8, 3, 1], why: 'Equal crates may lie on each other. Both 8 stay.' },
    { in: { crates: [20, 100, 9] }, out: [100, 20, 9], why: 'Weights are numbers. Compared as words, 9 would count as more than 20 and 100 and lie at the bottom.' },
    { in: { crates: [6, 5, 2] }, out: [6, 5, 2], why: 'This stack is in order already, so nothing changes. And yet the second way below needs the most moves for such a stack.' },
  ],
  cases: [
    { name: 'No crate', in: { crates: [] } },
    { name: 'One crate', in: { crates: [7] } },
    { name: 'Heaviest on top', in: { crates: [1, 2, 3, 4, 5] } },
    { name: 'In order already', in: { crates: [9, 7, 5, 3, 1] } },
    { name: 'All of the same weight', in: { crates: [4, 4, 4, 4] } },
    { name: 'The heaviest stands at the bottom', in: { crates: [9, 1, 5, 3] } },
    { name: 'Several must make room for one', in: { crates: [8, 1, 2, 3] } },
    { name: 'One, two and three digits', in: { crates: [1000, 9, 10, 100, 99, 1] } },
  ],
  large: [200, 1000],
  random: (r, n = r.int(0, 6)) => ({ crates: r.ints(n, 1, n > 6 ? 1000 : r.pick([5, 12, 120])) }),
  worst: (n) => ({ crates: Array.from({ length: n }, (_, i) => Math.max(1, 1000 - i)) }),
  approaches: [{ code: { js: `
function sortStack(crates) {
  const first = [...crates], second = [];      //@ begin
  while (first.length > 0) {
    const crate = first.pop();                 //@ take
    while (second.length > 0 && second.at(-1) < crate) {   //@ back
      first.push(second.pop());                //@ back
    }
    second.push(crate);                        //@ put
  }
  return second;                               //@ end
}
` } }],
}
