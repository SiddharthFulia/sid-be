// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'evenFirst',
    takes: { floors: { type: 'int[]', label: 'Floors', min: -1000, max: 1000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int[]',
  },
  same(got, want) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    const a = [...got].sort((x, y) => x - y), b = [...want].sort((x, y) => x - y)
    return a.every((x, i) => x === b[i]) && !got.some((x, i) => i && x % 2 === 0 && got[i - 1] % 2 !== 0)
  },
  examples: [
    { in: { floors: [7, 4, -1, 0, 12, 3, -2, 5] }, out: [4, 0, 12, -2, 7, -1, 3, 5], why: 'The even floors 4, 0, 12 and −2 come first, in any order. The cellar −1 is odd, so it belongs to the back.' },
    { in: { floors: [1, 2] }, out: [2, 1], why: 'The 1 is odd and the 2 is even, so they change places.' },
    { in: { floors: [6, 2, 8] }, out: [6, 2, 8], why: 'All floors are even. Any order of the three is right.' },
  ],
  hidden: [
    { name: 'One parcel', in: { floors: [9] }, breaks: 'Two pointers that start on the same place and still try to swap, or read a neighbour that is not there.' },
    { name: 'Only odd floors', in: { floors: [5, 1, 3, 9] }, breaks: 'A pointer that looks for an even floor and has no limit. It runs out of the list at the other end.', catches: ['Swaps once more after the pointers have met'] },
    { name: 'Everything in place already', in: { floors: [8, 2, 1, 7] }, breaks: 'Swapping before asking whether the pointers have passed each other. That puts a 1 in front of a 2.', catches: ['Swaps once more after the pointers have met'] },
    { name: 'Odd cellars', in: { floors: [-3, 2, -1, 4] }, breaks: 'Asking whether the remainder is 1. For −3 and −1 it is −1 in most languages, so they pass for even.', catches: ['Takes only the remainder 1 for odd'] },
    { name: 'Two odd floors side by side', in: { floors: [1, 3, 2] }, breaks: 'Sending the 1 to the back and stepping on. The 3 has moved up to its place and is jumped over.', catches: ['Steps on after sending one to the back'] },
    { name: 'Odd floors in pairs', in: { floors: [3, 5, 8, 7, 9, 2] }, breaks: 'The same twice. Behind the 3 and behind the 7 another odd floor moves up and is never looked at.', catches: ['Steps on after sending one to the back'] },
    { name: 'Only one side is wrong', in: { floors: [1, 2, 3] }, breaks: 'Moving both pointers in every round. The 1 is left behind, although the 2 that could take its place comes later.', catches: ['Moves both pointers in every round'] },
    { name: 'Lowest and highest floor', in: { floors: [-999, 1000, 999, -1000] }, breaks: 'Odd floors on both sides of 0, and the even one that has to come forward is the deepest cellar.', catches: ['Takes only the remainder 1 for odd'] },
    { name: 'Largest size, odd floors first', size: 200000, make: 'worst', breaks: 'Pulling out parcel after parcel. All 150,000 odd ones lie in front, and each one moves the whole row.', catches: ['one-by-one-to-the-back'] },
    { name: 'Largest size, only odd floors', size: 200000, make: (r, n) => ({ floors: r.list(n, () => 2 * r.int(0, 499) + 1) }), breaks: 'The same, and nothing is gained: every parcel is sent to the back once, and the row looks as before.', catches: ['one-by-one-to-the-back'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Code that is right on short rows only. Cellars, upper floors and the entrance are mixed 200,000 times.', catches: ['one-by-one-to-the-back', 'Takes only the remainder 1 for odd', 'Moves both pointers in every round'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ floors: n > 8 ? r.list(n, () => (r.chance(0.8) ? 2 * r.int(-500, 499) + 1 : 2 * r.int(-500, 500))) : r.ints(n, -4, 9) }),
  worst: (n) => ({ floors: range(0, n).map((i) => (4 * i < 3 * n ? 2 * (i % 500) + 1 : 2 * (i % 500))) }),
  approaches: [{ code: { js: `
function evenFirst(floors) {
  let left = 0, right = floors.length - 1;     //@ begin
  while (left < right) {
    if (floors[left] % 2 === 0) {
      left++;                                  //@ left
    } else if (floors[right] % 2 !== 0) {
      right--;                                 //@ right
    } else {
      const odd = floors[left];                //@ swap
      floors[left] = floors[right];            //@ swap
      floors[right] = odd;                     //@ swap
      left++;                                  //@ swap
      right--;                                 //@ swap
    }
  }
  return floors;                               //@ end
}
` } }],
}
