// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'easy',
  call: {
    name: 'catGetsMilk',
    takes: {
      n: { type: 'int', label: 'Rooms', min: 1, max: 50000, most: 8 },
      open: { type: 'int[][]', label: 'Open doors', min: 0, max: 49999, least: 0, upTo: 50000, most: 10 },
      cat: { type: 'int', label: 'Room of the cat', min: 0, max: 49999 },
      bowl: { type: 'int', label: 'Room of the bowl', min: 0, max: 49999 },
    },
    gives: 'bool',
    valid({ n, open, cat, bowl }) {
      if (open.some((d) => d.length !== 2)) return 'Each door needs two rooms, such as [0, 3].'
      const far = [...open.flat(), cat, bowl].find((x) => x >= n)
      if (far !== undefined) return `There is no room ${far}. With ${n} rooms the last one is ${n - 1}.`
      const same = open.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: a door joins two different rooms.`
    },
  },
  examples: [
    { in: { n: 8, open: [[4, 5], [2, 4], [0, 1], [1, 2], [1, 3], [6, 7]], cat: 0, bowl: 5 }, out: true, why: 'From 0 through 1, 2 and 4 to 5. Room 3 is a dead end, but the cat can turn round there.' },
    { in: { n: 5, open: [[0, 1], [1, 2], [3, 4]], cat: 2, bowl: 3 }, out: false, why: 'The cat gets to 1 and 0. No open door leads from these rooms to 3 or 4.' },
    { in: { n: 4, open: [[3, 1], [3, 0]], cat: 1, bowl: 0 }, out: true, why: 'Through room 3. In which order the two rooms of a door are named does not matter.' },
  ],
  cases: [
    { name: 'One room', in: { n: 1, open: [], cat: 0, bowl: 0 } },
    { name: 'The milk is right here', in: { n: 4, open: [[0, 1], [2, 3]], cat: 2, bowl: 2 } },
    { name: 'All doors are shut', in: { n: 3, open: [], cat: 0, bowl: 2 } },
    { name: 'One door', in: { n: 2, open: [[0, 1]], cat: 1, bowl: 0 } },
    { name: 'The doors are named from the far end', in: { n: 6, open: [[4, 5], [3, 4], [2, 3], [1, 2], [0, 1]], cat: 0, bowl: 5 } },
    { name: 'Round and round, but no way out', in: { n: 7, open: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 6], [6, 3]], cat: 1, bowl: 5 } },
    { name: 'Many dead ends', in: { n: 8, open: [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5], [5, 6], [5, 7]], cat: 0, bowl: 7 } },
    { name: 'The same door twice', in: { n: 3, open: [[0, 1], [1, 0]], cat: 0, bowl: 2 } },
    { name: 'The cat sleeps in the same room', in: { n: 2, open: [], cat: 1, bowl: 1 } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 8), open = r.list(size ?? r.int(0, 9), () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] })
    return { n, open, cat: r.int(0, n - 1), bowl: r.int(0, n - 1) }
  },
  worst: (n) => ({ n, open: nodesOf(n - 1).map((i) => [n - 2 - i, n - 1 - i]), cat: 0, bowl: n - 1 }),
  approaches: [{ code: { js: `
function catGetsMilk(n, open, cat, bowl) {
  const near = Array.from({ length: n }, () => []);   //@ begin
  for (const [a, b] of open) {                 //@ begin
    near[a].push(b);                           //@ begin
    near[b].push(a);                           //@ begin
  }

  const found = Array(n).fill(false);          //@ begin
  found[cat] = true;                           //@ begin
  const pile = [cat];                          //@ begin
  while (pile.length > 0) {
    const room = pile.pop();                   //@ visit
    if (room === bowl) return true; //@ look milk
    for (const other of near[room]) { //@ go
      if (!found[other]) {                     //@ add
        found[other] = true;                   //@ add
        pile.push(other);                      //@ add
      }
    }
  }

  return false;                                //@ end
}
` } }],
}
