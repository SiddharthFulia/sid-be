// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'freeForAll',
    takes: {
      busy: { type: 'int[][]', label: 'Busy, a list for each', min: 0, max: 1000000, least: 1, upTo: 10000, most: 4 },
      day: { type: 'int', label: 'End of the day', min: 1, max: 1000000, most: 14 },
    },
    gives: 'int[][]',
    valid({ busy, day }) {
      for (const list of busy) {
        if (list.length % 2) return `[${list.join(', ')}] is no calendar. Write a beginning and an end for each appointment.`
        if (list.some((x, i) => i && (i % 2 ? x <= list[i - 1] : x < list[i - 1]))) return `[${list.join(', ')}] is no calendar. The times have to rise.`
        if (list.at(-1) > day) return `The day ends at ${day}, before the appointment that lasts until ${list.at(-1)}.`
      }
    },
  },
  examples: [
    { in: { busy: [[1, 6, 8, 9], [2, 3, 9, 10], [5, 7]], day: 12 }, out: [[0, 1], [7, 8], [10, 12]], why: 'Nobody is busy before 1, from 7 to 8, and after 10. At 4 only the second and the third are free.' },
    { in: { busy: [[0, 4], [4, 9]], day: 9 }, out: [], why: 'One of the two is always busy. At 4 one appointment ends and the other begins, and a moment is no stretch.' },
    { in: { busy: [[2, 3, 5, 6]], day: 7 }, out: [[0, 2], [3, 5], [6, 7]], why: 'With one person the answer is what the calendar leaves open.' },
  ],
  cases: [
    { name: 'No appointments at all', in: { busy: [[], []], day: 10 } },
    { name: 'One is busy all day', in: { busy: [[3, 5], [0, 8], [1, 2]], day: 8 } },
    { name: 'Short ones inside a long one', in: { busy: [[1, 9], [2, 3, 5, 6], [7, 8]], day: 11 } },
    { name: 'All have the same appointment', in: { busy: [[4, 6], [4, 6], [4, 6]], day: 8 } },
    { name: 'One after the other without a gap', in: { busy: [[6, 8, 12, 13], [4, 6], [8, 12]], day: 14 } },
    { name: 'Free only at the beginning', in: { busy: [[5, 7], [2, 6]], day: 7 } },
    { name: 'Free only at the end', in: { busy: [[0, 3], [2, 4]], day: 9 } },
    { name: 'The largest times', in: { busy: [[0, 999998], [999999, 1000000]], day: 1000000 } },
    { name: 'A day that is full', in: { busy: [[0, 1]], day: 1 } },
  ],
  large: [1000, 10000],
  random(r, n = null) {
    const people = n ?? r.int(1, 4), day = n ? 60 * n : r.int(6, 14)
    return {
      busy: r.list(people, () => {
        const list = []
        let t = n ? r.int(0, day - 200) : r.int(0, 5)
        for (let k = n ? 2 : r.int(1, 3); k > 0 && t < day; k--) { const to = Math.min(day, t + r.int(1, n ? 90 : 4)); list.push(t, to); t = to + r.int(0, n ? 60 : 4) }
        return list
      }),
      day,
    }
  },
  worst: (n) => ({ busy: Array.from({ length: n }, (_, i) => [3 * (n - i) - 2, 3 * (n - i)]), day: 3 * n + 1 }),
  approaches: [{ code: { js: `
function freeForAll(busy, day) {
  const every = [];
  for (const mine of busy) {
    for (let i = 0; i < mine.length; i += 2) every.push([mine[i], mine[i + 1]]);
  }
  every.sort((a, b) => a[0] - b[0]);                         //@ sort
  const free = [];
  let until = 0;
  for (const [from, to] of every) {
    if (from > until) free.push([until, from]);              //@ gap
    until = Math.max(until, to);                             //@ move
  }
  if (until < day) free.push([until, day]);                  //@ rest last
  return free;                                               //@ end
}
` } }],
}
