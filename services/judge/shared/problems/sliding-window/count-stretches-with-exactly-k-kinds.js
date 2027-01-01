// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'countPeriods',
    takes: {
      soups: { type: 'int[]', label: 'Soup of each day', min: 1, max: 100000, least: 1, upTo: 100000, most: 9 },
      k: { type: 'int', label: 'Different soups k', min: 1, max: 100000, most: 9 },
    },
    gives: 'long',
  },
  examples: [
    { in: { soups: [4, 7, 4, 4, 5, 7], k: 2 }, out: 8, why: 'Three periods begin on day 0 and end on day 1, 2 or 3. Two begin on day 1, and one each on the days 2, 3 and 4.' },
    { in: { soups: [6, 6, 6], k: 1 }, out: 6, why: 'Three single days, two pairs and all three days together. Each of them has only soup 6.' },
    { in: { soups: [8, 3, 8], k: 3 }, out: 0, why: 'Only two different soups were cooked at all, so no period can have three.' },
  ],
  cases: [
    { name: 'One day', in: { soups: [3], k: 1 } },
    { name: 'The same soup, but two are asked for', in: { soups: [9, 9, 9, 9], k: 2 } },
    { name: 'A new soup every day', in: { soups: [1, 2, 3, 4, 5], k: 3 } },
    { name: 'More soups asked for than days', in: { soups: [2, 9, 2], k: 100000 } },
    { name: 'Two soups in turn', in: { soups: [1, 2, 1, 2, 1, 2], k: 2 } },
    { name: 'The same soup for days on end', in: { soups: [5, 5, 5, 8, 8, 8, 5], k: 2 } },
    { name: 'A long block has to leave', in: { soups: [1, 1, 1, 2, 3, 3, 1], k: 2 } },
    { name: 'All soups in one period', in: { soups: [4, 1, 4, 3, 2], k: 4 } },
    { name: 'Lowest and highest number', in: { soups: [100000, 1, 100000], k: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ soups: r.ints(n, 1, n > 10 ? 60 : r.pick([2, 3, 4])), k: n > 10 ? 20 : r.int(1, 3) }),
  worst: (n) => ({ soups: Array(n).fill(7), k: 1 }),
  approaches: [{ code: { js: `
function countPeriods(soups, k) {
  const count = new Map();                       //@ begin
  let left = 0, spare = 0, total = 0;            //@ begin
  for (const soup of soups) {
    count.set(soup, (count.get(soup) ?? 0) + 1); //@ take
    if (count.size > k) {
      count.delete(soups[left]);                 //@ swap
      left++;                                    //@ swap
      spare = 0;                                 //@ swap
    }
    if (count.size === k) {
      while (count.get(soups[left]) > 1) {       //@ spare
        count.set(soups[left], count.get(soups[left]) - 1);   //@ spare
        left++;                                  //@ spare
        spare++;                                 //@ spare
      }
      total += spare + 1;                        //@ count
    }
  }
  return total;                                  //@ end
}
` } }],
}
