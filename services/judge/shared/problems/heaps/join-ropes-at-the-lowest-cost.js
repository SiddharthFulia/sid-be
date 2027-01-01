// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'joinCost',
    takes: { lengths: { type: 'int[]', label: 'Ropes', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { lengths: [4, 3, 8, 2, 6] }, out: 51, why: '2 + 3 = 5, then 4 + 5 = 9, then 6 + 8 = 14, and at last 9 + 14 = 23. The four joints cost 5 + 9 + 14 + 23 = 51.' },
    { in: { lengths: [10, 1, 1] }, out: 14, why: 'The two short ones first cost 2, then 2 + 10 = 12. Starting with the long one would cost 11 + 12 = 23.' },
    { in: { lengths: [5, 5, 5, 5] }, out: 40, why: 'Two pairs cost 10 each, and joining the pairs costs 20.' },
  ],
  cases: [
    { name: 'One rope', in: { lengths: [9] } },
    { name: 'Two ropes', in: { lengths: [3, 12] } },
    { name: 'One long rope and many short ones', in: { lengths: [50, 1, 2, 1, 2, 1] } },
    { name: 'Two pairs are better than one long rope', in: { lengths: [6, 7, 8, 9] } },
    { name: 'Each is as long as all shorter ones', in: { lengths: [16, 1, 8, 2, 4] } },
    { name: 'One, two and three digits', in: { lengths: [100, 9, 20, 11, 8] } },
    { name: 'The cost does not fit into 32 bits', in: { lengths: [1000000000, 999999999, 1000000000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 7)) => ({ lengths: r.ints(n, 1, n > 7 ? 1000000000 : r.pick([4, 9, 30])) }),
  worst: (n) => ({ lengths: range(0, n).map((i) => 1 + ((i * 7919) % 100003)) }),
  approaches: [{ code: { js: `
function joinCost(lengths) {
  const ropes = [...lengths].sort((a, b) => a - b);        //@ sort
  const joined = [];
  let i = 0, j = 0;
  let cost = 0;                                            //@ sort
  const shortest = () =>
    j === joined.length || (i < ropes.length && ropes[i] <= joined[j])   //@ take
      ? ropes[i++]                                         //@ old
      : joined[j++];                                       //@ new
  for (let round = 1; round < ropes.length; round++) {
    const length = shortest() + shortest();                //@ join
    cost += length;                                        //@ join
    joined.push(length);                                   //@ join
  }
  return cost;                                             //@ end
}
` } }],
}
