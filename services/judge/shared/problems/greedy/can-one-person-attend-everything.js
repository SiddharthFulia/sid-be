// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'canAttendAll',
    takes: { appointments: { type: 'int[][]', label: 'Appointments', min: 0, max: 1000000, least: 0, upTo: 20000, most: 8 } },
    gives: 'bool',
    valid({ appointments }) {
      const odd = appointments.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no appointment. Write two numbers, the beginning before the end.`
    },
  },
  examples: [
    { in: { appointments: [[14, 16], [9, 11], [17, 18], [10, 12], [7, 9]] }, out: false, why: '9 to 11 and 10 to 12 overlap between 10 and 11. They do not stand side by side in the list.' },
    { in: { appointments: [[5, 8], [2, 5], [8, 9]] }, out: true, why: 'One begins exactly when the other ends, twice. That is allowed.' },
    { in: { appointments: [[6, 9], [4, 7]] }, out: false, why: 'The one that was made later begins first and lasts into the other.' },
  ],
  cases: [
    { name: 'An empty calendar', in: { appointments: [] } },
    { name: 'Only one', in: { appointments: [[3, 4]] } },
    { name: 'One lies inside another', in: { appointments: [[1, 9], [4, 5]] } },
    { name: 'The same one twice', in: { appointments: [[2, 6], [2, 6]] } },
    { name: 'The same beginning', in: { appointments: [[8, 9], [3, 5], [3, 4]] } },
    { name: 'The long one meets the last', in: { appointments: [[0, 20], [30, 31], [19, 25]] } },
    { name: 'Backwards, without gaps', in: { appointments: [[9, 12], [6, 9], [3, 6], [0, 3]] } },
    { name: 'One, two and three digits', in: { appointments: [[9, 10], [100, 101], [10, 100]] } },
    { name: 'First and last possible time', in: { appointments: [[999999, 1000000], [0, 999999]] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(0, 7)) {
    const list = []
    let at = r.int(0, 3)
    for (let i = 0; i < n; i++) {
      const to = at + r.int(1, 6)
      list.push([at, to])
      at = to + r.int(0, 3)
    }
    if (n > 1 && r.chance(0.5)) { const i = r.int(0, n - 2); list[i][1] = list[i + 1][0] + r.int(1, 9) }
    return { appointments: r.shuffle(list) }
  },
  worst: (n) => ({ appointments: range(0, n).map((i) => (i * 7919) % n).map((k) => [3 * k, 3 * k + 2]) }),
  approaches: [{ code: { js: `
function canAttendAll(appointments) {
  const byTime = [...appointments].sort((x, y) => x[0] - y[0]);   //@ sort
  for (let i = 1; i < byTime.length; i++) {
    if (byTime[i][0] < byTime[i - 1][1]) {        //@ look
      return false;                               //@ clash
    }
  }
  return true;                                    //@ end
}
` } }],
}
