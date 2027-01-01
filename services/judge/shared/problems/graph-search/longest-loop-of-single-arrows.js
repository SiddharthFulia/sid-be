// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = [3, 4, 6, 1, 7, 2, 8, 1, 5, 5]
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'longestLoop',
    takes: { next: { type: 'int[]', label: 'To whom each child throws', min: 0, max: 49999, least: 2, upTo: 50000, most: 10 } },
    gives: 'int',
    valid({ next }) {
      const n = next.length, far = next.findIndex((to) => to >= n), own = next.findIndex((to, i) => to === i)
      if (far >= 0) return `With ${n} children the last one is ${n - 1}, so child ${far} cannot throw to ${next[far]}.`
      if (own >= 0) return `Child ${own} throws to itself. Everybody has to throw to somebody else.`
    },
  },
  examples: [
    { in: { next: FIRST }, out: 4, why: 'There are two loops: 1, 4, 7 and 2, 6, 8, 5. The children 0, 3 and 9 throw the ball into a loop, but nobody in the loop throws it back to them.' },
    { in: { next: [1, 0, 1, 2] }, out: 2, why: 'Only 0 and 1 throw to each other. Wherever the ball begins, it ends with these two.' },
    { in: { next: [2, 0, 4, 1, 3] }, out: 5, why: '0 throws to 2, 2 to 4, 4 to 3, 3 to 1, and 1 to 0 again. All five are in one loop.' },
  ],
  cases: [
    { name: 'Two children', in: { next: [1, 0] } },
    { name: 'A long way into a small loop', in: { next: [1, 2, 3, 4, 5, 6, 5] } },
    { name: 'Three pairs', in: { next: [1, 0, 3, 2, 5, 4] } },
    { name: 'All throw to the same child', in: { next: [3, 3, 3, 1, 3, 3] } },
    { name: 'Later ones throw into an earlier loop', in: { next: [1, 2, 0, 0, 3, 4, 5] } },
    { name: 'A long way into the end of a loop', in: { next: [1, 0, 3, 4, 1] } },
    { name: 'The longer loop comes last', in: { next: [1, 0, 3, 4, 5, 2] } },
    { name: 'The longer loop comes first', in: { next: [2, 4, 1, 5, 0, 3] } },
    { name: 'Two ways meet before the loop', in: { next: [2, 2, 3, 4, 5, 6, 4] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const size = n || r.int(2, 9), order = r.shuffle(upTo(size)), next = Array(size), kind = r.pick(['any', 'loops', 'loops', 'ways'])
    if (kind === 'any') return { next: upTo(size).map((i) => { const to = r.int(0, size - 2); return to >= i ? to + 1 : to }) }
    // Loops of some lengths, and for "ways" about half of the children stand before a loop
    let k = 0
    const inside = kind === 'ways' ? Math.max(2, Math.floor(size / 2)) : size
    while (k < inside) {
      let long = Math.min(inside - k, r.int(2, Math.max(2, Math.ceil(inside * 0.6))))
      if (inside - k - long === 1) long++
      for (let i = 0; i < long; i++) next[order[k + i]] = order[k + ((i + 1) % long)]
      k += long
    }
    for (; k < size; k++) next[order[k]] = order[r.int(Math.max(0, k - 5), k - 1)]
    return { next }
  },
  worst: (n) => { const m = Math.max(2, n); return { next: upTo(m).map((i) => (i + 1 < m ? i + 1 : Math.floor((m - 1) / 2))) } },
  approaches: [{ code: { js: `
function longestLoop(next) {
  const n = next.length, stamp = Array(n).fill(0);       //@ begin
  let step = 0, longest = 0;                   //@ begin
  for (let start = 0; start < n; start++) {
    const first = step + 1;
    let child = start;
    while (stamp[child] === 0) {               //@ walk
      step++;
      stamp[child] = step;                     //@ write
      child = next[child];
    }
    if (stamp[child] >= first) {               //@ same
      longest = Math.max(longest, step + 1 - stamp[child]);        //@ length
    }
  }
  return longest;                              //@ end
}
` } }],
}
