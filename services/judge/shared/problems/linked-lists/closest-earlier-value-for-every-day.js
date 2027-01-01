// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['sorting', 'search-trees'],
  call: {
    name: 'closestBefore',
    takes: { days: { type: 'int[]', label: 'Water level of each day', min: -2000000000, max: 2000000000, least: 1, upTo: 150000, most: 8 } },
    gives: 'long[]',
  },
  examples: [
    { in: { days: [31, 12, 25, 40, 14] }, out: [-1, 19, 6, 9, 2], why: 'The 25 is closest to 31, not to the 12 of the day before. The 12 gets 19, because only the 31 is older. That a 14 will come does not help it.' },
    { in: { days: [8, 3, 8, -1] }, out: [-1, 5, 0, 4], why: 'The second 8 was there before, so its difference is 0. The closest to -1 is the 3, and from -1 to 3 it is 4.' },
    { in: { days: [6] }, out: [-1], why: 'A single day, and nothing before it.' },
  ],
  hidden: [
    { name: 'The first noon', in: { days: [-4] }, breaks: 'Code that compares with something that is not there. One day has no earlier one, so the list holds only a -1, not a 0.' },
    { name: 'The closest one is still to come', in: { days: [10, 50, 49] }, breaks: 'Sorting all days and comparing with both neighbours. Beside the 50 stands the 49 of the day after, and it does not count yet.', catches: ['Lets later days count as well'] },
    { name: 'An old number comes back', in: { days: [5, 9, 5] }, breaks: 'A store that keeps every number only once and then looks at its neighbours. The second 5 has an equal one before it: 0, not 4.', catches: ['Keeps equal numbers only once'] },
    { name: 'The lake falls every day', in: { days: [9, 7, 4, 0] }, breaks: 'Looking only for the closest smaller number. Here the water stood higher on all earlier days, so the closest one is always the next larger.', catches: ['Looks only at the smaller neighbour'] },
    { name: 'From one end to the other', in: { days: [-2000000000, 2000000000] }, breaks: 'A difference kept in 32 bits, or a search that begins with 2,147,483,647 as its largest value. Here the difference is 4,000,000,000.', catches: ['Begins with the largest 32-bit number'] },
    { name: 'A long way back', in: { days: [20, 90, 60, 75, 21, 89] }, breaks: 'Comparing with the last day or the last few. The 21 belongs to the very first day and the 89 to the second.', catches: ['Compares only with the day before'] },
    { name: 'Below and above zero', in: { days: [-3, 4, -1, 2] }, breaks: 'Code that drops the signs. Then the 2 would be only 1 away from the -3. In truth the 4 is the closest to it, 2 away.', catches: ['Looks only at the smaller neighbour', 'Lets later days count as well'] },
    { name: 'Largest size, every day the same', size: 150000, make: (r, n) => ({ days: Array(n).fill(-7) }), want: ({ days }) => days.map((_, i) => (i ? 0 : -1)), breaks: 'Comparing every day with all before it. And where equal numbers are kept once, there is no neighbour left at all.', catches: ['compare-all', 'Keeps equal numbers only once'] },
    { name: 'Largest size, closing in', size: 150000, make: 'worst', breaks: 'Walking through the sorted row from one end to find a place. Each new day belongs right in the middle, after up to 75,000 steps.', catches: ['compare-all', 'Compares only with the day before', 'Lets later days count as well'] },
    { name: 'Largest size, by chance', size: 150000, make: 'random', breaks: 'Any way that looks at each pair of days: more than 11 billion comparisons.', catches: ['compare-all', 'Compares only with the day before', 'Lets later days count as well', 'Looks only at the smaller neighbour'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ days: n > 8 ? r.ints(n, -2000000000, 2000000000) : r.ints(n, -6, r.pick([6, 20])) }),
  worst: (n) => ({ days: range(0, n).map((i) => (i % 2 ? 1 : -1) * (1000000000 - i * 1000)) }),
  approaches: [{ code: { js: `
function closestBefore(days) {
  const n = days.length;
  const order = days.map((_, day) => day).sort((a, b) => days[a] - days[b]);   //@ sort
  const before = Array(n).fill(-1), after = Array(n).fill(-1);      //@ chain
  for (let i = 1; i < n; i++) {                                     //@ chain
    after[order[i - 1]] = order[i];                                 //@ chain
    before[order[i]] = order[i - 1];                                //@ chain
  }
  const closest = Array(n).fill(-1);
  for (let day = n - 1; day > 0; day--) {
    const left = before[day], right = after[day];                   //@ look
    const lower = left >= 0 ? days[day] - days[left] : Infinity;    //@ look
    const upper = right >= 0 ? days[right] - days[day] : Infinity;  //@ look
    closest[day] = Math.min(lower, upper);                          //@ write
    if (left >= 0) after[left] = right;                             //@ leave right
    if (right >= 0) before[right] = left;                           //@ leave left
  }
  return closest;                                                   //@ end
}
` } }],
}
