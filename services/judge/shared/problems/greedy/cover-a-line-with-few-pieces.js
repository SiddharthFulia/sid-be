// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'fewestShifts',
    takes: {
      shifts: { type: 'int[][]', label: 'Shifts', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 },
      until: { type: 'int', label: 'Until', min: 1, max: 1000000, most: 60 },
    },
    gives: 'int',
    valid({ shifts }) {
      const odd = shifts.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no shift. Write two numbers, the smaller one first.`
    },
  },
  examples: [
    { in: { shifts: [[2, 8], [0, 3], [4, 5], [0, 1], [3, 10], [10, 11], [8, 13]], until: 12 }, out: 3, why: '0 to 3, 3 to 10 and 8 to 13 leave no gap. No two of the shifts reach from 0 to 12.' },
    { in: { shifts: [[0, 4], [5, 9], [1, 3]], until: 8 }, out: -1, why: 'Between 4 and 5 nobody is there, even if all three come.' },
    { in: { shifts: [[0, 5], [3, 6], [5, 9]], until: 9 }, out: 2, why: 'The first one leaves at 5 and the last one comes at 5. That is no gap.' },
  ],
  cases: [
    { name: 'Nobody has offered anything', in: { shifts: [], until: 5 } },
    { name: 'One helper for the whole night', in: { shifts: [[2, 4], [0, 7], [4, 7]], until: 7 } },
    { name: 'Nobody at the beginning', in: { shifts: [[1, 6], [3, 9]], until: 9 } },
    { name: 'Nobody at the end', in: { shifts: [[0, 3], [2, 6], [1, 5]], until: 7 } },
    { name: 'The longest one is of no use', in: { shifts: [[1, 6], [0, 4], [4, 8]], until: 8 } },
    { name: 'Each one goes on a little further', in: { shifts: [[0, 2], [1, 3], [2, 4], [3, 5], [4, 6]], until: 6 } },
    { name: 'Everybody offers the same', in: { shifts: [[0, 6], [0, 6], [0, 6]], until: 6 } },
    { name: 'More shifts after the end', in: { shifts: [[0, 5], [4, 7], [7, 9], [9, 12]], until: 6 } },
    { name: 'The largest hours', in: { shifts: [[999999, 1000000], [0, 500000], [400000, 999999], [500001, 1000000]], until: 1000000 } },
    { name: 'The shortest line', in: { shifts: [[0, 1]], until: 1 } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    if (n) return { shifts: r.list(n, () => { const a = r.int(0, n); return [a, a + r.int(1, 40)] }), until: Math.max(1, Math.floor(n * 0.9)) }
    const until = r.int(4, 12)
    return { shifts: [[0, r.int(1, 4)], ...r.list(r.int(2, 6), () => { const a = r.int(0, until - 1); return [a, a + r.int(1, 6)] })], until }
  },
  worst: (n) => ({ shifts: Array.from({ length: n }, (_, i) => { const a = (i * 7919) % n; return [a, a + 2] }), until: n + 1 }),
  approaches: [{ code: { js: `
function fewestShifts(shifts, until) {
  const sorted = [...shifts].sort((a, b) => a[0] - b[0]);    //@ sort
  let covered = 0, taken = 0, i = 0;
  while (covered < until) {                                  //@ end
    let reach = covered;
    while (i < sorted.length && sorted[i][0] <= covered) {   //@ look
      reach = Math.max(reach, sorted[i][1]);                 //@ look
      i++;
    }
    if (reach === covered) return -1;                        //@ gap
    covered = reach;                                         //@ take
    taken++;                                                 //@ take
  }
  return taken;                                              //@ end
}
` } }],
}
