// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = ([x, y]) => `(${x}, ${y})`
export default {
  level: 'medium',
  sections: ['geometry'],
  call: {
    name: 'widestGap',
    takes: {
      tents: { type: 'int[][]', label: 'Tents (x, y)', min: 0, max: 10000, least: 2, upTo: 1000, most: 8 },
      k: { type: 'int', label: 'Choirs', min: 2, max: 1000, most: 5 },
    },
    gives: 'int',
    valid({ tents, k }) {
      if (tents.some((t) => t.length !== 2)) return 'Each tent needs two numbers, such as [3, 7].'
      if (new Set(tents.map(String)).size < tents.length) return 'Two tents stand at the same place.'
      if (k > tents.length) return `There are only ${tents.length} tents, so at most ${tents.length} choirs.`
    },
  },
  examples: [
    { in: { tents: [[2, 0], [1, 6], [0, 1], [9, 6], [4, 0], [3, 7], [6, 2]], k: 3 }, out: 25, why: 'The four tents at the bottom sing together, the two at the top left as well, and (9, 6) alone. The closest strangers are (6, 2) and (9, 6): 9 + 16 = 25.' },
    { in: { tents: [[0, 0], [3, 0], [5, 0], [9, 0]], k: 2 }, out: 16, why: 'Cut at the widest place of the row, between 5 and 9. A cut in the middle, between 3 and 5, would only give 4.' },
    { in: { tents: [[1, 1], [2, 5], [6, 3]], k: 3 }, out: 17, why: 'Each choir gets a single tent. The closest two are (1, 1) and (2, 5): 1 + 16 = 17.' },
  ],
  cases: [
    { name: 'Two tents', in: { tents: [[0, 0], [10000, 10000]], k: 2 } },
    { name: 'As many choirs as tents', in: { tents: [[4, 1], [0, 0], [7, 7], [3, 5], [9, 0]], k: 5 } },
    { name: 'A long row and one tent beside it', in: { tents: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [4, 3]], k: 2 } },
    { name: 'Tents in a square', in: { tents: [[0, 0], [0, 4], [4, 0], [4, 4], [2, 2]], k: 3 } },
    { name: 'All gaps equal', in: { tents: [[0, 0], [2, 0], [4, 0], [6, 0]], k: 3 } },
    { name: 'One choir around another', in: { tents: [[4, 4], [0, 4], [2, 7], [6, 7], [8, 4], [6, 1], [2, 1]], k: 2 } },
    { name: 'Two clumps, three choirs', in: { tents: [[0, 0], [1, 1], [0, 2], [9, 0], [10, 2], [9, 3]], k: 3 } },
    { name: 'Three tents close together', in: { tents: [[0, 0], [1, 0], [0, 1], [5, 5], [8, 7]], k: 2 } },
    { name: 'A thin row beside a clump', in: { tents: [[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0], [0, 4], [1, 5]], k: 2 } },
  ],
  large: [200, 1000],
  random(r, n = r.int(2, 8)) {
    const tents = [], seen = new Set()
    while (tents.length < n) { const t = n > 8 ? [r.int(0, 10000), r.int(0, 10000)] : [r.int(0, 10), r.int(0, 7)]; if (!seen.has(String(t))) { seen.add(String(t)); tents.push(t) } }
    return { tents, k: r.int(2, n > 8 ? Math.ceil(n / 4) : Math.min(5, n)) }
  },
  worst: (n) => ({ tents: Array.from({ length: n }, (_, i) => [(i % 40) * 97 + (i % 7), Math.floor(i / 40) * 101 + (i % 11)]), k: 2 }),
  approaches: [{ code: { js: `
function widestGap(tents, k) {
  const n = tents.length;
  const near = Array(n).fill(Infinity), tied = Array(n).fill(false), ropes = [];
  let tent = 0;                                   //@ begin
  for (let round = 1; round < n; round++) {
    tied[tent] = true;
    let next = -1;
    for (let i = 0; i < n; i++) {
      if (tied[i]) continue;
      const dx = tents[i][0] - tents[tent][0], dy = tents[i][1] - tents[tent][1];
      const d = dx * dx + dy * dy;
      if (d < near[i]) near[i] = d;
      if (next < 0 || near[i] < near[next]) next = i;   //@ tie
    }
    ropes.push(near[next]);                       //@ tie
    tent = next;
  }

  ropes.sort((a, b) => b - a);                    //@ sort
  return ropes[k - 2];                            //@ cut
}
` } }],
}
