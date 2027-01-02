// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['sorting', 'binary-search'],
  call: {
    name: 'openShops',
    takes: {
      hours: { type: 'int[][]', label: 'Hours: [opens, closes]', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 6 },
      visitors: { type: 'int[]', label: 'Visitors, by the time they come', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 6 },
    },
    gives: 'int[]',
    valid({ hours }) {
      for (const h of hours) {
        if (h.length !== 2) return 'Hours: each shop needs two times, when it opens and when it closes.'
        if (h[0] > h[1]) return `Hours: a shop cannot open at ${h[0]} and close at ${h[1]}.`
      }
    },
  },
  examples: [
    { in: { hours: [[3, 9], [1, 4], [6, 12], [4, 7]], visitors: [4, 11, 7, 0] }, out: [3, 1, 3, 0], why: 'At second 4 the shops 3 to 9 and 1 to 4 are open, and the shop 4 to 7 has just opened. At second 11 only the one from 6 to 12 is left.' },
    { in: { hours: [[2, 2], [2, 5]], visitors: [3, 2] }, out: [1, 2], why: 'The first shop is open during second 2 only. The visitor who comes at second 2 finds both open, the other one finds one.' },
  ],
  hidden: [
    { name: 'Open for one second', in: { hours: [[5, 5]], visitors: [4, 5, 6] }, breaks: 'Leaving out the opening or the closing second. This shop has only one, and it is both.', catches: ['Closing second does not count', 'Opening second does not count'] },
    { name: 'A short one inside a long one', in: { hours: [[2, 11], [4, 6]], visitors: [7] }, breaks: 'Keeping the closing times in the order of the opening times. The shop that opens first closes last here.', catches: ['Closing times stay unsorted'] },
    { name: 'All have closed again', in: { hours: [[0, 2], [1, 3], [2, 4]], visitors: [9, 4] }, breaks: 'Counting every shop that has opened. At second 9 all three have locked up.', catches: ['Forgets that shops close'] },
    { name: 'Visitors in no order', in: { hours: [[2, 6], [4, 9]], visitors: [8, 1, 5] }, breaks: 'Returning the answers in the order of time and not of the list.', catches: ['Answers in order of time'] },
    { name: 'Shops in no order', in: { hours: [[7, 8], [1, 2], [4, 5]], visitors: [1, 4, 8] }, breaks: 'Halving lists that are not sorted.', catches: ['Opening times stay unsorted'] },
    { name: 'Three with the same hours', in: { hours: [[3, 6], [3, 6], [3, 6]], visitors: [3, 6, 7, 3] }, breaks: 'Treating equal times as one. Three shops open at second 3, and two visitors come then.' },
    { name: 'Open all the time', size: 200000, make: (r, n) => ({ hours: range(0, n).map(() => [0, 1000000000]), visitors: range(0, n).map((i) => (i % 2 ? 1000000000 : 0)) }), want: ({ hours, visitors }) => visitors.map(() => hours.length), breaks: 'Asking every shop for every visitor. All are open from the first second to the last, and somebody comes at both.', catches: ['ask-every-shop', 'Closing second does not count', 'Opening second does not count'] },
    { name: 'Largest size, one opens each second', size: 200000, make: (r, n) => ({ hours: r.shuffle(range(0, n).map((i) => [i, i + (n >> 2)])), visitors: r.list(n, () => r.int(0, n + (n >> 1))) }), want: ({ hours: { length: n }, visitors }) => visitors.map((t) => Math.max(0, Math.min(t, n - 1) - Math.max(0, t - (n >> 2)) + 1)), breaks: 'Asking every shop for every visitor. All shops are open equally long, so a formula gives the answers.', catches: ['ask-every-shop', 'Opening times stay unsorted'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Asking every shop for every visitor. That is 40 billion questions.', catches: ['ask-every-shop', 'Closing times stay unsorted'] },
  ],
  random(r, size) {
    const far = size ? 1000000000 : r.pick([6, 14])
    return { hours: r.list(size ?? r.int(1, 6), () => { const a = r.int(0, far), b = r.int(0, far); return [Math.min(a, b), Math.max(a, b)] }), visitors: r.list(size ?? r.int(1, 6), () => r.int(0, far)) }
  },
  worst: (n) => ({ hours: range(0, n).map((i) => [(i * 37) % 1000, 1000 + ((i * 53) % 1000)]), visitors: range(0, n).map((i) => (i * 71) % 2000) }),
  approaches: [{ code: { js: `
function openShops(hours, visitors) {
  const opens = hours.map((shop) => shop[0]).sort((a, b) => a - b);  //@ sort
  const closes = hours.map((shop) => shop[1]).sort((a, b) => a - b);  //@ sort
  const before = (times, t) => {
    let low = 0, high = times.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (times[mid] < t) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const answers = [];
  for (const t of visitors) {                         //@ visitor
    const opened = before(opens, t + 1);              //@ opened
    const closed = before(closes, t);                 //@ closed
    answers.push(opened - closed);                    //@ note
  }
  return answers;                                     //@ end
}
` } }],
}
