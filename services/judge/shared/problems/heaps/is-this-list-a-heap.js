// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['binary-trees', 'design'],
  call: {
    name: 'isHeap',
    takes: { values: { type: 'int[]', label: 'Values', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 14 } },
    gives: 'bool',
  },
  examples: [
    { in: { values: [3, 8, 5, 12, 9, 4] }, out: false, why: 'The 4 at place 5 stands directly below the 5 at place 2, and 5 is larger than 4. All other pairs are in order.' },
    { in: { values: [1, 5, 2, 7, 5, 6, 2] }, out: true, why: 'The list is not sorted, but it does not have to be. 5 above 5 and 2 above 2 are allowed as well.' },
    { in: { values: [2, 6, 3, 9, 4] }, out: false, why: 'Below the 6 stand 9 and 4. With 9 all is well, with 4 it is not.' },
  ],
  cases: [
    { name: 'Empty list', in: { values: [] } },
    { name: 'One value', in: { values: [7] } },
    { name: 'Two values, the larger one on top', in: { values: [2, 1] } },
    { name: 'All the same', in: { values: [4, 4, 4, 4, 4] } },
    { name: 'Falling order', in: { values: [9, 7, 5, 3] } },
    { name: 'The root is larger than its right child', in: { values: [3, 5, 1] } },
    { name: 'The last value has no brother', in: { values: [1, 2, 3, 0] } },
    { name: 'Only the lowest level is wrong', in: { values: [0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 1] } },
    { name: 'Smallest and largest values', in: { values: [-1000000000, 1000000000, -1000000000, 1000000000] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 14)) {
    const values = []
    for (let i = 0; i < n; i++) values.push(i ? values[(i - 1) >> 1] + r.int(0, 4) : r.int(-3, 6))
    if (n > 1 && r.chance(0.55)) { const i = r.int(1, n - 1); values[i] = values[(i - 1) >> 1] - r.int(1, 3) }
    return { values }
  },
  worst: (n) => ({ values: Array.from({ length: n }, (_, i) => i) }),
  approaches: [{ code: { js: `
function isHeap(values) {
  const n = values.length;
  let i = 0;
  while (2 * i + 1 < n) {                               //@ look
    const left = 2 * i + 1, right = 2 * i + 2;          //@ look
    if (values[i] > values[left]) return false; //@ left fine
    if (right < n && values[i] > values[right]) { //@ right fine
      return false;                                     //@ right
    }
    i++;                                                //@ fine
  }
  return true;                                          //@ end
}
` } }],
}
