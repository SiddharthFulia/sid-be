// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const span = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'keepOnce',
    takes: { visits: { type: 'int[]', label: 'Visits in order', min: 0, max: 1000000, least: 0, upTo: 100000, most: 10 } },
    gives: 'int[]',
    valid: ({ visits }) => (visits.some((x, i) => i && x < visits[i - 1]) ? 'Visits: write the numbers in rising order.' : undefined),
  },
  examples: [
    { in: { visits: [2, 2, 2, 5, 7, 7, 9, 9] }, out: [2, 5, 7, 9], why: 'Four different visitors came. Number 5 came once and stays as well.' },
    { in: { visits: [0, 0, 1] }, out: [0, 1], why: '0 is a number like any other.' },
    { in: { visits: [3, 4, 8] }, out: [3, 4, 8], why: 'Nobody came twice, so the list stays as it is.' },
  ],
  cases: [
    { name: 'No visits', in: { visits: [] } },
    { name: 'One visit', in: { visits: [6] } },
    { name: 'Always the same', in: { visits: [4, 4, 4, 4, 4] } },
    { name: 'Zeros first', in: { visits: [0, 0, 0, 3, 3] } },
    { name: 'A single one at the end', in: { visits: [1, 1, 2, 2, 8] } },
    { name: 'Repeats at the end only', in: { visits: [1, 5, 6, 6, 6] } },
    { name: 'Smallest and largest number', in: { visits: [0, 1000000, 1000000] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ visits: r.ints(n, 0, n > 10 ? n : r.pick([2, 5, 12])).sort((a, b) => a - b) }),
  worst: (n) => ({ visits: span(0, n).map((i) => i >> 1) }),
  approaches: [{ code: { js: `
function keepOnce(visits) {
  let size = 0;                                          //@ start
  for (const number of visits) {
    if (size === 0 || number !== visits[size - 1]) {     //@ same write
      visits[size] = number;                             //@ write
      size++;                                            //@ write
    }
  }
  visits.length = size;                                  //@ cut
  return visits;                                         //@ cut
}
` } }],
}
