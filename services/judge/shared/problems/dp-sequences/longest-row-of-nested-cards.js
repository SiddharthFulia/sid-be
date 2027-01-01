// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting', 'binary-search'],
  call: {
    name: 'mostCards',
    takes: { cards: { type: 'int[][]', label: 'Cards as [width, height]', min: 1, max: 100000, least: 1, upTo: 5000, most: 7 } },
    gives: 'int',
    valid: ({ cards }) => (cards.some((c) => c.length !== 2) ? 'Each card needs two numbers, its width and its height.' : undefined),
  },
  examples: [
    { in: { cards: [[6, 7], [2, 3], [5, 4], [3, 8], [6, 5], [4, 6]] }, out: 3, why: 'For example 2 by 3 on 5 by 4 on 6 by 7. The two cards of width 6 do not fit onto each other.' },
    { in: { cards: [[4, 4], [4, 6], [4, 5]] }, out: 1, why: 'All are equally wide, so none leaves a rim at the sides.' },
    { in: { cards: [[2, 5], [6, 3], [7, 8]] }, out: 2, why: '2 by 5 could only go onto 6 by 3 if you turned one of them, and that is forbidden.' },
  ],
  cases: [
    { name: 'One card', in: { cards: [[3, 3]] } },
    { name: 'Two equal cards', in: { cards: [[4, 5], [4, 5]] } },
    { name: 'All fit into each other', in: { cards: [[5, 5], [1, 1], [4, 4], [2, 2], [3, 3]] } },
    { name: 'Wider means lower', in: { cards: [[1, 9], [3, 7], [5, 5], [7, 3]] } },
    { name: 'Same height, different width', in: { cards: [[1, 4], [2, 4], [3, 4], [4, 6]] } },
    { name: 'Same width, rising heights', in: { cards: [[1, 1], [3, 2], [3, 3], [3, 4], [5, 5]] } },
    { name: 'A large card that blocks many', in: { cards: [[9, 2], [1, 1], [4, 5], [5, 6], [6, 7]] } },
    { name: 'A narrow one that is too high', in: { cards: [[1, 5], [2, 3], [3, 4]] } },
    { name: 'The largest sizes', in: { cards: [[100000, 1], [99999, 99999], [3, 2], [100000, 100000]] } },
    { name: 'Turning would help', in: { cards: [[1, 4], [5, 2], [3, 6], [7, 4]] } },
  ],
  large: [500, 5000],
  random(r, n = null) {
    if (!n) { const top = r.pick([4, 6, 9]); return { cards: range(0, r.int(1, 7)).map(() => [r.int(1, top), r.int(1, top)]) } }
    return { cards: range(0, n).map(() => { const w = r.int(1, Math.ceil(n / 4)); return [w, r.int(w, w + n)] }) }
  },
  worst: (n) => ({ cards: range(0, n).map((i) => [((i * 7919) % n) + 1, ((i * 7919) % n) + 1]) }),
  approaches: [{ code: { js: `
function mostCards(cards) {
  const sorted = [...cards].sort((a, b) => a[0] - b[0] || b[1] - a[1]);   //@ sort
  const ends = [];
  for (const [, height] of sorted) {
    let low = 0, high = ends.length;                 //@ find
    while (low < high) {                             //@ find
      const mid = (low + high) >> 1;                 //@ find
      if (ends[mid] >= height) high = mid;           //@ find
      else low = mid + 1;                            //@ find
    }
    ends[low] = height;                              //@ more better
  }
  return ends.length;                                //@ end
}
` } }],
}
