// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const NAMES = ['north', 'east', 'south']
const rising = (r, n, most) => r.ints(n, 1, most).sort((a, b) => a - b)
export default {
  level: 'easy',
  sections: ['binary-search'],
  call: {
    name: 'heardByAll',
    takes: {
      north: { type: 'int[]', label: 'Heard in the north', min: 1, max: 1000000, least: 0, upTo: 100000, most: 8 },
      east: { type: 'int[]', label: 'Heard in the east', min: 1, max: 1000000, least: 0, upTo: 100000, most: 8 },
      south: { type: 'int[]', label: 'Heard in the south', min: 1, max: 1000000, least: 0, upTo: 100000, most: 8 },
    },
    valid(lists) {
      const name = NAMES.find((key) => lists[key].some((x, i) => i && x < lists[key][i - 1]))
      return name && `Heard in the ${name}: write the seconds in rising order.`
    },
    gives: 'int[]',
  },
  examples: [
    { in: { north: [3, 8, 8, 14, 21, 30], east: [5, 8, 14, 19, 21], south: [2, 8, 8, 21, 25, 30] }, out: [8, 21], why: 'All three have 8 and 21. The 14 is missing in the south, the 30 in the east. The 8 is in two lists twice, but it is one second and comes up once.' },
    { in: { north: [4, 9, 20], east: [9, 12], south: [4, 12] }, out: [], why: 'The seconds 4, 9 and 12 were each heard by two microphones, but none of them by all three.' },
    { in: { north: [7, 7, 7], east: [1, 7, 7], south: [7, 7, 9] }, out: [7], why: 'All three have the 7 at least twice. It is still a single second.' },
  ],
  cases: [
    { name: 'One list is empty', in: { north: [2, 5], east: [], south: [2, 5] } },
    { name: 'Three times the same list', in: { north: [2, 6, 11], east: [2, 6, 11], south: [2, 6, 11] } },
    { name: 'One second each, all equal', in: { north: [9], east: [9], south: [9] } },
    { name: 'Only the last one is common', in: { north: [1, 2, 3, 40], east: [40], south: [5, 6, 40] } },
    { name: 'Only the first one is common', in: { north: [1, 8, 9], east: [1, 3, 4], south: [1, 5] } },
    { name: 'One list ends long before the others', in: { north: [1, 2], east: [2, 5, 6, 7], south: [2, 5, 6, 7] } },
    { name: 'The same second at three places', in: { north: [6, 7, 8], east: [1, 2, 8], south: [8, 9] } },
    { name: 'Repeated in one list only', in: { north: [4, 4, 4, 5], east: [4, 5], south: [4, 5] } },
    { name: 'Three entries, but only two lists', in: { north: [5, 5, 9], east: [5, 9], south: [7, 9] } },
    { name: 'First and last second allowed', in: { north: [1, 1000000], east: [1, 1000000], south: [1, 1000000] } },
    { name: 'Two of them are empty', in: { north: [], east: [5], south: [] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n !== undefined) return { north: rising(r, n, 40 * Math.min(n, 25000)), east: rising(r, n, 40 * Math.min(n, 25000)), south: rising(r, n, 40 * Math.min(n, 25000)) }
    const most = r.pick([5, 9, 12])
    return { north: rising(r, r.int(0, 6), most), east: rising(r, r.int(1, 6), most), south: rising(r, r.int(1, 6), most) }
  },
  worst: (n) => ({ north: [...range(1, n).map((i) => 3 * i), 3 * n + 5], east: [...range(1, n).map((i) => 3 * i + 1), 3 * n + 5], south: [...range(1, n).map((i) => 3 * i + 2), 3 * n + 5] }),
  approaches: [{ code: { js: `
function heardByAll(north, east, south) {
  let a = 0, b = 0, c = 0;                         //@ begin
  const common = [];
  while (a < north.length && b < east.length && c < south.length) {
    const low = Math.min(north[a], east[b], south[c]);   //@ low
    if (north[a] === low && east[b] === low && south[c] === low) {
      if (common[common.length - 1] !== low) common.push(low);   //@ note
    }
    if (north[a] === low) a++; //@ go-a
    if (east[b] === low) b++; //@ go-b
    if (south[c] === low) c++; //@ go-c
  }
  return common;                                     //@ end
}
` } }],
}
