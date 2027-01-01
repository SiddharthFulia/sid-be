// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'handshakes',
    takes: { shirts: { type: 'int[]', label: 'Shirt numbers', min: 0, max: 1000000, least: 1, upTo: 100000, most: 9 } },
    gives: 'long',
  },
  examples: [
    { in: { shirts: [7, 4, 7, 9, 7, 4, 7] }, out: 7, why: 'The four guests with the 7 shake hands 6 times, the two with the 4 once. The 9 has nobody to greet.' },
    { in: { shirts: [12, 12, 12] }, out: 3, why: 'First with second, first with third, second with third.' },
    { in: { shirts: [6, 3, 1, 8, 2] }, out: 0, why: 'All numbers are different, so nobody shakes hands.' },
    { in: { shirts: [2, 5, 2, 5, 2, 5] }, out: 6, why: 'Two groups of three guests, and each group has 3 handshakes.' },
  ],
  cases: [
    { name: 'A single guest', in: { shirts: [5] } },
    { name: 'Two equal guests', in: { shirts: [3, 3] } },
    { name: 'All the same', in: { shirts: [8, 8, 8, 8, 8] } },
    { name: 'Equal ones side by side', in: { shirts: [1, 1, 2, 2, 3, 3] } },
    { name: 'Equal ones far apart', in: { shirts: [6, 1, 2, 3, 4, 6] } },
    { name: 'The number 0', in: { shirts: [0, 5, 0, 0] } },
    { name: 'The largest number', in: { shirts: [1000000, 999999, 1000000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ shirts: r.ints(n, 1, n > 9 ? Math.max(6, n >> 3) : r.int(2, 5)) }),
  worst: (n) => ({ shirts: Array(n).fill(11) }),
  approaches: [{ code: { js: `
function handshakes(shirts) {
  const here = new Map();                   //@ begin
  let hands = 0;                            //@ begin
  for (const shirt of shirts) {
    const equal = here.get(shirt) ?? 0;     //@ greet
    hands += equal;                         //@ greet
    here.set(shirt, equal + 1);             //@ note
  }
  return hands;                             //@ end
}
` } }],
}
