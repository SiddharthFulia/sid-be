// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['dp-grids'],
  call: {
    name: 'bestLead',
    takes: { values: { type: 'int[]', label: 'Values of the books', min: 1, max: 1000000, least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { values: [3, 9, 1, 2] }, out: 7, why: 'He takes the 2. Whether his brother then takes 3 or 1, the 9 is free. That makes 11 against 4.' },
    { in: { values: [2, 7, 3] }, out: -2, why: 'After his first book the 7 stands at an end, and his brother takes it. The best he can get is 3 + 2 = 5 against 7.' },
    { in: { values: [6] }, out: 6, why: 'One book, and it is his.' },
  ],
  cases: [
    { name: 'Two books', in: { values: [4, 11] } },
    { name: 'All worth the same, odd', in: { values: [5, 5, 5, 5, 5] } },
    { name: 'All worth the same, even', in: { values: [5, 5, 5, 5] } },
    { name: 'One treasure in the middle', in: { values: [1, 1, 90, 1, 1] } },
    { name: 'The same books, one more', in: { values: [1, 1, 90, 1, 1, 1] } },
    { name: 'Rising values', in: { values: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'High and low in turn', in: { values: [8, 1, 9, 2, 7, 1, 8, 3] } },
    { name: 'The largest values', in: { values: [1000000, 1, 1000000, 1000000] } },
    { name: 'Eleven books', in: { values: [12, 40, 7, 25, 31, 3, 18, 44, 9, 27, 16] } },
  ],
  large: [1000],
  random: (r, n) => ({ values: n ? r.ints(n, 1, 1000000) : r.ints(r.int(1, 6), 1, 12) }),
  worst: (n) => ({ values: upTo(n).map((i) => (i * 37) % 101 + 1) }),
  approaches: [{ code: { js: `
function bestLead(values) {
  const n = values.length;
  const lead = [...values];                            //@ begin
  for (let i = n - 2; i >= 0; i--) {                   //@ round
    for (let j = i + 1; j < n; j++) {
      const left = values[i] - lead[j];                //@ left
      const right = values[j] - lead[j - 1];           //@ right
      lead[j] = Math.max(left, right);                 //@ best
    }
  }
  return lead[n - 1];                                  //@ end
}
` } }],
}
