// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['two-pointers'],
  call: {
    name: 'countHalved',
    takes: { water: { type: 'int[]', label: 'Water', min: 0, max: 2000000000, least: 0, upTo: 50000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { water: [60, 25, 90, 40, 20, 35, 10, 45] }, out: 10, why: '60 is more than twice 25, 20 and 10. 25 and 40 each count with 10. 90 counts with 40, 20, 35 and 10, and 35 with 10. That is 3 + 1 + 4 + 1 + 1 = 10.' },
    { in: { water: [5, 2, 1] }, out: 2, why: '5 is more than twice 2 and more than twice 1. 2 is exactly twice 1, so that pair does not count.' },
    { in: { water: [10, 30, 50, 70] }, out: 0, why: 'The water only rises. The larger number would have to stand in front.' },
  ],
  cases: [
    { name: 'No weeks', in: { water: [] } },
    { name: 'One week', in: { water: [8] } },
    { name: 'All the same', in: { water: [7, 7, 7, 7] } },
    { name: 'Nothing left', in: { water: [0, 3, 0, 1, 0, 0] } },
    { name: 'Exactly half each time', in: { water: [80, 40, 20, 10, 5] } },
    { name: 'Just above and just below twice', in: { water: [21, 19, 20, 10, 9, 11] } },
    { name: 'Falling fast', in: { water: [99, 40, 15, 6, 2, 0] } },
    { name: 'Doubles beyond 32 bits', in: { water: [2000000000, 1100000000, 1999999999, 999999999, 1500000000, 1] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 8)) { return { water: r.ints(n, 0, n > 8 ? 2000000000 : r.pick([9, 30, 99])) } },
  worst: (n) => ({ water: range(0, n).map((i) => (n - i) * 40000) }),
  approaches: [{ code: { js: `
function countHalved(water) {
  return sortAndCount([...water], 0, water.length);   //@ end
}

function sortAndCount(list, from, to) {
  if (to - from < 2) return 0;                   //@ single
  const middle = (from + to) >> 1;
  let count = sortAndCount(list, from, middle) + sortAndCount(list, middle, to);
  for (let i = from, j = middle; i < middle; i++) {
    while (j < to && list[i] > 2 * list[j]) j++; //@ walk on
    count += j - middle;                         //@ add
  }
  const merged = [];
  for (let i = from, j = middle; i < middle || j < to;) {
    const left = j === to || (i < middle && list[i] <= list[j]);
    merged.push(left ? list[i++] : list[j++]);   //@ merge
  }
  for (const x of merged) list[from++] = x;      //@ merge
  return count;
}
` } }],
}
