// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
export default {
  level: 'very hard',
  sections: ['range-queries', 'offline-methods'],
  call: {
    name: 'roundsAfterChanges',
    takes: {
      nums: { type: 'int[]', label: 'Numbers', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 5 },
      changes: { type: 'int[][]', label: 'Changes [place, value]', min: -1000000000, max: 1000000000, least: 1, upTo: 50000, most: 3, width: 2 },
    },
    gives: 'int[]',
    valid: ({ nums, changes }) => (changes.some(([place]) => place < 0 || place >= nums.length) ? 'Each place has to lie in the list, counted from 0.' : undefined),
  },
  examples: [
    { in: { nums: [4, 9, 6, 6, 2], changes: [[4, 7], [0, 8], [1, 5]] }, out: [2, 3, 2], why: 'The list is 4 9 6 6 7 first: one round carries the 9 to the end, and the next one finds nothing to swap. Then it is 8 9 6 6 7, where two rounds swap something, and at last 8 5 6 6 7.' },
    { in: { nums: [3, 1], changes: [[0, 1], [1, 0], [1, 5]] }, out: [1, 2, 1], why: '1 1 is sorted, because equal numbers are never swapped. 1 0 needs a round that swaps and one that looks. 1 5 is sorted again.' },
  ],
  hidden: [
    { name: 'One number', in: { nums: [7], changes: [[0, -7]] }, breaks: 'Answering 0. Even here bubble sort makes its one round, and that round swaps nothing.' },
    { name: 'All equal at last', in: { nums: [5, 3, 5], changes: [[1, 5]] }, breaks: 'Taking equal numbers for a wrong order. Bubble sort does not swap them, so one round is enough.', catches: ['Counts equal numbers as larger'] },
    { name: 'A large one in front', in: { nums: [1, 2, 3, 4], changes: [[0, 9]] }, breaks: 'Measuring the longest way to the right. The 9 passes three numbers in a single round.', catches: ['Measures the way to the right'] },
    { name: 'A small one at the end', in: { nums: [5, 6, 7, 8], changes: [[3, 1]] }, breaks: 'Thinking that a number can go far in one round. To the left the 1 moves one place each time. That makes three rounds, and a fourth one looks.', catches: ['Leaves out the round that only looks', 'Measures the way to the right'] },
    { name: 'Two changes that only count together', in: { nums: [1, 2, 3, 4], changes: [[0, 6], [1, 5]] }, breaks: 'Putting the old number back. At the second change the 6 still stands in front, and two rounds have to swap something.', catches: ['Puts the old number back after each change'] },
    { name: 'Sorting for good', in: { nums: [1, 3, 9, 4], changes: [[2, 6], [0, 2]] }, breaks: 'Going on with the list that bubble sort has left behind. Then the next change hits another number.', catches: ['Goes on with the sorted list'] },
    { name: 'The same number again', in: { nums: [4, 2], changes: [[0, 4], [1, 2], [0, 2], [0, 4]] }, breaks: 'Losing a number that is changed to itself, or one that comes back later. Each pair of number and place may occur several times.' },
    { name: 'Smallest and largest numbers', in: { nums: [1000000000, -1000000000], changes: [[0, -1000000000], [1, 1000000000], [0, 1000000000], [1, -1000000000]] }, breaks: 'Subtracting numbers to compare them. The difference of these two does not fit into 32 bits.' },
    { name: 'A hundred numbers and more', size: 128, make: 'random', breaks: 'Any slip in a longer life of the list. Many numbers are equal here, and every change builds on the ones before.', catches: ['Counts equal numbers as larger', 'Counts the swaps', 'Puts the old number back after each change'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Playing bubble sort, or sorting anew for every change. Only a small part of the work can change each time.', catches: ['play-it', 'sort-and-measure', 'Leaves out the round that only looks'] },
    { name: 'Largest size, one number jumps', size: 100000, make: (r, n) => ({ nums: range(0, n).map((i) => 10 * i), changes: range(0, n >> 1).flatMap((i) => (i % 2 ? [] : [0, 1].map(() => r.int(0, n - 1)).reduce((to, from) => [[Math.max(to, from), 10 * Math.min(to, from) - 5], [Math.max(to, from), 10 * Math.max(to, from)]]))) }), want: ({ changes }) => changes.map(([place, value]) => (value % 10 ? place - (value + 5) / 10 + 1 : 1)), breaks: 'Sorting a list again that is sorted but for one number. That still means to look at all of them, 50,000 times.', catches: ['play-it', 'sort-and-measure', 'Leaves out the round that only looks'] },
    { name: 'Largest size, backwards', size: 100000, make: (r, n) => ({ nums: range(0, n).map((i) => 3 * (n - i)), changes: r.list(Math.min(n >> 1, 50000), () => [r.int(0, n - 1), r.int(1, 3 * n)]) }), breaks: 'A tree that grows with the numbers and is not kept low. They come in falling order, and nearly every one has a long way to go.', catches: ['play-it', 'sort-and-measure', 'Measures the way to the right'] },
    { name: 'Largest size, only two numbers', size: 100000, make: (r, n) => ({ nums: r.ints(n, 0, 1), changes: r.list(Math.min(n >> 1, 50000), () => [r.int(0, n - 1), r.int(0, 1)]) }), breaks: 'Walking through all places of one number when it changes. Each of the two numbers stands at about 50,000 places.', catches: ['play-it', 'sort-and-measure', 'Counts equal numbers as larger'] },
  ],
  random(r, n = r.int(1, 5)) {
    const few = n <= 5, high = few ? r.pick([3, 6, 20]) : n <= 1000 ? 40 : 1000000000, low = few || n <= 1000 ? 0 : -high
    return { nums: r.ints(n, low, high), changes: r.list(few ? r.int(1, 3) : Math.min(n >> (n > 1000 ? 1 : 0), 50000), () => [r.int(0, n - 1), r.int(low, high)]) }
  },
  worst: (n) => ({ nums: range(0, n).map((i) => 2 * (n - i)), changes: range(0, Math.min(n, 50000)).map((i) => [(i * 7919) % n, 2 * ((i * 104729) % n) + 1]) }),
  approaches: [{ code: { js: `
function roundsAfterChanges(nums, changes) {
  const n = nums.length, now = [...nums], none = -1e9;
  const all = nums.map((value, place) => value * n + place);   //@ pairs
  for (const [place, value] of changes) all.push(value * n + place);   //@ pairs
  const pairs = Float64Array.from(new Set(all)).sort();   //@ pairs
  let size = 1;
  while (size < pairs.length) size *= 2;
  const count = new Int32Array(2 * size), far = new Int32Array(2 * size).fill(none);
  const leafOf = (value, place) => {
    let low = 0, high = pairs.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (pairs[middle] < value * n + place) low = middle + 1;
      else high = middle;
    }
    return size + low;
  };
  const join = (i) => {
    const left = count[2 * i];                   //@ build up
    count[i] = left + count[2 * i + 1];          //@ build up
    far[i] = Math.max(far[2 * i], far[2 * i + 1] - left);   //@ build up
  };
  const set = (leaf, there, place) => {
    count[leaf] = there;                         //@ fill off on
    far[leaf] = place;                           //@ fill off on
  };
  const up = (leaf) => {
    for (let i = leaf >> 1; i > 0; i >>= 1) join(i);   //@ up
  };
  nums.forEach((value, place) => set(leafOf(value, place), 1, place));   //@ fill
  for (let i = size - 1; i > 0; i--) join(i);    //@ build
  const answer = [];
  for (const [place, value] of changes) {
    const old = leafOf(now[place], place);       //@ off
    set(old, 0, none);                           //@ off
    up(old);                                     //@ off
    now[place] = value;                          //@ write
    const leaf = leafOf(value, place);           //@ on
    set(leaf, 1, place);                         //@ on
    up(leaf);                                    //@ on
    answer.push(far[1] + 1);                     //@ save
  }
  return answer;                                 //@ end
}
` } }],
}
