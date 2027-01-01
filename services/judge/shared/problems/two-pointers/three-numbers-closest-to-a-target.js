// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'nearestSum',
    takes: {
      cards: { type: 'int[]', label: 'Cards', min: -100000, max: 100000, least: 3, upTo: 2000, most: 9 },
      goal: { type: 'int', label: 'Goal', min: -300000, max: 300000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { cards: [6, 0, 12, -5, 2, 5], goal: 16 }, out: 17, why: '0 + 12 + 5 = 17 is only 1 away. The best sum that does not go above 16 is 14, and that is 2 away.' },
    { in: { cards: [4, 9, 1, 3], goal: 15 }, out: 14, why: '4 + 9 + 1 = 14 and 4 + 9 + 3 = 16 are both 1 away. With equal distances the smaller sum counts.' },
    { in: { cards: [8, 7, 9, 10], goal: 1 }, out: 24, why: 'Even the three smallest cards make 24. It is far from 1, but there is nothing closer.' },
    { in: { cards: [-2, 5, 5], goal: 4 }, out: 8, why: 'With three cards there is no choice. -2 + 5 + 5 = 8.' },
  ],
  cases: [
    { name: 'Goal is reached exactly', in: { cards: [2, 7, 4, 1], goal: 10 } },
    { name: 'Closest sum lies just above', in: { cards: [2, 16, 4, 8], goal: 21 } },
    { name: 'Goal above everything', in: { cards: [1, 2, 3, 4], goal: 50 } },
    { name: 'Goal below everything', in: { cards: [-1, -2, 5, 3], goal: -20 } },
    { name: 'Only minus points', in: { cards: [-9, -4, -6, -1], goal: -12 } },
    { name: 'The larger of two is met first', in: { cards: [10, 4, 2, 7, 5], goal: 15 } },
    { name: 'One card twice would be closer', in: { cards: [1, 10, 20, 40], goal: 41 } },
    { name: 'Best sum comes early', in: { cards: [-10, 1, 2, 30, 31], goal: -6 } },
    { name: 'Largest values', in: { cards: [100000, 100000, -100000, 100000], goal: 300000 } },
    { name: 'Smallest values', in: { cards: [-100000, 5, -100000, -100000], goal: -300000 } },
    { name: '0 is closer than every sum', in: { cards: [50, 60, 70], goal: 20 } },
  ],
  large: [200, 2000],
  random(r, n) {
    if (n) return { cards: r.ints(n, -30000, 30000).map((x) => 3 * x), goal: 3 * r.int(-1000, 1000) + 1 }
    const cards = r.ints(r.int(3, 7), -r.int(1, 10), 15)
    return { cards, goal: r.int(-12, 30) }
  },
  worst: (n) => ({ cards: range(0, n).map((i) => 2 * i - n + (n % 2)), goal: 1 }),
  approaches: [{ code: { js: `
function nearestSum(cards, goal) {
  const sorted = [...cards].sort((a, b) => a - b);         //@ sort
  let best = sorted[0] + sorted[1] + sorted[2];            //@ sort
  for (let i = 0; i < sorted.length - 2; i++) {
    let lo = i + 1, hi = sorted.length - 1;
    while (lo < hi) {
      const sum = sorted[i] + sorted[lo] + sorted[hi];     //@ add
      const away = Math.abs(sum - goal), record = Math.abs(best - goal);
      if (away < record || (away === record && sum < best)) {
        best = sum;                                        //@ better
      }
      if (sum < goal) lo++;                                //@ small
      else if (sum > goal) hi--;                           //@ large
      else return sum;                                     //@ exact
    }
  }
  return best;                                             //@ end
}
` } }],
}
