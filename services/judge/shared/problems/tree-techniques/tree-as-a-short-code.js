// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const linksOf = (sticks) => { const links = range(0, sticks.length + 1).map(() => []); for (const [a, b] of sticks) { links[a]?.push(b); links[b]?.push(a) } return links }
function search(links, start) {
  const up = links.map(() => -1), order = [start], seen = new Set(order)
  for (const v of order) for (const w of links[v]) if (!seen.has(w)) { seen.add(w); up[w] = v; order.push(w) }
  return { up, order }
}
export default {
  level: 'medium',
  call: {
    name: 'shortCode',
    takes: { sticks: { type: 'int[][]', label: 'Sticks between balls', min: 0, max: 49999, least: 1, upTo: 49999, most: 8 } },
    gives: 'int[]',
    valid({ sticks }) {
      const n = sticks.length + 1
      if (sticks.some((s) => s.length !== 2)) return 'Each stick joins two balls.'
      if (sticks.some((s) => s.some((v) => v >= n))) return `With ${n - 1} sticks there are only the balls 0 to ${n - 1}.`
      if (search(linksOf(sticks), 0).order.length < n) return 'Some ball is not held, or the sticks make a ring. All balls have to hang together without a ring.'
      return undefined
    },
  },
  examples: [
    { in: { sticks: [[7, 3], [1, 7], [3, 6], [4, 1], [6, 0], [6, 2], [5, 4]] }, out: [6, 6, 4, 1, 7, 3], why: 'The balls 0, 2 and 5 have one stick. Pull off 0, it was stuck to 6. Then 2, stuck to 6 as well. Then 5, 4, 1 and 6. The balls 3 and 7 are left.' },
    { in: { sticks: [[0, 1], [1, 2], [2, 3], [3, 4]] }, out: [1, 2, 3], why: 'A single row. Ball 0 comes off first, then 1 is at the end and the smallest, then 2.' },
    { in: { sticks: [[4, 0], [4, 1], [4, 2], [4, 3]] }, out: [4, 4, 4], why: 'All balls are stuck to ball 4, so its number is said each time.' },
  ],
  cases: [
    { name: 'Two balls, nothing to say', in: { sticks: [[1, 0]] } },
    { name: 'Three balls', in: { sticks: [[2, 0], [0, 1]] } },
    { name: 'The largest number comes off first', in: { sticks: [[6, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] } },
    { name: 'The last ball in the middle of a row', in: { sticks: [[0, 3], [3, 5], [5, 6], [6, 4], [4, 1], [1, 2]] } },
    { name: 'All around ball 0', in: { sticks: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]] } },
    { name: 'New ends with larger numbers wait', in: { sticks: [[0, 6], [1, 5], [6, 7], [5, 7], [2, 4], [4, 7], [3, 7]] } },
    { name: 'Two bushes', in: { sticks: [[3, 0], [3, 1], [3, 7], [7, 2], [2, 4], [2, 5], [6, 2]] } },
    { name: 'New ends with small numbers move up', in: { sticks: [[8, 11], [9, 11], [5, 11], [7, 9], [12, 7], [6, 7], [2, 9], [4, 7], [1, 11], [10, 7], [13, 9], [3, 6], [0, 3]] } },
    { name: 'Many ends at the beginning', in: { sticks: [[7, 3], [12, 3], [8, 3], [13, 8], [10, 3], [4, 8], [9, 3], [6, 9], [0, 3], [1, 0], [5, 9], [2, 8], [11, 6]] } },
  ],
  large: [1000, 49999],
  random(r, n) {
    const count = n === undefined ? r.int(1, 8) : n, near = r.chance(0.6), names = r.shuffle(range(0, count + 1))
    return { sticks: r.shuffle(r.list(count, (i) => { const pair = [names[r.int(near ? Math.max(0, i - 2) : 0, i)], names[i + 1]]; return r.chance(0.5) ? pair : pair.reverse() })) }
  },
  worst: (n) => ({ sticks: range(0, n).map((i) => (i ? [i - 1, i] : [n, 0])) }),
  approaches: [{ code: { js: `
function shortCode(sticks) {
  const n = sticks.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of sticks) {
    links[a].push(b);
    links[b].push(a);
  }
  const left = links.map((l) => l.length);
  const order = [n - 1], up = Array(n).fill(-1);   //@ begin
  for (let i = 0; i < n; i++) {
    for (const w of links[order[i]]) {
      if (w === up[order[i]]) continue;
      up[w] = order[i];
      order.push(w);
    }
  }

  const code = [];
  for (let p = 0; code.length < n - 2; p++) {   //@ move
    let v = p;
    while (v <= p && left[v] === 1 && code.length < n - 2) {   //@ chain
      left[v] = 0;
      v = up[v];
      left[v]--;
      code.push(v);                           //@ take
    }
  }
  return code;                                //@ end
}
` } }],
}
