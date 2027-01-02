// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (xs) => [...xs].sort((a, b) => a - b)
export default {
  level: 'easy',
  sections: ['sorting', 'two-pointers'],
  call: {
    name: 'bestTimes',
    takes: {
      north: { type: 'int[]', label: 'Times from the north pool', min: 1, max: 1000000, least: 0, upTo: 100000, most: 6 },
      south: { type: 'int[]', label: 'Times from the south pool', min: 1, max: 1000000, least: 0, upTo: 100000, most: 6 },
      k: { type: 'int', label: 'Places on the board', min: 1, max: 200000, most: 14 },
    },
    gives: 'int[]',
    valid: ({ north, south }) => ([north, south].some((list) => list.some((x, i) => i && x < list[i - 1])) ? 'Both lists have to be in order, the smallest number first.' : undefined),
  },
  examples: [
    { in: { north: [31, 35, 35, 48], south: [29, 35, 52], k: 5 }, out: [29, 31, 35, 35, 35], why: 'The best time comes from the south pool, the second from the north. Three people swam 35 seconds, two in one pool and one in the other, and all three get a place.' },
    { in: { north: [40], south: [44, 51, 58], k: 3 }, out: [40, 44, 51], why: 'After the 40 nothing is left from the north pool. The other two places go to the south pool.' },
    { in: { north: [], south: [33, 36], k: 4 }, out: [33, 36], why: 'Nobody swam in the north pool. Only two people took part, so two places stay empty.' },
  ],
  hidden: [
    { name: 'Nobody swam', in: { north: [], south: [], k: 3 }, breaks: 'Reading the first time of an empty list, or filling the board with zeros.', catches: ['Fills empty places with 0'] },
    { name: 'One place', in: { north: [2, 3], south: [1], k: 1 }, breaks: 'Beginning with the north pool, because it was named first.', catches: ['Writes one pool behind the other'] },
    { name: 'Two best ones and one place', in: { north: [33, 40], south: [33, 35], k: 1 }, breaks: 'Giving both of them a place. Two people swam 33 seconds, but the board has room for one time only.', catches: ['Puts two equal times on the board at once'] },
    { name: 'One pool is through', in: { north: [25, 26], south: [30, 41, 42], k: 4 }, breaks: 'Stopping as soon as one list is used up. Two places are still free, and the south pool has times for them.', catches: ['Stops when one pool is through'] },
    { name: 'The same with the pools changed', in: { north: [1, 71, 72], south: [50], k: 3 }, breaks: 'Taking care of an empty south pool only. Here it is the south pool that ends first.', catches: ['Stops when one pool is through'] },
    { name: 'More places than swimmers', in: { north: [22, 39], south: [28], k: 7 }, breaks: 'Filling up the board with zeros, or reading behind the end of both lists.', catches: ['Fills empty places with 0'] },
    { name: 'The same time in both pools', in: { north: [45, 50], south: [45, 47], k: 3 }, breaks: 'Moving both fingers when the times are equal. Then only one of the two 45s gets a place.', catches: ['Moves on in both pools when the times are equal', 'Shows each time only once'] },
    { name: 'Equal times for the last place', in: { north: [20, 45], south: [45, 47], k: 2 }, breaks: 'Writing both 45s on the board in one step. Only one place is left, so the answer gets one time too many.', catches: ['Puts two equal times on the board at once'] },
    { name: 'Two equal times in one pool', in: { north: [34, 34, 60], south: [38], k: 3 }, breaks: 'Keeping each time once. Both 34s belong on the board.', catches: ['Shows each time only once'] },
    { name: 'All good times in one pool', in: { north: [90, 91, 92], south: [30, 31, 32, 33], k: 4 }, breaks: 'Giving half of the places to each pool. All four go to the south pool here.', catches: ['Gives half of the places to each pool', 'Writes one pool behind the other'] },
    { name: 'From two digits to three', in: { north: [98, 105], south: [99, 110], k: 3 }, breaks: 'Sorting numbers as text. Then 105 comes before 98.', catches: ['Sorts the numbers as text'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Small mistakes at equal times. In 100,000 places there are thousands of them.', catches: ['Moves on in both pools when the times are equal', 'Shows each time only once', 'Gives half of the places to each pool'] },
    { name: 'Largest size, every time there is', size: 100000, make: (r, n) => ({ north: rising(r.ints(n, 1, 1000000)), south: rising(r.ints(n, 1, 1000000)), k: 2 * n }), breaks: 'Stopping too early. The board has exactly as many places as there are swimmers.', catches: ['Stops when one pool is through', 'Shows each time only once'] },
    { name: 'Largest size, all equal', size: 100000, make: (r, n) => ({ north: Array(n).fill(1000000), south: Array(n).fill(1000000), k: n + 2 * (n >> 2) + 1 - (n % 2) }), want: ({ k }) => Array(k).fill(1000000), breaks: 'Losing equal times, or writing them in pairs. All 200,000 people were equally fast, and the number of places is odd.', catches: ['Moves on in both pools when the times are equal', 'Puts two equal times on the board at once', 'Shows each time only once'] },
    { name: 'Largest size, one pool far ahead', size: 100000, make: (r, n) => ({ north: rising(r.ints(n, 500001, 1000000)), south: rising(r.ints(n, 1, 500000)), k: n + 1 }), breaks: 'Forgetting the other pool after one of them is through. The last place goes to the north pool.', catches: ['Stops when one pool is through', 'Writes one pool behind the other'] },
  ],
  random(r, n) {
    if (n) return { north: rising(r.ints(n, 1, 1000000)), south: rising(r.ints(n, 1, 1000000)), k: n }
    const high = r.pick([12, 30, 120]), low = high - 11
    return { north: rising(r.ints(r.int(0, 6), low, high)), south: rising(r.ints(r.int(0, 6), low, high)), k: r.int(1, 9) }
  },
  worst: (n) => ({ north: range(0, n).map((i) => 2 * i + 1), south: range(0, n).map((i) => 2 * i + 2), k: 2 * n }),
  approaches: [{ code: { js: `
function bestTimes(north, south, k) {
  const best = [];                                       //@ begin
  let i = 0, j = 0;                                      //@ begin
  while (best.length < k && (i < north.length || j < south.length)) {
    if (j === south.length || (i < north.length && north[i] <= south[j])) {   //@ compare
      best.push(north[i++]);                             //@ north
    } else {
      best.push(south[j++]);                             //@ south
    }
  }
  return best;                                           //@ end
}
` } }],
}
