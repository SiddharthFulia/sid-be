// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const plain = (n, pairs) => { const jumps = upTo(n); for (const [a, b] of pairs) jumps[a] = b; return jumps }
const zigzag = (n) => {
  const parts = Math.floor((n - 1) / 7), jumps = upTo(n)
  if (parts < 2) return jumps
  const order = []
  for (let a = 0, b = parts - 1; a <= b; a++, b--) order.push(a, ...(b > a ? [b] : []))
  order.forEach((part, k) => { for (let d = 1; d <= 6; d++) jumps[7 * part + d] = 7 * part; jumps[7 * part + 1 + (k % 6)] = k + 1 < order.length ? 7 * order[k + 1] : n - 1 })
  return jumps
}
export default {
  level: 'medium',
  call: {
    name: 'fewestThrows',
    takes: { jumps: { type: 'int[]', label: 'Where each field leads', min: 0, max: 1999, least: 2, upTo: 2000, most: 36 } },
    gives: 'int',
    valid({ jumps }) {
      const n = jumps.length, off = jumps.findIndex((to) => to >= n)
      if (off >= 0) return `With ${n} fields the last one is ${n - 1}, so field ${off} cannot lead to ${jumps[off]}.`
      if (jumps[0] !== 0 || jumps[n - 1] !== n - 1) return `Nothing begins on the first and the last field: the list starts with 0 and ends with ${n - 1}.`
    },
  },
  examples: [
    { in: { jumps: plain(30, [[3, 8], [8, 27], [14, 6], [28, 20]]) }, out: 3, why: 'Go 2 fields, then 6: you land on 8 and climb to 27. One more throw takes you to 29. Whoever takes the ladder on field 3 stops on 8 and needs longer.' },
    { in: { jumps: [0, 0, 0, 0, 0, 0, 0, 7, 8] }, out: -1, why: 'Fields 1 to 6 all have a slide back to field 0, and no throw takes you over all six. So you never get away.' },
    { in: { jumps: [0, 1, 2, 3, 4, 5, 6, 7] }, out: 2, why: 'There are no ladders and no slides. The goal is 7 fields away, one more than a single throw can do.' },
  ],
  cases: [
    { name: 'Two fields', in: { jumps: [0, 1] } },
    { name: 'The goal is six fields away', in: { jumps: [0, 1, 2, 3, 4, 5, 6] } },
    { name: 'A ladder right to the goal', in: { jumps: plain(20, [[4, 19]]) } },
    { name: 'A slide where the ladder ends', in: { jumps: plain(16, [[5, 12], [12, 1], [13, 2]]) } },
    { name: 'Two ladders in a row', in: { jumps: plain(18, [[2, 9], [9, 17]]) } },
    { name: 'Two ladders within one throw', in: { jumps: plain(14, [[2, 6], [6, 11]]) } },
    { name: 'A short ladder after a longer one', in: { jumps: plain(10, [[3, 7], [7, 8]]) } },
    { name: 'Down a slide to get on', in: { jumps: zigzag(22) } },
    { name: 'Slides that go round in a circle', in: { jumps: [0, 4, 5, 1, 2, 1, 3, 1, 8, 9] } },
    { name: 'A long board with nothing on it', in: { jumps: upTo(100) } },
  ],
  large: [200, 2000],
  random(r, n) {
    const size = n || r.int(2, 24), often = r.pick([0.1, 0.25, 0.45]), far = r.pick([8, 20, size])
    return { jumps: upTo(size).map((i) => (i && i < size - 1 && r.chance(often) ? r.int(Math.max(0, i - far), Math.min(size - 1, i + (r.chance(0.5) ? far : 0))) : i)) }
  },
  worst: (n) => ({ jumps: zigzag(Math.max(2, n)) }),
  approaches: [{ code: { js: `
function fewestThrows(jumps) {
  const n = jumps.length, best = Array(n).fill(-1);
  best[0] = 0;                                 //@ begin
  const queue = [0];                           //@ begin
  for (const field of queue) {                 //@ take
    for (let land = field + 1; land <= field + 6 && land < n; land++) {
      const end = jumps[land];                 //@ take
      if (best[end] < 0) {
        best[end] = best[field] + 1;           //@ new
        if (end === n - 1) return best[end];   //@ found
        queue.push(end);
      }
    }
  }
  return -1;                                   //@ never
}
` } }],
}
