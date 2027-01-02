// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[5, 2], [2, 0], [3, 1], [1, 2], [1, 4]]
const ringsOf = (n, calls) => { const rings = range(0, n).map(() => []); for (const [a, b] of calls) rings[a].push(b); return rings }
function inCircles(n, calls) {
  const rings = ringsOf(n, calls), open = Array(n).fill(0)
  for (const [, b] of calls) open[b]++
  const free = range(0, n).filter((x) => !open[x])
  for (const x of free) for (const y of rings[x]) if (--open[y] === 0) free.push(y)
  return n - free.length
}
export default {
  level: 'easy',
  sections: ['advanced-graphs'],
  call: {
    name: 'whoToTell',
    takes: {
      n: { type: 'int', label: 'Gardeners', min: 1, max: 100000, most: 8 },
      calls: { type: 'int[][]', label: 'Calls (who, whom)', min: 0, max: 99999, least: 0, upTo: 100000, most: 9 },
    },
    gives: 'int[]',
    valid({ n, calls }) {
      if (calls.some((c) => c.length !== 2)) return 'Each call needs two gardeners, such as [3, 1].'
      const far = calls.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no gardener ${far}. With ${n} of them the last one is ${n - 1}.`
      if (inCircles(n, calls)) return 'These calls run in a circle, and that is not allowed here.'
    },
  },
  examples: [
    { in: { n: 7, calls: FIRST }, out: [3, 5, 6], why: '3 rings 1, who rings 2 and 4, and 2 rings 0. Nobody rings 3, 5 and 6, so these three need a visit.' },
    { in: { n: 4, calls: [[2, 0], [2, 3], [1, 3]] }, out: [1, 2], why: 'All four hang together, but still one visit is not enough: nobody rings 1, and nobody rings 2.' },
    { in: { n: 3, calls: [] }, out: [0, 1, 2], why: 'Without any calls the caretaker has to visit everybody.' },
  ],
  hidden: [
    { name: 'One gardener', in: { n: 1, calls: [] }, breaks: 'Collecting the people from the calls. There are none, but the only gardener still has to hear it.', catches: ['Forgets those who stand in no call'] },
    { name: 'Two without a call', in: { n: 4, calls: [[3, 1]] }, breaks: 'Looking only at those who ring somebody. 0 and 2 stand in no call at all, and both need a visit.', catches: ['Forgets those who stand in no call'] },
    { name: 'Two ring the same one', in: { n: 3, calls: [[0, 1], [2, 1]] }, breaks: 'One visit for each group that hangs together. Here it is one group, but neither 0 nor 2 gets a call.', catches: ['Makes one visit for each group'] },
    { name: 'From the last to the first', in: { n: 5, calls: [[1, 0], [3, 2], [2, 1], [4, 3]] }, breaks: 'Visiting everybody who does not know it yet, beginning with 0. In the end 4 would have been enough for all.', catches: ['Visits whoever has not heard it yet'] },
    { name: 'One rings all the others', in: { n: 4, calls: [[1, 0], [1, 2], [1, 3]] }, breaks: 'Mixing up the two ends of an arrow. 0, 2 and 3 ring nobody, but 1 is the one to visit.', catches: ['Takes those who ring nobody'] },
    { name: 'The same call twice', in: { n: 3, calls: [[2, 0], [2, 0], [0, 1]] }, breaks: 'Believing that somebody in two calls needs no visit. 2 makes both of them and gets none.', catches: ['Takes those who ring nobody', 'Visits whoever has not heard it yet'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Asking all calls for each gardener, which is billions of looks here.', catches: ['ask-every-call', 'Takes those who ring nobody'] },
    { name: 'Largest size, all ring the same one', size: 100000, make: (r, n) => ({ n, calls: r.shuffle(range(0, n - 1)).map((x) => [x, n - 1]) }), breaks: 'Asking all calls for each gardener. Nobody is rung but the last one, so every search goes on to the end of the list.', catches: ['ask-every-call', 'Makes one visit for each group'] },
    { name: 'Largest size, two long chains from one', size: 100000, make: (r, n, half = n >> 1) => ({ n, calls: r.shuffle(range(1, n)).map((x) => (x <= half ? [x, x - 1] : [x - 1, x])) }), breaks: 'Following the calls with a function that calls itself: from the middle it goes 50,000 deep. And beginning with 0 makes 50,001 visits out of one.', catches: ['Visits whoever has not heard it yet', 'ask-every-call'] },
    { name: 'Largest size, no calls', size: 100000, make: (r, n) => ({ n, calls: [] }), breaks: 'Collecting the people from the calls. The list is empty, and all 100,000 need a visit.', catches: ['Forgets those who stand in no call'] },
  ],
  random(r, n = r.int(1, 7)) {
    const name = r.shuffle(range(0, n)), many = n < 2 ? 0 : n > 8 ? n : r.int(0, n + 1)
    return { n, calls: range(0, many).map(() => { const i = r.int(0, n - 2); return [name[i], name[r.int(i + 1, n - 1)]] }) }
  },
  worst: (n) => ({ n, calls: range(1, n).map((x) => [x, x - 1]) }),
  approaches: [{ code: { js: `
function whoToTell(n, calls) {
  const rung = Array(n).fill(false);                //@ begin
  for (const [a, b] of calls) rung[b] = true;       //@ strike
  const visits = [];
  for (let x = 0; x < n; x++) if (!rung[x]) visits.push(x);    //@ end
  return visits;                                    //@ end
}
` } }],
}
