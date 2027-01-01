// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'kthMissing',
    takes: {
      owned: { type: 'int[]', label: 'Stickers you have', min: 1, max: 1000000000, least: 0, upTo: 100000, most: 8 },
      k: { type: 'int', label: 'Which missing one, k', min: 1, max: 1000000000, most: 24 },
    },
    gives: 'int',
    valid: ({ owned }) => owned.some((x, i) => i && owned[i - 1] >= x) ? 'Stickers you have: the numbers have to rise, and none may be there twice.' : undefined,
  },
  examples: [
    { in: { owned: [1, 2, 5, 6, 7, 11, 13], k: 4 }, out: 9, why: 'The missing numbers are 3, 4, 8, 9, 10, 12, 14 and so on. The fourth one is 9.' },
    { in: { owned: [4, 5, 9], k: 2 }, out: 2, why: '1, 2 and 3 are missing right at the start. The second of them is 2.' },
    { in: { owned: [1, 2, 3], k: 5 }, out: 8, why: 'Nothing is missing up to 3. After that everything is: 4, 5, 6, 7, 8.' },
  ],
  cases: [
    { name: 'No stickers at all', in: { owned: [], k: 6 } },
    { name: 'One sticker, right on the answer', in: { owned: [3], k: 3 } },
    { name: 'One sticker, just behind the answer', in: { owned: [4], k: 3 } },
    { name: 'Nothing missing until the end', in: { owned: [1, 2, 3, 4, 5, 6], k: 1 } },
    { name: 'Just as many missing as asked for', in: { owned: [2, 4, 7, 8, 12], k: 4 } },
    { name: 'Every second number', in: { owned: [2, 4, 6, 8, 10, 12], k: 5 } },
    { name: 'A run that pushes on and on', in: { owned: [3, 4, 5, 6, 7, 8], k: 3 } },
    { name: 'All of them far away', in: { owned: [1000, 1001, 1002], k: 20 } },
    { name: 'A sticker with the largest number', in: { owned: [1, 1000000000], k: 7 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const size = n ?? r.int(0, 8), owned = []
    let x = 0
    for (let i = 0; i < size; i++) { x += r.chance(0.5) ? 1 : r.int(1, n ? 200 : 4); owned.push(x) }
    return { owned, k: n ? r.int(1, x) : r.int(1, 12) }
  },
  worst: (n) => ({ owned: range(1, n + 1), k: 1000000000 }),
  approaches: [{ code: { js: `
function kthMissing(owned, k) {
  let lo = -1, hi = owned.length;             //@ begin
  while (hi - lo > 1) {
    const middle = (lo + hi) >> 1;
    const missing = owned[middle] - (middle + 1);   //@ look
    if (missing >= k) hi = middle;            //@ enough
    else lo = middle;                         //@ few
  }
  return k + hi;                              //@ done
}
` } }],
}
