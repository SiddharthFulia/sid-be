// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['arrays'],
  call: {
    name: 'longestEven',
    takes: { log: { type: 'int[]', label: 'Log', min: 0, max: 1, least: 0, upTo: 100000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { log: [1, 0, 0, 1, 1, 1, 0, 1] }, out: 6, why: 'The entries at places 1 to 6 are 0, 0, 1, 1, 1, 0, three of each. All eight together hold five ones and only three zeros.' },
    { in: { log: [0, 1, 1, 1, 1, 0] }, out: 2, why: 'There are two zeros, but between them lie four ones. A stretch with both zeros has too many ones, so 0, 1 at the start is as good as it gets.' },
    { in: { log: [0, 0, 1, 1] }, out: 4, why: 'The whole log is even: two went out, then two came in.' },
    { in: { log: [1, 1, 1] }, out: 0, why: 'Nobody left. A stretch without a zero can never be even.' },
  ],
  cases: [
    { name: 'Empty log', in: { log: [] } },
    { name: 'One entry', in: { log: [0] } },
    { name: 'Two that differ', in: { log: [1, 0] } },
    { name: 'Only zeros', in: { log: [0, 0, 0, 0] } },
    { name: 'In turns, odd length', in: { log: [1, 0, 1, 0, 1] } },
    { name: 'Even at the very end', in: { log: [0, 0, 0, 0, 1, 1] } },
    { name: 'Two even parts that join', in: { log: [1, 1, 0, 0, 0, 1] } },
    { name: 'Many ones far from the zeros', in: { log: [0, 0, 1, 1, 1, 1, 1, 1, 1, 0] } },
    { name: 'Rises, falls, rises again', in: { log: [1, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 9)) => { const much = r.pick([0.3, 0.5, 0.5, 0.7]); return { log: r.list(n, () => (r.chance(much) ? 1 : 0)) } },
  worst: (n) => ({ log: Array.from({ length: n }, (_, i) => (i < n / 2 ? 1 : 0)) }),
  approaches: [{ code: { js: `
function longestEven(log) {
  const first = new Map([[0, 0]]);                   //@ begin
  let balance = 0, best = 0;                         //@ begin
  for (let i = 0; i < log.length; i++) {
    balance += log[i] === 1 ? 1 : -1;                //@ read
    if (!first.has(balance)) {
      first.set(balance, i + 1);                     //@ note
    } else if (i + 1 - first.get(balance) > best) {  //@ again
      best = i + 1 - first.get(balance);             //@ longer
    }
  }
  return best;                                       //@ end
}
` } }],
}
