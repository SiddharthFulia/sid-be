// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'whereTheyMeet',
    takes: {
      flows: { type: 'int[]', label: 'Each river flows into', min: -1, max: 49999, least: 1, upTo: 50000, most: 9 },
      pairs: { type: 'int[][]', label: 'Pairs of rivers', min: 0, max: 49999, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[]',
    valid({ flows, pairs }) {
      if (flows[0] !== -1) return 'River 0 runs into the sea, so its entry is -1.'
      const odd = flows.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `River ${odd} has to flow into a river with a smaller number, from 0 to ${odd - 1}.`
      if (pairs.some((p) => p.length !== 2)) return 'Each pair names two rivers.'
      if (pairs.some((p) => p.some((v) => v >= flows.length))) return `Pairs: the last river is number ${flows.length - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { flows: [-1, 0, 0, 1, 1, 3, 3, 4, 5], pairs: [[8, 7], [6, 8], [5, 3], [8, 2]] }, out: [1, 3, 3, 0], why: 'From 8 the cork floats through 5, 3, 1, 0 and from 7 through 4, 1, 0. River 1 is the first in both rows. River 5 flows into 3, so the pair 5 and 3 meets in 3 itself.' },
    { in: { flows: [-1, 0, 1, 2, 3], pairs: [[4, 1], [2, 2]] }, out: [1, 2], why: 'One long river after the other. Both corks of the second pair fall into the same river, so they are together from the beginning.' },
    { in: { flows: [-1, 0, 1, 1, 2, 3, 4, 5, 0], pairs: [[6, 7], [8, 6], [4, 5]] }, out: [1, 0, 1], why: 'The corks of 6 and 7 are apart for three rivers each and meet in 1. River 8 flows straight into 0, so that pair only meets there.' },
  ],
  cases: [
    { name: 'A single river', in: { flows: [-1], pairs: [[0, 0]] } },
    { name: 'The same river twice', in: { flows: [-1, 0, 1, 1], pairs: [[3, 3], [2, 2], [0, 0]] } },
    { name: 'One long chain', in: { flows: range(-1, 40), pairs: [[39, 7], [0, 38], [21, 22], [40, 31]] } },
    { name: 'One flows into the other', in: { flows: [-1, 0, 1, 2, 1], pairs: [[3, 1], [1, 3], [0, 4], [2, 3]] } },
    { name: 'Every river flows into river 0', in: { flows: [-1, 0, 0, 0, 0, 0], pairs: [[1, 5], [4, 2], [3, 0]] } },
    { name: 'Two chains that part at the sea', in: { flows: [-1, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8], pairs: [[9, 10], [9, 8], [10, 2]] } },
    { name: 'Same depth, far apart', in: { flows: [-1, 0, 1, 2, 2, 3, 4, 5, 6], pairs: [[7, 8], [5, 6], [5, 8], [7, 4]] } },
    { name: 'All pairs of six rivers', in: { flows: [-1, 0, 1, 1, 0, 4], pairs: range(0, 6).flatMap((a) => range(0, 6).map((b) => [a, b])) } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const small = n === undefined, size = small ? r.int(1, 9) : n, near = r.chance(0.6)
    return {
      flows: r.list(size, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)),
      pairs: r.list(small ? r.int(1, 4) : n, () => [r.int(0, size - 1), r.int(0, size - 1)]),
    }
  },
  worst: (n) => ({ flows: range(0, n).map((i) => (i < 2 ? i - 1 : i - 2 || 0)), pairs: range(0, n).map((i) => [n - 1 - (i % 2), Math.max(0, n - 2 - (i % 3))]) }),
  approaches: [{ code: { js: `
function whereTheyMeet(flows, pairs) {
  const n = flows.length, kids = flows.map(() => []);
  for (let i = n - 1; i > 0; i--) kids[flows[i]].push(i);

  const place = Array(n).fill(0), order = [], into = [], waiting = [0];
  while (waiting.length) {
    const v = waiting.pop();
    place[v] = order.length;                          //@ visit
    order.push(v);                                    //@ visit
    into.push(v ? place[flows[v]] : 0);               //@ visit
    for (const kid of kids[v]) waiting.push(kid);
  }

  const least = [into];
  for (let half = 1; 2 * half <= n; half *= 2) {
    const last = least[least.length - 1], next = [];
    for (let i = 0; i + half < last.length; i++) {
      next.push(Math.min(last[i], last[i + half]));   //@ table
    }
    least.push(next);
  }

  return pairs.map(([a, b]) => {
    const lo = Math.min(place[a], place[b]);          //@ places
    const hi = Math.max(place[a], place[b]);          //@ places
    if (lo === hi) return a;
    const j = 31 - Math.clz32(hi - lo);               //@ smallest
    const low = Math.min(least[j][lo + 1], least[j][hi - 2 ** j + 1]);   //@ smallest
    return order[low];                                //@ answer
  });
}
` } }],
}
