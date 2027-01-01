// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const FIRST = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5]], SECOND = [[2, 0], [0, 4], [4, 1], [1, 5], [4, 3]]
const nearOf = (bonds) => { const near = upTo(bonds.length + 1).map(() => []); for (const [a, b] of bonds) { near[a].push(b); near[b].push(a) } return near }
function walkFrom(near, start) { const from = near.map(() => -1), order = [start], depth = near.map(() => 0); from[start] = start; for (const a of order) for (const b of near[a]) if (from[b] < 0) { from[b] = a; depth[b] = depth[a] + 1; order.push(b) } return { from, order, depth } }
function fault(bonds) {
  const n = bonds.length + 1
  if (bonds.some((x) => x.length !== 2)) return 'Each bond needs two atoms, such as [0, 3].'
  if (bonds.some(([a, b]) => a === b)) return 'A bond has to join two different atoms.'
  const far = bonds.flat().find((x) => x >= n)
  if (far !== undefined) return `${n - 1} bonds hold ${n} atoms together, so the last one has the number ${n - 1}. There is no atom ${far}.`
  const near = nearOf(bonds)
  if (walkFrom(near, 0).order.length < n) return 'All atoms of a molecule have to hang together, and there may be no ring.'
  if (near.some((x) => x.length > 4)) return 'A carbon atom has at most 4 bonds.'
}
function redrawn(bonds, int) {
  const mix = (xs) => { const out = [...xs]; for (let i = out.length - 1; i > 0; i--) { const j = int(0, i); [out[i], out[j]] = [out[j], out[i]] } return out }
  const to = mix(upTo(bonds.length + 1))
  return mix(bonds).map(([a, b]) => (int(0, 1) ? [to[a], to[b]] : [to[b], to[a]]))
}
function moved(bonds, int) {
  const near = nearOf(bonds), n = near.length, ends = upTo(n).filter((a) => near[a].length === 1), end = ends[int(0, ends.length - 1)]
  const free = upTo(n).filter((a) => a !== end && a !== near[end][0] && near[a].length < 4)
  if (!free.length) return bonds
  return [...bonds.filter((x) => !x.includes(end)), [end, free[int(0, free.length - 1)]]]
}
function grown(n, int, deep) {
  const bonds = [], count = Array(n).fill(0)
  for (let i = 1; i < n; i++) { let a; do a = int(Math.max(0, i - deep), i - 1); while (count[a] > 3); count[a]++; count[i]++; bonds.push([a, i]) }
  return bonds
}
export default {
  level: 'hard',
  sections: ['advanced-graphs'],
  call: {
    name: 'sameMolecule',
    takes: {
      first: { type: 'int[][]', label: 'Bonds in the first drawing', min: 0, max: 9999, least: 1, upTo: 9999, most: 6 },
      second: { type: 'int[][]', label: 'Bonds in the second drawing', min: 0, max: 9999, least: 1, upTo: 9999, most: 6 },
    },
    gives: 'bool',
    valid({ first, second }) {
      const one = fault(first), two = fault(second)
      if (one) return `First drawing: ${one}`
      if (two) return `Second drawing: ${two}`
    },
  },
  examples: [
    { in: { first: FIRST, second: SECOND }, out: false, why: 'Both are a chain of five atoms with one more atom at the side. In the first drawing it hangs on the second atom of the chain, in the second one on the atom in the middle.' },
    { in: { first: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6]], second: [[6, 2], [0, 5], [3, 1], [6, 5], [6, 4], [3, 0]] }, out: true, why: 'Lay A, B, C, D, E, F, G on R, V, U, P, S, Q, T. In both there is a chain of six atoms, and the seventh hangs on the last but one.' },
    { in: { first: [[0, 2], [2, 1], [1, 3]], second: [[1, 0], [1, 3], [2, 1]] }, out: false, why: 'Four atoms each. The first drawing is a chain, in the second one three atoms hang on Q.' },
  ],
  cases: [
    { name: 'A single bond', in: { first: [[0, 1]], second: [[1, 0]] } },
    { name: 'Different numbers of atoms', in: { first: [[0, 1], [1, 2], [2, 3]], second: [[0, 1], [1, 2]] } },
    { name: 'A chain in another order', in: { first: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], second: [[3, 0], [5, 3], [1, 5], [4, 1], [2, 4]] } },
    { name: 'Four atoms around one', in: { first: [[0, 1], [0, 2], [0, 3], [0, 4]], second: [[4, 0], [1, 4], [4, 2], [3, 4]] } },
    { name: 'The side atom sits one place further', in: { first: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6]], second: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6]] } },
    { name: 'The first molecule with other numbers', in: { first: FIRST, second: [[0, 2], [2, 1], [3, 2], [4, 3], [5, 4]] } },
    { name: 'Two atoms in the middle', in: { first: [[0, 1], [1, 2], [2, 3], [1, 4], [1, 5]], second: [[4, 1], [3, 4], [2, 4], [5, 0], [5, 4]] } },
    { name: 'Eight atoms with two side atoms', in: { first: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [2, 7]], second: [[6, 1], [0, 4], [5, 3], [5, 7], [1, 2], [4, 3], [5, 1]] } },
    { name: 'Nine atoms, turned round', in: { first: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [1, 7], [3, 8]], second: [[8, 3], [3, 5], [5, 1], [1, 0], [0, 7], [0, 4], [0, 6], [5, 2]] } },
    { name: 'Ten atoms, the neighbours look alike too', in: { first: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [3, 7], [4, 8], [6, 9]], second: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [3, 7], [4, 8], [8, 9]] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    const int = (a, b) => r.int(a, b), first = grown(n ?? r.int(4, 7), int, n ? 12 : 5)
    return { first, second: redrawn(r.chance(0.5) ? first : moved(first, int), int) }
  },
  worst(n) {
    const size = Math.max(6, n), chain = Math.floor((2 * size) / 3), bonds = upTo(chain - 1).map((i) => [i, i + 1])
    for (let i = chain; i < size; i++) bonds.push([2 * (i - chain) + 1, i])
    let seed = 5
    const int = (a, b) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a + (Math.floor(seed / 65536) % (b - a + 1)) }
    const at = chain + Math.floor((size - chain) / 2), other = bonds.map(([a, b]) => (b === at ? [a + 1, b] : [a, b]))
    return { first: bonds, second: redrawn(other, int) }
  },
  approaches: [{ code: { js: `
function sameMolecule(first, second) {
  const shapes = new Map();

  function middle(bonds) {
    const near = Array.from({ length: bonds.length + 1 }, () => []);
    for (const [a, b] of bonds) {
      near[a].push(b);
      near[b].push(a);
    }
    const left = near.map((x) => x.length);
    const beside = near.map(() => []);

    function shapeOf(a) {
      const key = beside[a].sort((x, y) => x - y).join();
      if (!shapes.has(key)) shapes.set(key, shapes.size + 1);   //@ shape
      return shapes.get(key);
    }

    let ends = [...near.keys()].filter((a) => left[a] === 1);   //@ ends
    let count = near.length;
    while (count > 2) {
      const following = [];
      for (const a of ends) {
        const shape = shapeOf(a);
        for (const b of near[a]) {
          if (left[b] === 0) continue;
          beside[b].push(shape);               //@ off
          left[b]--;
          if (left[b] === 1) following.push(b);
        }
        left[a] = 0;
      }
      count -= ends.length;
      ends = following;
    }
    return ends.map(shapeOf).sort((x, y) => x - y).join();      //@ last
  }

  return middle(first) === middle(second);     //@ end
}
` } }],
}
