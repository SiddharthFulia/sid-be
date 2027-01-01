// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const gapIn = (tickets) => { let far = 0; for (let i = 0; i < tickets.length; i++) { if (i > far) return i; far = Math.max(far, i + tickets[i]) } return -1 }
export default {
  level: 'medium',
  call: {
    name: 'fewestTickets',
    takes: { tickets: { type: 'int[]', label: 'Stops each ticket is good for', min: 0, max: 100000, least: 1, upTo: 20000, most: 9 } },
    gives: 'int',
    valid({ tickets }) {
      const gap = gapIn(tickets)
      if (gap >= 0) return `Nobody can get to stop ${gap}. Make a ticket before it good for more stops.`
    },
  },
  examples: [
    { in: { tickets: [4, 4, 1, 3, 1, 1, 2, 1, 0] }, out: 3, why: 'Ride to stop 3, from there to stop 6, and from there to stop 8. Riding to stop 4 at once looks better, but costs 4 tickets in all.' },
    { in: { tickets: [2, 3, 1, 1, 4] }, out: 2, why: 'Get off at stop 1, although the first ticket would go on to stop 2. The ticket sold at stop 1 leads to the end.' },
    { in: { tickets: [5, 1, 1, 0] }, out: 1, why: 'The first ticket is good for more stops than there are.' },
  ],
  cases: [
    { name: 'Only one stop', in: { tickets: [0] } },
    { name: 'Two stops', in: { tickets: [1, 0] } },
    { name: 'One stop at a time', in: { tickets: [1, 1, 1, 1, 0] } },
    { name: 'The zone ends on the last stop', in: { tickets: [2, 1, 2, 0, 0] } },
    { name: 'One stop too far for one ticket', in: { tickets: [3, 1, 1, 1, 0] } },
    { name: 'A large number that is far behind', in: { tickets: [5, 3, 0, 0, 1, 2, 0, 0] } },
    { name: 'Far past the end', in: { tickets: [1, 100000, 1, 1, 1] } },
    { name: 'The best ticket is in the middle', in: { tickets: [4, 1, 5, 1, 1, 1, 1, 0] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 9)) {
    const most = n > 9 ? r.pick([30, 200]) : r.pick([2, 3, 4]), tickets = range(0, n).map(() => r.int(0, most))
    let far = 0
    for (let i = 0; i < n; i++) { if (far <= i && !tickets[i]) tickets[i] = r.int(1, 2); far = Math.max(far, i + tickets[i]) }
    return { tickets }
  },
  worst: (n) => ({ tickets: range(0, n).map(() => 1) }),
  approaches: [{ code: { js: `
function fewestTickets(tickets) {
  const last = tickets.length - 1;
  let count = 0, zoneEnd = 0, far = 0;           //@ begin
  for (let i = 0; i < last; i++) {
    far = Math.max(far, i + tickets[i]);         //@ look
    if (i === zoneEnd) {                         //@ next
      count++;                                   //@ next
      zoneEnd = far;                             //@ next
      if (zoneEnd >= last) break;
    }
  }
  return count;                                  //@ end
}
` } }],
}
