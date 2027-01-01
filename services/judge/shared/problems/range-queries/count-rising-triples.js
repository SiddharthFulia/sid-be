// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const upTo = (r) => (r === 1 ? 'rank 1' : r === 2 ? 'rank 1 or 2' : `rank 1 to ${r}`)
export default {
  level: 'medium',
  sections: ['offline-methods'],
  call: {
    name: 'risingTrips',
    takes: { people: { type: 'int[]', label: 'People in each town', min: 1, max: 1000000000, least: 1, upTo: 20000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { people: [3, 5, 2, 5, 7, 6] }, out: 6, why: 'The first town of 5 can only follow the 3, then comes 7 or 6: two trips. The second town of 5 can follow 3 or 2, and then comes 7 or 6: four trips.' },
    { in: { people: [1, 2, 3, 4] }, out: 4, why: 'All numbers rise, so any three of the four towns will do. Leaving out one town gives four choices.' },
    { in: { people: [9, 4, 6, 6, 1] }, out: 0, why: '4 and 6 rise, but after them comes no larger town. The second 6 is not larger than the first.' },
  ],
  cases: [
    { name: 'Two towns', in: { people: [4, 8] } },
    { name: 'Sizes only fall', in: { people: [9, 7, 5, 3, 1] } },
    { name: 'All equally large', in: { people: [6, 6, 6, 6, 6] } },
    { name: 'Eight towns that rise', in: { people: [1, 2, 3, 4, 5, 6, 7, 8] } },
    { name: 'Three neighbours, nothing else', in: { people: [8, 1, 2, 3, 1] } },
    { name: 'Pairs of equal towns', in: { people: [1, 1, 2, 2, 3, 3] } },
    { name: 'Largest numbers', in: { people: [999999998, 1000000000, 1, 999999999, 1000000000] } },
    { name: 'A peak in the middle', in: { people: [10, 20, 30, 20, 10] } },
    { name: 'Numbers of different length', in: { people: [9, 10, 100, 11, 1000] } },
    { name: 'A single number', in: { people: [5] } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(1, 8)) => ({ people: n > 8 ? r.ints(n, 1, 1000000000) : r.ints(n, 1, 9) }),
  worst: (n) => ({ people: range(1, n + 1) }),
  approaches: [{ code: { js: `
function risingTrips(people) {
  const sizes = [...new Set(people)].sort((a, b) => a - b);
  const rank = new Map(sizes.map((x, i) => [x, i + 1]));   //@ ranks
  const size = sizes.length;

  function change(cells, i, by) {
    for (; i <= size; i += i & -i) cells[i] += by;
  }
  function upTo(cells, i) {
    let count = 0;
    for (; i > 0; i -= i & -i) count += cells[i];
    return count;
  }

  const passed = Array(size + 1).fill(0), coming = Array(size + 1).fill(0);
  for (const x of people) change(coming, rank.get(x), 1);   //@ fill
  let total = 0, left = people.length;
  for (const x of people) {
    const r = rank.get(x);
    left--;
    change(coming, r, -1);                              //@ out
    const smaller = upTo(passed, r - 1);                //@ left
    const larger = left - upTo(coming, r);              //@ right
    total += smaller * larger;                          //@ right
    change(passed, r, 1);                               //@ in
  }
  return total;                                         //@ done
}
` } }],
}
