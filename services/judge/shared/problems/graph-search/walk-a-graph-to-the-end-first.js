// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lists = (n, pairs) => {
  const near = Array.from({ length: n }, () => [])
  for (const [a, b] of pairs) { near[a].push(b); near[b].push(a) }
  return near.map((l) => l.sort((a, b) => a - b))
}
export default {
  level: 'easy',
  call: {
    name: 'exploreCave',
    takes: {
      near: { type: 'int[][]', label: 'Neighbours of each chamber', min: 0, max: 19999, least: 1, upTo: 20000, most: 9 },
      entrance: { type: 'int', label: 'Entrance', min: 0, max: 19999 },
    },
    gives: 'int[]',
    valid({ near, entrance }) {
      const n = near.length
      if (entrance >= n) return `There is no chamber ${entrance}. With ${n} chambers the last one is ${n - 1}.`
      const passages = new Set()
      for (let a = 0; a < n; a++) for (let i = 0; i < near[a].length; i++) {
        const b = near[a][i]
        if (b >= n) return `There is no chamber ${b}. With ${n} chambers the last one is ${n - 1}.`
        if (a === b) return `Chamber ${a} cannot be its own neighbour.`
        if (i && near[a][i - 1] >= b) return `The neighbours of ${a} have to stand in rising order.`
        passages.add(a * n + b)
      }
      for (let a = 0; a < n; a++) for (const b of near[a]) if (!passages.has(b * n + a)) return `${b} is a neighbour of ${a}, so ${a} has to be one of ${b} too.`
    },
  },
  examples: [
    { in: { near: lists(6, [[3, 0], [3, 4], [0, 5], [0, 2], [2, 4], [4, 1]]), entrance: 3 }, out: [3, 0, 2, 4, 1, 5], why: 'From 3 you go to 0, 2, 4 and 1, where the way ends. Only back in 0 is there another new chamber: 5.' },
    { in: { near: [[1], [0, 2], [1], []], entrance: 1 }, out: [1, 0, 2], why: 'Chamber 0 is a dead end. You go back to 1 and then on to 2. No passage leads to 3, so it is left out.' },
    { in: { near: lists(5, [[0, 2], [2, 1], [1, 3], [3, 4], [4, 0]]), entrance: 0 }, out: [0, 2, 1, 3, 4], why: 'The passages form a ring. You walk all the way round, although 4 lies right next to the entrance.' },
  ],
  cases: [
    { name: 'One chamber', in: { near: [[]], entrance: 0 } },
    { name: 'A chain, entered at its end', in: { near: lists(6, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]), entrance: 5 } },
    { name: 'All around one chamber', in: { near: lists(6, [[2, 0], [2, 1], [2, 3], [2, 4], [2, 5]]), entrance: 2 } },
    { name: 'Everything is connected', in: { near: lists(5, [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]), entrance: 3 } },
    { name: 'A neighbour that comes last', in: { near: lists(6, [[0, 1], [0, 5], [1, 2], [2, 3], [3, 4], [4, 5]]), entrance: 0 } },
    { name: 'Two ways to the same chamber', in: { near: lists(4, [[0, 1], [0, 2], [1, 2], [1, 3]]), entrance: 0 } },
    { name: 'Two dead ends', in: { near: lists(7, [[0, 6], [6, 1], [6, 2], [1, 3], [2, 4], [4, 5]]), entrance: 0 } },
    { name: 'The entrance has the largest number', in: { near: lists(8, [[7, 2], [7, 5], [2, 6], [6, 0], [5, 1], [1, 3], [3, 4]]), entrance: 7 } },
  ],
  large: [2000, 20000],
  random(r, n) {
    const size = n ?? r.int(2, 9), most = n ? 2 * n : r.int(1, Math.min(10, (size * (size - 1)) / 2)), pairs = new Map()
    while (pairs.size < most) { const a = r.int(0, size - 1), b = r.int(0, size - 1); if (a !== b) pairs.set(Math.min(a, b) * size + Math.max(a, b), [a, b]) }
    return { near: lists(size, [...pairs.values()]), entrance: r.int(0, size - 1) }
  },
  worst: (n) => ({ near: Array.from({ length: n }, (_, i) => [i - 1, i + 1].filter((x) => x >= 0 && x < n)), entrance: 0 }),
  approaches: [{ code: { js: `
function exploreCave(near, entrance) {
  const seen = Array(near.length).fill(false);   //@ begin
  seen[entrance] = true;                       //@ begin
  const place = Array(near.length).fill(0);    //@ begin
  const order = [entrance], path = [entrance]; //@ begin

  while (path.length > 0) {
    const here = path[path.length - 1];
    if (place[here] === near[here].length) {   //@ back
      path.pop();                              //@ back
      continue;
    }
    const other = near[here][place[here]];     //@ look
    place[here]++;                             //@ look
    if (!seen[other]) {
      seen[other] = true;                      //@ go
      order.push(other);                       //@ go
      path.push(other);                        //@ go
    }
  }

  return order;                                //@ end
}
` } }],
}
