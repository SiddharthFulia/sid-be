// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
const spot = ([x, y]) => `(${x}, ${y})`
const head = ([x, y]) => `${x}, ${y}`
export default {
  level: 'medium',
  sections: ['geometry'],
  call: {
    name: 'leastCable',
    takes: { houses: { type: 'int[][]', label: 'Houses (east, north)', min: 0, max: 10000, least: 1, upTo: 1000, most: 6 } },
    gives: 'int',
    valid({ houses }) {
      if (houses.some((h) => h.length !== 2)) return 'Each house needs two numbers, such as [4, 3].'
      const seen = new Set()
      for (const h of houses) { if (seen.has(head(h))) return `Two houses stand at ${spot(h)}. Each corner has room for one.`; seen.add(head(h)) }
    },
  },
  examples: [
    { in: { houses: [[7, 0], [5, 5], [0, 3], [5, 1], [8, 2], [0, 1]] }, out: 17, why: 'From (5, 1) cables go to (7, 0), (5, 5) and (0, 1), that is 3 + 4 + 5 blocks. (8, 2) is connected over (7, 0) with 3 blocks and (0, 3) over (0, 1) with 2.' },
    { in: { houses: [[1, 5], [4, 3]] }, out: 5, why: 'A single cable, 3 blocks to the east and 2 to the south.' },
    { in: { houses: [[2, 0], [0, 2], [2, 2], [4, 2], [2, 4]] }, out: 8, why: 'Four cables of 2 blocks each leave the house in the middle.' },
  ],
  cases: [
    { name: 'One house', in: { houses: [[3, 3]] } },
    { name: 'A street in mixed order', in: { houses: [[6, 0], [0, 0], [9, 0], [2, 0], [5, 0]] } },
    { name: 'As far apart as possible', in: { houses: [[0, 0], [10000, 10000]] } },
    { name: 'The corners of a square', in: { houses: [[0, 0], [0, 4], [4, 0], [4, 4]] } },
    { name: 'Two groups far apart', in: { houses: [[0, 0], [1, 1], [0, 2], [90, 0], [91, 1], [90, 2]] } },
    { name: 'A diagonal', in: { houses: [[0, 0], [2, 2], [4, 4], [6, 6], [8, 8]] } },
    { name: 'Up and down from west to east', in: { houses: [[0, 0], [1, 9], [2, 0], [3, 9], [4, 0]] } },
  ],
  large: [1000],
  random(r, n = r.int(1, 6)) {
    const seen = new Map(), top = n > 6 ? 10000 : 9
    while (seen.size < n) { const h = [r.int(0, top), r.int(0, top)]; seen.set(head(h), h) }
    return { houses: [...seen.values()] }
  },
  worst: (n) => ({ houses: nodesOf(n).map((i) => [(i * 7919) % 10001, (i * 6007 + (i % 13) * 71) % 10001]) }),
  approaches: [{ code: { js: `
function leastCable(houses) {
  const gap = houses.map(() => Infinity);        //@ begin
  gap[0] = 0;                                    //@ begin
  const waiting = new Set(houses.keys());        //@ begin
  let total = 0;
  while (waiting.size > 0) {
    let next = -1;
    for (const i of waiting) {                   //@ take
      if (next < 0 || gap[i] < gap[next]) next = i;   //@ take
    }
    waiting.delete(next);                        //@ take
    total += gap[next];                          //@ take
    const [x, y] = houses[next];
    for (const i of waiting) {                   //@ update
      const far = Math.abs(x - houses[i][0]) + Math.abs(y - houses[i][1]);   //@ update
      if (far < gap[i]) gap[i] = far;            //@ update
    }
  }
  return total;                                  //@ end
}
` } }],
}
