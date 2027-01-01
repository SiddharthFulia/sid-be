// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['binary-trees', 'greedy'],
  call: {
    name: 'fewestGuards',
    takes: { before: { type: 'int[]', label: 'Each room is entered from', min: -1, max: 49999, least: 1, upTo: 50000, most: 9 } },
    gives: 'int',
    valid({ before }) {
      if (before[0] !== -1) return 'Room 0 is the hall, so its entry is -1.'
      const odd = before.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd > 0 ? `Room ${odd} has to be entered from one with a smaller number, from 0 to ${odd - 1}.` : undefined
    },
  },
  examples: [
    { in: { before: [-1, 0, 0, 1, 3, 3, 4, 5] }, out: 3, why: 'Guards in 0, 4 and 5. The one in 0 watches 0, 1 and 2, the one in 4 watches 3, 4 and 6, the one in 5 watches 3, 5 and 7. Room 3 has the most doors and gets no guard.' },
    { in: { before: [-1, 0, 1, 2] }, out: 2, why: 'Four rooms in a row. One guard watches three rooms at most, so one of the four would be left over.' },
    { in: { before: [-1, 0, 0, 0, 0] }, out: 1, why: 'Every room has its door to the hall. One guard there sees them all.' },
  ],
  cases: [
    { name: 'Only the hall', in: { before: [-1] } },
    { name: 'Two rooms', in: { before: [-1, 0] } },
    { name: 'Four branches around the hall', in: { before: [-1, 0, 0, 0, 0, 1, 2, 3, 4] } },
    { name: 'Seven rooms in a row', in: { before: range(-1, 6) } },
    { name: 'Ten rooms in a row', in: { before: range(-1, 9) } },
    { name: 'A side room at every room of a row', in: { before: [-1, 0, 1, 2, 3, 0, 1, 2, 3, 4] } },
    { name: 'The hall watched only from behind', in: { before: [-1, 0, 1, 1, 1] } },
    { name: 'The hall is left over', in: { before: [-1, 0, 0, 1, 2, 3, 4] } },
    { name: 'Many doors in the middle', in: { before: [-1, 0, 0, 1, 1, 1, 3, 4, 5, 2] } },
    { name: 'Two doors behind every room', in: { before: range(0, 15).map((i) => (i ? (i - 1) >> 1 : -1)) } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 9) : n, near = r.chance(0.6)
    return { before: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)) }
  },
  worst: (n) => ({ before: range(-1, n - 1) }),
  approaches: [{ code: { js: `
function fewestGuards(before) {
  const n = before.length, guard = Array(n).fill(false), near = Array(n).fill(false);   //@ begin
  let guards = 0;
  for (let v = n - 1; v >= 0; v--) {
    const p = before[v];
    if (guard[v] || near[v] || (v > 0 && guard[p])) continue;   //@ skip
    const post = v > 0 ? p : 0;               //@ post
    guard[post] = true;                       //@ post
    guards++;
    if (post > 0) near[before[post]] = true;
  }
  return guards;                              //@ end
}
` } }],
}
