// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'largestRow',
    takes: { nums: { type: 'int[]', label: 'Numbers on the plates', min: 0, max: 999999999, least: 1, upTo: 100, most: 5 } },
    gives: 'string',
  },
  examples: [
    { in: { nums: [5, 59, 52, 9] }, out: '959552', why: '9, 59, 5, 52 in this order. 5 stands before 52, because 552 is more than 525.' },
    { in: { nums: [121, 12] }, out: '12121', why: '12 before 121 gives 12121, the other way around it is only 12112.' },
    { in: { nums: [0, 0] }, out: '0', why: 'Both plates show 0. The number is 0, written with one digit.' },
  ],
  cases: [
    { name: 'One plate', in: { nums: [70] } },
    { name: 'A single zero', in: { nums: [0] } },
    { name: 'Five zeros', in: { nums: [0, 0, 0, 0, 0] } },
    { name: 'Zeros beside other numbers', in: { nums: [0, 20, 0, 3] } },
    { name: 'The same digit, once, twice, three times', in: { nums: [77, 7, 777, 7] } },
    { name: 'One number begins the other', in: { nums: [83, 8, 838, 830] } },
    { name: 'Alike for a long time', in: { nums: [1211, 121, 12, 1] } },
    { name: 'Repeated, they differ at place 8 only', in: { nums: [11121, 1112] } },
    { name: 'Repeated once, then different', in: { nums: [828, 82, 8] } },
    { name: 'The longest numbers', in: { nums: [999999998, 999999999, 99999, 100000000] } },
  ],
  large: [100],
  random(r, n) {
    if (n === undefined) return { nums: r.chance(0.08) ? r.list(r.int(2, 5), () => 0) : r.list(r.int(1, 5), () => r.int(0, r.pick([3, 30, 130, 999]))) }
    return { nums: r.list(n, () => r.int(0, 10 ** r.int(1, 9) - 1)) }
  },
  worst: (n) => ({ nums: Array.from({ length: n }, (_, i) => Number('312312312'.slice(0, 1 + (i % 9)))) }),
  approaches: [{ code: { js: `
function largestRow(nums) {
  const plates = nums.map(String);
  let length = 0;
  for (const p of plates) length = Math.max(length, 2 * p.length);   //@ begin
  const pairs = plates.map((p) => [p.repeat(length).slice(0, length), p]);   //@ key
  pairs.sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0));   //@ sort
  const row = pairs.map(([key, plate]) => plate).join('');  //@ end
  return row[0] === '0' ? '0' : row;             //@ end
}
` } }],
}
