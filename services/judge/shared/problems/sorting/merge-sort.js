// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'sortByDistance',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: -1000000, max: 1000000, least: 0, upTo: 100000, most: 9 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [4, -2, 5, 2, -4, 1, -3] }, out: [1, -2, 2, -3, 4, -4, 5], why: '1 is nearest to zero, 5 is farthest away. -2 stands before 2 in the list, so it comes first again, and 4 comes before -4.' },
    { in: { nums: [3, -3, 3] }, out: [3, -3, 3], why: 'All three are equally far from zero. Nothing may move.' },
    { in: { nums: [10, 0, -1] }, out: [0, -1, 10], why: 'The distances are 10, 0 and 1.' },
  ],
  cases: [
    { name: 'Empty list', in: { nums: [] } },
    { name: 'One number', in: { nums: [-6] } },
    { name: 'Two in the wrong order', in: { nums: [8, 3] } },
    { name: 'A number and its opposite', in: { nums: [-5, 5, 5, -5, 5] } },
    { name: 'Farthest first', in: { nums: [9, 8, -7, 6, -5, 4, 3, 2] } },
    { name: 'Sorted already', in: { nums: [0, 1, -1, 2, -3, 3, 8] } },
    { name: 'Smallest and largest values', in: { nums: [1000000, 7, -1000000, 1000000, 0] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 9)) { const most = Math.min(1000000, Math.max(7, n)); return { nums: r.ints(n, -most, most) } },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => (i % 2 ? i - n : n - i)) }),
  approaches: [{ code: { js: `
function sortByDistance(nums) {
  const list = [...nums];
  let width = 1;                                        //@ begin
  while (width < list.length) {
    for (let from = 0; from + width < list.length; from += 2 * width) {
      const to = Math.min(from + 2 * width, list.length);   //@ merge
      merge(list, from, from + width, to);              //@ merge
    }
    width *= 2;                                         //@ double
  }
  return list;                                          //@ end
}

function merge(list, from, middle, to) {
  const merged = [];
  let i = from, j = middle;
  while (i < middle || j < to) {
    if (j === to || (i < middle && Math.abs(list[i]) <= Math.abs(list[j]))) {
      merged.push(list[i++]);
    } else {
      merged.push(list[j++]);
    }
  }
  for (const x of merged) list[from++] = x;
}
` } }],
}
