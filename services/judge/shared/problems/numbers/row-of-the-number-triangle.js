// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysIntoSlots',
    takes: { n: { type: 'int', label: 'Rows of pegs', min: 0, max: 50, most: 5 } },
    gives: 'long[]',
  },
  examples: [
    { in: { n: 4 }, out: [1, 4, 6, 4, 1], why: 'Into the middle slot lead 6 ways: two bounces to the left and two to the right, in any order.' },
    { in: { n: 1 }, out: [1, 1], why: 'One peg, two slots. The ball goes left or right.' },
    { in: { n: 5 }, out: [1, 5, 10, 10, 5, 1], why: 'The 10 is 4 + 6, the two numbers above it. The row reads the same from both sides.' },
  ],
  cases: [
    { name: 'No pegs at all', in: { n: 0 } },
    { name: 'Two rows', in: { n: 2 } },
    { name: 'Three rows', in: { n: 3 } },
    { name: 'Six rows', in: { n: 6 } },
    { name: 'Seven rows', in: { n: 7 } },
    { name: 'Ten rows', in: { n: 10 } },
    { name: 'Fifteen rows', in: { n: 15 } },
    { name: 'Eighteen rows', in: { n: 18 } },
  ],
  large: [22, 50],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(0, 5) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function waysIntoSlots(n) {
  const row = [1];                           //@ begin
  for (let k = 0; k < n; k++) {
    const turned = row[k] * (n - k);         //@ turn
    row.push(turned / (k + 1));              //@ share
  }
  return row;                                //@ end
}
` } }],
}
