// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'sortParcels',
    takes: { nums: { type: 'int[]', label: 'Numbers', min: 0, max: 999999999, least: 0, upTo: 100000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nums: [52, 417, 8, 452, 90, 412, 58] }, out: [8, 52, 58, 90, 412, 417, 452], why: 'The numbers have different lengths. 8 has no tens and no hundreds, which counts as 0 there.' },
    { in: { nums: [300, 21, 4, 300] }, out: [4, 21, 300, 300], why: 'As text, 21 and 300 would come before 4. As numbers they do not. Both 300 stay.' },
    { in: { nums: [31, 30, 13, 3] }, out: [3, 13, 30, 31], why: '30 and 31 fall into the same box for their tens. Only the ones tell them apart.' },
  ],
  cases: [
    { name: 'No parcels', in: { nums: [] } },
    { name: 'One number', in: { nums: [40] } },
    { name: 'Only zeros', in: { nums: [0, 0, 0] } },
    { name: 'The same digits in every order', in: { nums: [321, 123, 231, 213, 312, 132] } },
    { name: 'Zeros inside and at the end', in: { nums: [1000, 10, 101, 1, 0, 110] } },
    { name: 'The largest is a one with zeros behind', in: { nums: [100, 7, 99, 20] } },
    { name: 'One long number among short ones', in: { nums: [5, 999999999, 3, 40] } },
    { name: 'Only the first digit differs', in: { nums: [700000001, 500000001, 600000001] } },
    { name: 'Falling', in: { nums: [96, 85, 74, 63, 52, 41, 30] } },
  ],
  large: [1000, 100000],
  random(r, n) { return { nums: n === undefined ? r.list(r.int(0, 8), () => r.int(0, r.pick([9, 99, 999]))) : r.ints(n, 0, 999999999) } },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => 999999999 - ((i * 7919) % n) * 1000) }),
  approaches: [{ code: { js: `
function sortParcels(nums) {
  let list = [...nums], largest = 0;
  for (const x of nums) largest = Math.max(largest, x);   //@ begin
  for (let unit = 1; largest / unit >= 1; unit *= 100) {  //@ begin
    const next = Array(100).fill(0);
    for (const x of list) next[Math.floor(x / unit) % 100]++;   //@ count
    let place = 0;
    for (let g = 0; g < 100; g++) {              //@ start
      const many = next[g];                      //@ start
      next[g] = place;                           //@ start
      place += many;
    }
    const sorted = Array(list.length).fill(0);
    for (const x of list) {
      const g = Math.floor(x / unit) % 100;      //@ place
      sorted[next[g]++] = x;                     //@ place
    }
    list = sorted;
  }
  return list;                                   //@ end
}
` } }],
}
