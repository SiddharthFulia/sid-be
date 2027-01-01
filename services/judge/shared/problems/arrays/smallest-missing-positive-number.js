// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'smallestFree',
    takes: { tags: { type: 'int[]', label: 'Numbers in use', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { tags: [3, 7, -1, 1, 4, 3, 2, 12] }, out: 5, why: '1, 2, 3 and 4 are in the list, the 3 even twice. 5 is not. That 7 and 12 are taken as well does not matter.' },
    { in: { tags: [6, 8, 7] }, out: 1, why: 'Counting begins at 1, not at the smallest number in the list. 1 is free.' },
    { in: { tags: [2, 1, 3] }, out: 4, why: 'No gap up to 3, so the next number is one more than the list is long.' },
    { in: { tags: [0, -5] }, out: 1, why: '0 and negative numbers are typing mistakes. The first tag is a 1.' },
  ],
  hidden: [
    { name: 'A single 1', in: { tags: [1] }, breaks: 'Code that looks for a gap only up to the length of the list. The 1 is taken, so the answer lies one behind it.', catches: ['Forgets that nothing may be missing from 1 to n'] },
    { name: 'A single 2', in: { tags: [2] }, breaks: 'Counting on from the smallest number in the list. That is the 2 here, and the 1 before it is still free.', catches: ['Counts on from the smallest number in the list'] },
    { name: 'The same tag four times', in: { tags: [1, 1, 1, 1] }, breaks: 'A loop that swaps until the right number has come. Every swap brings another 1, so it never ends.' },
    { name: 'A double before the 3', in: { tags: [3, 2, 1, 2] }, breaks: 'Sorting, then comparing each place with its number. The second 2 stands where the 3 is expected, and the 3 comes right behind it.', catches: ['Sorts and stumbles over a number that is there twice'] },
    { name: 'Doubles on both sides of a gap', in: { tags: [5, 1, 2, 5, 1, 4] }, breaks: 'Code that takes the second 1 for a gap, or that counts how many different numbers there are. The gap is at 3.', catches: ['Sorts and stumbles over a number that is there twice'] },
    { name: 'A 1 that comes in late', in: { tags: [6, 3, 1] }, breaks: 'One swap for each place. The 3 goes home and brings the 1 in, but the home of the 1 lies further left, where the walk has been already.', catches: ['Swaps only once at each place'] },
    { name: 'Largest and smallest numbers', in: { tags: [1000000000, 1, -1000000000, 1000000000, 2] }, breaks: 'One box for every number up to the largest. A billion boxes are too many, and a negative number has no box at all.' },
    { name: 'Largest size, backwards', size: 200000, make: 'worst', breaks: 'Searching the list again for every number. The 1 stands at the very end, and all 200,000 numbers are taken.', catches: ['ask-one-by-one', 'Forgets that nothing may be missing from 1 to n'] },
    { name: 'Largest size, one big circle', size: 200000, make: (r, n) => ({ tags: range(0, n).map((i) => (i + 1) % n + 1) }), breaks: 'Sending the numbers home by recursion. Each one pushes out the next, 200,000 calls deep, and the stack does not hold that many.', catches: ['ask-one-by-one', 'Swaps only once at each place', 'Forgets that nothing may be missing from 1 to n'] },
    { name: 'Largest size, one tag twice', size: 200000, make: (r, n) => ({ tags: r.shuffle(range(1, n).concat(r.int(1, 9))) }), breaks: 'Looking for the first number that stands out after sorting. The double is among the first nine, the free number is the very last.', catches: ['ask-one-by-one', 'Sorts and stumbles over a number that is there twice'] },
  ],
  random(r, n = r.int(1, 8)) {
    const tags = r.shuffle(range(1, n + 1))
    if (r.chance(0.3)) return { tags }
    if (n <= 8 && r.chance(0.25)) return { tags: tags.map((x) => x + r.int(0, 1)) }
    const wild = n > 8 ? 1000000000 : 12, from = r.chance(0.5) ? 0 : n >> 1
    return { tags: tags.map((x) => (x > from && r.chance(0.35) ? (r.chance(0.4) ? r.pick(tags) : r.int(-2, wild)) : x)) }
  },
  worst: (n) => ({ tags: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function smallestFree(tags) {
  const n = tags.length;                          //@ homes
  for (let i = 0; i < n; i++) {
    let v = tags[i];                              //@ stay
    while (v >= 1 && v <= n && tags[v - 1] !== v) {
      tags[i] = tags[v - 1];                      //@ swap
      tags[v - 1] = v;                            //@ swap
      v = tags[i];                                //@ swap
    }
  }
  for (let i = 0; i < n; i++) {
    if (tags[i] !== i + 1) return i + 1;          //@ gap
  }
  return n + 1;                                   //@ full
}
` } }],
}
