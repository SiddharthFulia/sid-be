// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const untidy = (list) => list.some((r, i) => r.length !== 2 || r[0] >= r[1] || (i && r[0] <= list[i - 1][1]))
export default {
  level: 'medium',
  call: {
    name: 'timeForBoth',
    takes: {
      mira: { type: 'int[][]', label: 'Mira is free', min: 0, max: 1000000, least: 0, upTo: 20000, most: 4 },
      jon: { type: 'int[][]', label: 'Jon is free', min: 0, max: 1000000, least: 0, upTo: 20000, most: 4 },
    },
    gives: 'int[][]',
    valid: ({ mira, jon }) => (untidy(mira) ? 'Mira: write pairs from, to in the order of the day, with a pause between them.' : untidy(jon) ? 'Jon: write pairs from, to in the order of the day, with a pause between them.' : undefined),
  },
  examples: [
    { in: { mira: [[8, 10], [11, 15], [17, 20]], jon: [[9, 12], [13, 14], [15, 18]] }, out: [[9, 10], [11, 12], [13, 14], [17, 18]], why: 'Mira’s range from 11 to 15 meets two of Jon’s. At 15 she has to go just when he comes, so that gives nothing.' },
    { in: { mira: [[7, 19]], jon: [[8, 9], [12, 14], [18, 22]] }, out: [[8, 9], [12, 14], [18, 19]], why: 'Mira is free for so long that all three of Jon’s ranges fall into the same one of hers.' },
    { in: { mira: [[6, 9], [15, 16]], jon: [[9, 13], [17, 21]] }, out: [], why: 'At 9 one goes and the other comes. There is no hour in which both are free.' },
  ],
  cases: [
    { name: 'Neither is ever free', in: { mira: [], jon: [] } },
    { name: 'Jon is never free', in: { mira: [[3, 5], [8, 9]], jon: [] } },
    { name: 'The same calendar twice', in: { mira: [[2, 4], [6, 7], [9, 12]], jon: [[2, 4], [6, 7], [9, 12]] } },
    { name: 'One after the other', in: { mira: [[1, 2], [3, 4]], jon: [[5, 6], [7, 8]] } },
    { name: 'They always just miss each other', in: { mira: [[1, 3], [5, 7]], jon: [[3, 5], [7, 9]] } },
    { name: 'Both ranges end together', in: { mira: [[1, 6], [8, 10]], jon: [[4, 6], [9, 10]] } },
    { name: 'A short one inside a long one', in: { mira: [[4, 5], [6, 12]], jon: [[1, 10]] } },
    { name: 'One range holds all the others', in: { mira: [[2, 3], [5, 6], [8, 9]], jon: [[1, 10]] } },
    { name: 'The whole time and its two ends', in: { mira: [[0, 1000000]], jon: [[0, 1], [999999, 1000000]] } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const some = (k, step) => { let t = r.int(0, step); return Array.from({ length: k }, () => { const from = t, to = from + r.int(1, step + 2); t = to + r.int(1, step); return [from, to] }) }
    return n === undefined ? { mira: some(r.int(0, 4), 3), jon: some(r.int(0, 4), 3) } : { mira: some(n, 20), jon: some(n, 20) }
  },
  worst: (n) => ({ mira: range(0, n).map((i) => [6 * i, 6 * i + 4]), jon: range(0, n).map((i) => [6 * i + 3, 6 * i + 5]) }),
  approaches: [{ code: { js: `
function timeForBoth(mira, jon) {
  const both = [];
  let i = 0, j = 0;                                    //@ begin
  while (i < mira.length && j < jon.length) {
    const a = mira[i], b = jon[j];
    const start = Math.max(a[0], b[0]);                //@ share
    const end = Math.min(a[1], b[1]);                  //@ share
    if (start < end) both.push([start, end]);          //@ found
    if (a[1] < b[1]) i++;                              //@ mira
    else j++;                                          //@ jon
  }
  return both;                                         //@ end
}
` } }],
}
