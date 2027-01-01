// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'hasCircle',
    takes: {
      n: { type: 'int', label: 'Cells', min: 1, max: 50000, most: 8 },
      uses: { type: 'int[][]', label: 'Who uses whom', min: 0, max: 49999, least: 0, upTo: 50000, most: 10 },
    },
    gives: 'bool',
    valid({ n, uses }) {
      if (uses.some((u) => u.length !== 2)) return 'Each entry needs two cells, such as [0, 3].'
      const far = uses.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no cell ${far}. With ${n} cells the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, uses: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [4, 5], [5, 2]] }, out: true, why: '2 needs 4, 4 needs 5, and 5 needs 2 again.' },
    { in: { n: 4, uses: [[0, 1], [0, 2], [1, 3], [2, 3]] }, out: false, why: 'Two ways lead from 0 to 3, but no arrow leads back. 3 comes first, then 1 and 2, and 0 at the end.' },
    { in: { n: 2, uses: [[0, 1], [1, 1]] }, out: true, why: 'Cell 1 uses itself, and that alone is a circle.' },
  ],
  cases: [
    { name: 'One cell', in: { n: 1, uses: [] } },
    { name: 'One cell that uses itself', in: { n: 1, uses: [[0, 0]] } },
    { name: 'Nobody uses anybody', in: { n: 5, uses: [] } },
    { name: 'Two cells use each other', in: { n: 3, uses: [[2, 1], [1, 2]] } },
    { name: 'A chain against the numbers', in: { n: 5, uses: [[4, 3], [3, 2], [2, 1], [1, 0]] } },
    { name: 'A circle far from cell 0', in: { n: 7, uses: [[0, 1], [1, 2], [3, 4], [4, 5], [5, 6], [6, 3]] } },
    { name: 'Cell 0 stands before the circle', in: { n: 5, uses: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]] } },
    { name: 'A short cut, no circle', in: { n: 5, uses: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 4], [1, 3]] } },
    { name: 'One arrow the other way round', in: { n: 4, uses: [[0, 1], [1, 2], [2, 3], [0, 3]] } },
    { name: 'A circle through all cells', in: { n: 6, uses: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] } },
  ],
  large: [2000, 50000],
  random(r, n) {
    if (n) { const mix = r.shuffle(nodesOf(n)); return { n, uses: r.list(n, () => { const a = r.int(0, n - 2); return [mix[a], mix[r.int(a + 1, Math.min(n - 1, a + 50))]] }) } }
    n = r.int(2, 7)
    const mix = r.shuffle(nodesOf(n)), uses = []
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (uses.length < 8 && r.chance(0.4)) uses.push([mix[a], mix[b]])
    if (r.chance(0.55)) uses.push([r.int(0, n - 1), r.int(0, n - 1)])
    return { n, uses: r.shuffle(uses) }
  },
  worst: (n) => ({ n, uses: Array.from({ length: n }, (_, i) => (i < n - 1 ? [i, i + 1] : [0, n - 1])) }),
  approaches: [{ code: { js: `
function hasCircle(n, uses) {
  const needs = Array.from({ length: n }, () => []);   //@ begin
  for (const [a, b] of uses) needs[a].push(b); //@ begin

  const state = Array(n).fill("new");          //@ begin
  for (let start = 0; start < n; start++) {
    if (state[start] !== "new") continue;
    state[start] = "open";                     //@ start
    const way = [start];                       //@ start
    while (way.length > 0) {
      const cell = way[way.length - 1];
      if (needs[cell].length === 0) {          //@ leave
        state[cell] = "done";                  //@ leave
        way.pop();                             //@ leave
        continue;
      }
      const other = needs[cell].pop();         //@ next
      if (state[other] === "open") return true;   //@ circle
      if (state[other] === "new") {
        state[other] = "open";                 //@ go
        way.push(other);                       //@ go
      }
    }
  }

  return false;                                //@ end
}
` } }],
}
