// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = [[3, 4, 0], [0, 1, 1], [0, 3, 0], [4, 5, 1], [1, 2, 1], [2, 3, 1]]
export default {
  level: 'medium',
  call: {
    name: 'canAllBeTrue',
    takes: {
      n: { type: 'int', label: 'Code names', min: 1, max: 20000, most: 7 },
      notes: { type: 'int[][]', label: 'Notes (a, b, 1 same or 0 not)', min: 0, max: 19999, least: 0, upTo: 40000, most: 7 },
    },
    gives: 'bool',
    valid({ n, notes }) {
      if (notes.some((x) => x.length !== 3)) return 'Each note needs two names and a 1 or 0, such as [0, 3, 1].'
      if (notes.some((x) => x[2] > 1)) return 'The third number of a note is 1 for the same person or 0 for two persons.'
      const far = notes.flatMap(([a, b]) => [a, b]).find((x) => x >= n)
      if (far !== undefined) return `There is no code name ${far}. With ${n} names the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, notes: FIRST }, out: false, why: '0 is 1, 1 is 2 and 2 is 3, so 0 and 3 are one person. But the third note says that they are two.' },
    { in: { n: 4, notes: [[0, 1, 0], [1, 2, 0], [2, 0, 0], [3, 0, 1]] }, out: true, why: 'Three different persons: 0 and 3 are the first, 1 the second, 2 the third. That 0 and 2 both differ from 1 does not make them the same.' },
    { in: { n: 3, notes: [[0, 1, 1], [2, 2, 0]] }, out: false, why: 'Name 2 is said to be a different person from itself. No other note is needed for this contradiction.' },
  ],
  cases: [
    { name: 'No notes', in: { n: 3, notes: [] } },
    { name: 'A name is the same as itself', in: { n: 1, notes: [[0, 0, 1]] } },
    { name: 'A name differs from itself', in: { n: 2, notes: [[1, 1, 0]] } },
    { name: 'The same two, once same and once not', in: { n: 3, notes: [[1, 2, 0], [2, 1, 1]] } },
    { name: 'Five different persons', in: { n: 5, notes: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 0, 0]] } },
    { name: 'The connection comes last', in: { n: 6, notes: [[0, 5, 0], [0, 1, 1], [4, 5, 1], [1, 2, 1], [3, 4, 1], [2, 3, 1]] } },
    { name: 'Two persons with three names each', in: { n: 6, notes: [[0, 2, 1], [2, 4, 1], [1, 3, 1], [3, 5, 1], [0, 1, 0], [4, 5, 0]] } },
    { name: 'One impossible note among good ones', in: { n: 4, notes: [[0, 1, 1], [2, 3, 0], [3, 3, 0], [1, 2, 0]] } },
    { name: 'Two names meet in a third one', in: { n: 5, notes: [[0, 2, 1], [1, 2, 1], [3, 4, 1], [0, 1, 0]] } },
  ],
  large: [40000],
  random(r, n) {
    const m = n || r.int(1, 7), seen = {}, size = n ? Math.max(2, Math.floor(n / 2)) : r.int(2, 6), who = r.ints(size, 1, n ? Math.ceil(size / 40) : 3), honest = r.chance(n ? 1 : 0.55)
    return {
      n: size,
      notes: r.list(m, () => {
        const a = r.int(0, size - 1)
        let b = r.int(0, size - 1)
        if (honest && r.chance(0.6)) for (let k = 0; k < 30 && who[a] !== who[b]; k++) b = (b + 1) % size
        const pair = [Math.min(a, b), Math.max(a, b)].join()
        seen[pair] = (seen[pair] ?? 0) + 1
        return [a, b, honest ? Number(who[a] === who[b]) : r.int(0, 1)]
      }).filter(([a, b]) => n || seen[[Math.min(a, b), Math.max(a, b)].join()] < 3),
    }
  },
  worst(n) {
    const size = Math.max(3, Math.floor(n / 2)), notes = []
    for (let i = 0; i + 2 < size; i++) notes.push([i, i + 1, 1])
    for (let i = 0; notes.length < n; i++) notes.push([i % (size - 1), size - 1, 0])
    return { n: size, notes: notes.slice(0, n) }
  },
  approaches: [{ code: { js: `
function canAllBeTrue(n, notes) {
  const parent = Array.from({ length: n }, (_, i) => i); //@ begin

  function top(name) {
    while (parent[name] !== name) {
      parent[name] = parent[parent[name]];
      name = parent[name];
    }
    return name;
  }

  for (const [a, b, same] of notes) {
    if (same) {                                //@ same
      parent[top(b)] = top(a);                 //@ join
    }
  }

  for (const [a, b, same] of notes) {
    if (!same && top(a) === top(b)) {          //@ differ
      return false;                            //@ clash
    }
  }
  return true;                                 //@ fine
}
` } }],
}
