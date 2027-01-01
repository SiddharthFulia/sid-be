// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ones = (x) => [...x.toString(2)].filter((d) => d === '1').length
export default {
  level: 'medium',
  sections: ['bits'],
  call: {
    name: 'fieldsOfDisc',
    takes: { n: { type: 'int', label: 'Marks on a field', min: 1, max: 16, most: 4 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 3 }, out: [0, 1, 3, 2, 6, 7, 5, 4], why: 'In base two: 000, 001, 011, 010, 110, 111, 101, 100. From one to the next a single digit changes, and from 100 back to 000 as well.' },
    { in: { n: 2 }, out: [0, 1, 3, 2], why: '00, 01, 11, 10. The other way round, 0, 2, 3, 1 is right too.' },
    { in: { n: 1 }, out: [0, 1], why: 'Two fields, one white and one black.' },
  ],
  cases: [
    { name: 'Four marks, 16 fields', in: { n: 4 } },
    { name: 'Five marks, 32 fields', in: { n: 5 } },
    { name: 'Six marks, 64 fields', in: { n: 6 } },
  ],
  large: [16],
  same: (got, want, { n }) => {
    if (!Array.isArray(got) || got.length !== 2 ** n || got[0] !== 0 || new Set(got).size !== got.length) return false
    return got.every((x, i) => Number.isInteger(x) && x >= 0 && x < 2 ** n && ones(x ^ got[(i + 1) % got.length]) === 1)
  },
  random: (r, n = r.int(1, 4)) => ({ n }),
  approaches: [{ code: { js: `
function fieldsOfDisc(n) {
  const order = [];
  for (let i = 0; i < 1 << n; i++) {                    //@ begin
    order.push(i ^ (i >> 1));                           //@ begin place
  }
  return order;                                         //@ end
}
` } }],
}
