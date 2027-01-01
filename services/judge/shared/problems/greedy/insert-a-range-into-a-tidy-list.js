// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'insertRange',
    takes: {
      closed: { type: 'int[][]', label: 'Closed so far', min: 0, max: 1000000, least: 0, upTo: 20000, most: 6 },
      added: { type: 'int[]', label: 'New stretch', min: 0, max: 1000000, least: 2, upTo: 2, most: 2 },
    },
    gives: 'int[][]',
    valid({ closed, added }) {
      const odd = [...closed, added].find((x) => x.length !== 2 || x[0] > x[1])
      if (odd) return `[${odd.join(', ')}] is no stretch. Write two numbers, the smaller one first.`
      const at = closed.findIndex((x, i) => i > 0 && x[0] <= closed[i - 1][1])
      if (at > 0) return `The list is not tidy: [${closed[at].join(', ')}] has to begin after ${closed[at - 1][1]}.`
    },
  },
  examples: [
    { in: { closed: [[1, 3], [6, 8], [10, 11], [14, 18]], added: [7, 12] }, out: [[1, 3], [6, 12], [14, 18]], why: '7 to 12 shares points with 6 to 8 and with 10 to 11. The three together reach from 6 to 12.' },
    { in: { closed: [[2, 9], [12, 15]], added: [4, 6] }, out: [[2, 9], [12, 15]], why: 'The new stretch lies inside 2 to 9, which was closed already. Nothing changes.' },
    { in: { closed: [[1, 2], [8, 9]], added: [4, 5] }, out: [[1, 2], [4, 5], [8, 9]], why: 'It touches nobody and goes in between.' },
    { in: { closed: [[0, 4], [7, 9]], added: [4, 7] }, out: [[0, 9]], why: 'It has the point 4 in common with one and the point 7 with the other.' },
  ],
  cases: [
    { name: 'Nothing closed so far', in: { closed: [], added: [3, 5] } },
    { name: 'Before all others', in: { closed: [[4, 6], [8, 9]], added: [0, 2] } },
    { name: 'After all others', in: { closed: [[1, 2], [4, 6]], added: [8, 12] } },
    { name: 'It covers everything', in: { closed: [[2, 3], [5, 7], [9, 10]], added: [0, 1000000] } },
    { name: 'Exactly one that is there', in: { closed: [[1, 2], [4, 6], [8, 9]], added: [4, 6] } },
    { name: 'A single point at an end', in: { closed: [[1, 4], [6, 8]], added: [4, 4] } },
    { name: 'One ends where the other begins', in: { closed: [[0, 2], [5, 9], [12, 13]], added: [9, 10] } },
    { name: 'A single point in a gap', in: { closed: [[1, 4], [6, 8]], added: [5, 5] } },
    { name: 'The last one reaches further', in: { closed: [[0, 1], [3, 5], [7, 20]], added: [4, 8] } },
    { name: 'It begins in one and ends in a gap', in: { closed: [[1, 5], [9, 11]], added: [3, 7] } },
    { name: 'Touches on both sides', in: { closed: [[0, 5], [999999, 1000000]], added: [5, 999999] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(0, 6)) {
    const closed = []
    let at = r.int(0, 3)
    for (let i = 0; i < n; i++) {
      const to = at + r.int(0, 5)
      closed.push([at, to])
      at = to + r.int(1, 4)
    }
    const from = r.int(0, at + 1)
    return { closed, added: [from, from + r.int(0, n > 6 ? 5000 : 9)] }
  },
  worst: (n) => ({ closed: range(0, n).map((i) => [9 * i, 9 * i + 4]), added: [3 * n, 6 * n] }),
  approaches: [{ code: { js: `
function insertRange(closed, added) {
  const result = [];
  let [from, to] = added;
  let i = 0;
  while (i < closed.length && closed[i][1] < from) {    //@ before
    result.push(closed[i]);                             //@ before
    i++;                                                //@ before
  }
  while (i < closed.length && closed[i][0] <= to) {     //@ touch
    from = Math.min(from, closed[i][0]);                //@ grow
    to = Math.max(to, closed[i][1]);                    //@ grow
    i++;                                                //@ grow
  }
  result.push([from, to]);                              //@ put
  while (i < closed.length) {                           //@ after
    result.push(closed[i]);                             //@ after
    i++;                                                //@ after
  }
  return result;                                        //@ end
}
` } }],
}
