// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lists = (n, pairs) => {
  const near = Array.from({ length: n }, () => [])
  for (const [a, b] of pairs) { near[a].push(b); near[b].push(a) }
  return near.map((l) => l.sort((a, b) => a - b))
}
export default {
  level: 'easy',
  sections: ['stacks-and-queues', 'shortest-paths'],
  call: {
    name: 'hutsByDay',
    takes: {
      near: { type: 'int[][]', label: 'Neighbours of each hut', min: 0, max: 19999, least: 1, upTo: 20000, most: 9 },
      start: { type: 'int', label: 'Start', min: 0, max: 19999 },
    },
    gives: 'int[][]',
    valid({ near, start }) {
      const n = near.length
      if (start >= n) return `There is no hut ${start}. With ${n} huts the last one is ${n - 1}.`
      const paths = new Set()
      for (let a = 0; a < n; a++) for (const b of near[a]) {
        if (b >= n) return `There is no hut ${b}. With ${n} huts the last one is ${n - 1}.`
        if (a === b) return `Hut ${a} cannot be its own neighbour.`
        if (paths.size === paths.add(a * n + b).size) return `Hut ${b} stands twice among the neighbours of ${a}.`
      }
      for (let a = 0; a < n; a++) for (const b of near[a]) if (!paths.has(b * n + a)) return `${b} is a neighbour of ${a}, so ${a} has to be one of ${b} too.`
    },
  },
  examples: [
    { in: { near: lists(8, [[2, 0], [2, 4], [0, 4], [0, 1], [4, 5], [1, 3], [3, 5], [6, 7]]), start: 2 }, out: [[2], [0, 4], [1, 5], [3]], why: 'From 2 you reach 0 and 4 on day 1. The next day leads to 1 and 5, and only then to 3. No path goes to 6 and 7.' },
    { in: { near: lists(5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]), start: 0 }, out: [[0], [1, 4], [2, 3]], why: 'The huts stand in a ring. You can set out in either direction, so 3 is two days away and not three.' },
    { in: { near: [[], [2], [1]], start: 0 }, out: [[0]], why: 'Hut 0 has no neighbour. You stay where you are.' },
  ],
  cases: [
    { name: 'One hut', in: { near: [[]], start: 0 } },
    { name: 'A chain, begun at its end', in: { near: lists(6, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]), start: 5 } },
    { name: 'A chain, begun in the middle', in: { near: lists(7, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]), start: 3 } },
    { name: 'All around one hut', in: { near: lists(6, [[4, 0], [4, 1], [4, 2], [4, 3], [4, 5]]), start: 1 } },
    { name: 'Everybody is a neighbour', in: { near: lists(4, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]), start: 2 } },
    { name: 'A short and a long way', in: { near: lists(6, [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 4]]), start: 0 } },
    { name: 'Two valleys', in: { near: lists(7, [[0, 1], [1, 2], [3, 4], [4, 5], [5, 6], [6, 3]]), start: 4 } },
  ],
  large: [2000, 20000],
  random(r, n) {
    const size = n ?? r.int(2, 9), most = n ? 2 * n : r.int(1, Math.min(10, (size * (size - 1)) / 2)), pairs = new Map()
    while (pairs.size < most) { const a = r.int(0, size - 1), b = r.int(0, size - 1); if (a !== b) pairs.set(Math.min(a, b) * size + Math.max(a, b), [a, b]) }
    return { near: lists(size, [...pairs.values()]), start: r.int(0, size - 1) }
  },
  worst: (n) => ({ near: Array.from({ length: n }, (_, i) => [i - 1, i + 1].filter((x) => x >= 0 && x < n)), start: 0 }),
  same: 'any order inside',
  approaches: [{ code: { js: `
function hutsByDay(near, start) {
  const day = Array(near.length).fill(-1);     //@ begin
  day[start] = 0;                              //@ begin
  const waiting = [start];                     //@ begin
  const days = [];

  // The queue begins at \`front\`. Nothing is moved when a hut leaves.
  for (let front = 0; front < waiting.length; front++) {
    const hut = waiting[front];                //@ take
    if (day[hut] === days.length) days.push([]);   //@ take new
    days[day[hut]].push(hut);                  //@ take
    for (const other of near[hut]) {           //@ look
      if (day[other] === -1) {                 //@ look
        day[other] = day[hut] + 1;             //@ join
        waiting.push(other);                   //@ join
      }
    }
  }

  return days;                                 //@ end
}
` } }],
}
