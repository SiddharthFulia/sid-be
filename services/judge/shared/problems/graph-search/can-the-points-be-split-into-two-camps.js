// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['advanced-graphs'],
  call: {
    name: 'twoTents',
    takes: {
      n: { type: 'int', label: 'Children', min: 1, max: 50000, most: 8 },
      quarrels: { type: 'int[][]', label: 'Pairs that quarrel', min: 0, max: 49999, least: 0, upTo: 50000, most: 10 },
    },
    gives: 'bool',
    valid({ n, quarrels }) {
      if (quarrels.some((q) => q.length !== 2)) return 'Each entry needs two children, such as [0, 3].'
      const far = quarrels.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no child ${far}. With ${n} children the last one is ${n - 1}.`
      const same = quarrels.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: nobody quarrels with themselves.`
    },
  },
  examples: [
    { in: { n: 6, quarrels: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4]] }, out: true, why: '0 and 2 take the first tent, 1 and 3 the second. 4 quarrels with 3, so 4 goes into the first. 5 can sleep in either.' },
    { in: { n: 5, quarrels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] }, out: false, why: 'Go round from 0: the tents have to alternate. 4 would be in the same tent as 0 then, and these two quarrel.' },
    { in: { n: 4, quarrels: [[0, 1], [2, 3], [1, 3]] }, out: true, why: '0 and 3 in one tent, 1 and 2 in the other.' },
  ],
  cases: [
    { name: 'One child', in: { n: 1, quarrels: [] } },
    { name: 'Two who quarrel', in: { n: 2, quarrels: [[1, 0]] } },
    { name: 'Three who all quarrel', in: { n: 3, quarrels: [[0, 1], [1, 2], [0, 2]] } },
    { name: 'The trouble is far from child 0', in: { n: 7, quarrels: [[0, 1], [2, 3], [4, 5], [5, 6], [6, 4]] } },
    { name: 'The same pair named twice', in: { n: 3, quarrels: [[0, 1], [1, 0], [1, 2]] } },
    { name: 'One child quarrels with all others', in: { n: 6, quarrels: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4]] } },
    { name: 'Two groups meet late', in: { n: 6, quarrels: [[0, 1], [2, 3], [4, 5], [0, 2], [1, 3], [3, 5]] } },
    { name: 'A second group with three in a ring', in: { n: 6, quarrels: [[0, 1], [2, 3], [3, 4], [4, 2], [4, 5]] } },
    { name: 'A ring of seven', in: { n: 7, quarrels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]] } },
    { name: 'Child 0 quarrels with nobody', in: { n: 5, quarrels: [[1, 2], [2, 3], [3, 1], [3, 4]] } },
    { name: 'A pair, and a ring of three apart', in: { n: 5, quarrels: [[0, 1], [2, 3], [3, 4], [4, 2]] } },
    { name: 'Two quarrels far apart', in: { n: 4, quarrels: [[0, 1], [2, 3]] } },
  ],
  large: [18, 2000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 8), side = r.list(n, () => r.chance(0.5)), clean = size || r.chance(0.45), quarrels = []
    const most = size ? n : r.int(1, 9)
    for (let k = 0; k < most; k++) {
      const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n
      if (!clean || side[a] !== side[b]) quarrels.push([a, b])
    }
    return { n, quarrels }
  },
  worst: (n) => ({ n, quarrels: nodesOf(n - 1).map((i) => [i, i + 1]).concat(n > 2 ? [[n - 1, n % 2 ? 0 : 1]] : []) }),
  approaches: [{ code: { js: `
function twoTents(n, quarrels) {
  const near = Array.from({ length: n }, () => []);   //@ begin
  for (const [a, b] of quarrels) {             //@ begin
    near[a].push(b);                           //@ begin
    near[b].push(a);                           //@ begin
  }

  const tent = Array(n).fill(null);            //@ begin
  for (let first = 0; first < n; first++) {
    if (tent[first] !== null) continue;
    tent[first] = 0;                           //@ start
    const queue = [first];                     //@ start
    for (const child of queue) {               //@ take
      for (const other of near[child]) {       //@ take
        if (tent[other] === null) {
          tent[other] = 1 - tent[child];       //@ place
          queue.push(other);                   //@ place
        } else if (tent[other] === tent[child]) {   //@ clash
          return false;                        //@ against
        }
      }
    }
  }

  return true;                                 //@ end
}
` } }],
}
