// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const FIRST = [[0, 1], [0, 2], [0, 3]]
const has = (set, hall) => (set >> hall) % 2 === 1
const distances = (n, doors) => {
  const far = upTo(n).map((a) => upTo(n).map((b) => (a === b ? 0 : Infinity)))
  for (const [a, b] of doors) far[a][b] = far[b][a] = 1
  for (const c of upTo(n)) for (const a of upTo(n)) for (const b of upTo(n)) far[a][b] = Math.min(far[a][b], far[a][c] + far[c][b])
  return far
}
const allDoors = (n) => ({ n, doors: upTo(n).flatMap((a) => upTo(a).map((b) => [a, b])) })
export default {
  level: 'hard',
  sections: ['shortest-paths', 'dp-advanced'],
  call: {
    name: 'fewestDoors',
    takes: {
      n: { type: 'int', label: 'Halls', min: 1, max: 12, most: 5 },
      doors: { type: 'int[][]', label: 'Doors between halls', min: 0, max: 11, least: 0, upTo: 66, most: 8 },
    },
    gives: 'int',
    valid({ n, doors }) {
      if (doors.some((x) => x.length !== 2)) return 'Each door needs two halls, such as [0, 3].'
      const off = doors.flat().find((x) => x >= n)
      if (off !== undefined) return `There is no hall ${off}. With ${n} halls the last one is ${n - 1}.`
      if (doors.some(([a, b]) => a === b)) return 'A door has to lead to another hall.'
      if (distances(n, doors)[0].includes(Infinity)) return 'It has to be possible to get from every hall to every other one.'
    },
  },
  examples: [
    { in: { n: 4, doors: FIRST }, out: 4, why: 'He starts in hall 1 and goes 1, 0, 2, 0, 3. If he started in hall 0, he would need 5 doors.' },
    { in: { n: 5, doors: [[0, 1], [0, 2], [0, 4], [1, 2], [1, 3]] }, out: 4, why: 'On the way 4, 0, 2, 1, 3 he comes through each hall just once. Five halls cannot be done with fewer than four doors.' },
    { in: { n: 5, doors: [[0, 1], [0, 2], [0, 3], [3, 4]] }, out: 5, why: 'One way is 1, 0, 2, 0, 3, 4. He goes through hall 0 twice and stops in hall 4, at the end of the longest corridor.' },
  ],
  cases: [
    { name: 'A single hall', in: { n: 1, doors: [] } },
    { name: 'Two halls', in: { n: 2, doors: [[1, 0]] } },
    { name: 'All halls in a row', in: { n: 6, doors: [[3, 1], [1, 5], [5, 0], [0, 4], [4, 2]] } },
    { name: 'Halls in a ring', in: { n: 5, doors: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]] } },
    { name: 'Two middles with small rooms around', in: { n: 6, doors: [[0, 1], [0, 4], [0, 5], [1, 2], [1, 3]] } },
    { name: 'A short corridor and two long ones', in: { n: 6, doors: [[2, 0], [2, 1], [1, 3], [2, 4], [4, 5]] } },
    { name: 'A triangle with a hall at each corner', in: { n: 6, doors: [[0, 1], [1, 2], [2, 0], [0, 3], [1, 4], [2, 5]] } },
    { name: 'A door between any two', in: allDoors(5) },
  ],
  large: [9, 12],
  random(r, n) {
    const size = n || r.int(2, 5), order = r.shuffle(upTo(size)), doors = [], seen = new Set()
    const add = (a, b) => { const key = [a, b].sort((x, y) => x - y).join(); if (a !== b && !seen.has(key)) { seen.add(key); doors.push(r.chance(0.5) ? [a, b] : [b, a]) } }
    for (let i = 1; i < size; i++) add(order[i], order[r.int(Math.max(0, i - 3), i - 1)])
    for (let k = r.int(0, Math.ceil(size / 3)); k > 0; k--) add(r.int(0, size - 1), r.int(0, size - 1))
    return { n: size, doors: r.shuffle(doors) }
  },
  worst: (n) => allDoors(Math.max(1, Math.min(12, n))),
  approaches: [{ code: { js: `
function fewestDoors(n, doors) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of doors) {
    near[a].push(b);
    near[b].push(a);
  }

  const full = 2 ** n - 1;
  const known = Array.from({ length: n }, () => Array(full + 1).fill(false));
  const queue = [];
  for (let hall = 0; hall < n; hall++) {
    known[hall][1 << hall] = true;
    queue.push([hall, 1 << hall, 0]);          //@ begin
  }

  for (const [hall, seen, steps] of queue) {   //@ take
    if (seen === full) return steps;           //@ found
    for (const other of near[hall]) {
      const more = seen | 1 << other;          //@ new
      if (known[other][more]) continue;
      known[other][more] = true;
      queue.push([other, more, steps + 1]);    //@ new
    }
  }
}
` } }],
}
