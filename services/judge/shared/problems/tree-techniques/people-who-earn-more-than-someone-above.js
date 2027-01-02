// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function wages(r, n, rank = r.shuffle(range(0, n))) {
  const k = n > 8 ? Math.floor(1e9 / n) : 12
  return rank.map((place) => 1 + place * k + r.int(0, k - 1))
}
const hired = (r, n, up, rank) => ({ boss: range(0, n).map((i) => (i ? up(i) : -1)), wage: wages(r, n, rank) })
export default {
  level: 'hard',
  sections: ['range-queries', 'sorting'],
  call: {
    name: 'earnMore',
    takes: {
      boss: { type: 'int[]', label: 'Takes orders from', min: -1, max: 199998, least: 1, upTo: 200000, most: 8 },
      wage: { type: 'int[]', label: 'Wage of a week', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 },
    },
    gives: 'int[]',
    valid({ boss, wage }) {
      if (boss[0] !== -1) return 'Person 0 takes orders from nobody, so the first entry is -1.'
      const odd = boss.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `Person ${odd} has to take orders from somebody with a smaller number, 0 to ${odd - 1}.`
      if (wage.length !== boss.length) return `There are ${boss.length} people, so ${boss.length} wages are needed.`
      return new Set(wage).size < wage.length ? 'Two people have the same wage. Here all wages are different.' : undefined
    },
  },
  examples: [
    { in: { boss: [-1, 0, 0, 1, 1, 2, 4, 2], wage: [52, 31, 74, 45, 23, 66, 38, 90] }, out: [3, 2, 1, 0, 1, 0, 0, 0], why: 'Below person 0, who gets 52, there are three with more: 74, 66 and 90. Person 1 gets 31. Of the three below, 45 and 38 are more, 23 is not. That 38 works for the one with 23 does not matter.' },
    { in: { boss: [-1, 0, 1, 2], wage: [5, 7, 6, 9] }, out: [3, 1, 1, 0], why: 'Everybody gives orders to one person. All three below person 0 earn more than 5. Below person 1, who gets 7, only the last one does.' },
  ],
  hidden: [
    { name: 'Alone in the theatre', in: { boss: [-1], wage: [1000000000] }, breaks: 'Letting a person sit down before counting, so that everybody is counted for themselves. Below the only one there is nobody.' },
    { name: 'The last one of a branch', in: { boss: [-1, 0, 1, 1], wage: [7, 3, 2, 5] }, breaks: 'Ending the piece of the row one seat too early. Person 3 sits on the last seat that belongs to person 1.', catches: ['Loses the last seat of a branch'] },
    { name: 'Two steps down', in: { boss: [-1, 0, 1], wage: [2, 1, 3] }, breaks: 'Looking only at those who take orders directly. The one who earns more than person 0 is two steps down.', catches: ['Counts only those directly below'] },
    { name: 'A rich one in between', in: { boss: [-1, 0, 1], wage: [1, 9, 5] }, breaks: 'Going up only until somebody earns more. Above person 1 there is another one who earns less than 5.', catches: ['Stops going up at somebody who earns more'] },
    { name: 'Not below, only beside', in: { boss: [-1, 0, 0, 0], wage: [4, 1, 2, 3] }, breaks: 'Counting everybody who sits further back in the row. Persons 2 and 3 do not work for person 1.', catches: ['Counts everybody further back'] },
    { name: 'Everybody earns less', in: { boss: [-1, 0, 0, 1, 1], wage: [9, 7, 8, 2, 3] }, breaks: 'Turning the comparison round. In this theatre nobody earns more than somebody above.', catches: ['Counts those who earn less'] },
    { name: 'Numbers that jump', in: { boss: [-1, 0, 0, 1, 2, 1], wage: [3, 2, 1, 6, 5, 4] }, breaks: 'Believing that the people below 1 have the next numbers after 1. Here these are 3 and 5, and 4 works for 2.', catches: ['Takes the numbers of the people for the seats'] },
    { name: 'Two thousand by chance', size: 2000, make: (r, n) => hired(r, n, (i) => r.int(Math.max(0, i - 30), i - 1)), breaks: 'Any slip at the ends of a branch. Nearly every branch here has another one right beside it.', catches: ['Loses the last seat of a branch', 'Counts only those directly below', 'Stops going up at somebody who earns more', 'Counts everybody further back', 'Counts those who earn less', 'Takes the numbers of the people for the seats'] },
    { name: 'Largest size, one long line', size: 200000, make: (r, n) => hired(r, n, (i) => i - 1), breaks: 'Going up from everybody to person 0. On average there are 100,000 people above.', catches: ['climb-from-everybody'] },
    { name: 'Largest size, wages rise downwards', size: 200000, make: (r, n) => hired(r, n, (i) => i - 1, range(0, n)), want: ({ boss }) => boss.map((_, i) => boss.length - 1 - i), breaks: 'Counting one by one. Every person further down earns more, so the answers add up to 20 billion.', catches: ['climb-from-everybody'] },
    { name: 'Largest size, many below a long line', size: 200000, make: (r, n) => hired(r, n, (i) => Math.min(i - 1, n >> 1)), breaks: 'Going up from 100,000 people who all have the same 100,000 above them.', catches: ['climb-from-everybody'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => hired(r, n, (i) => r.int(Math.max(0, i - 20000), i - 1)), breaks: 'Seats that do not fit together, somewhere among the branches of a theatre with 200,000 people.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5)
    return hired(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1))
  },
  worst: (n) => ({ boss: range(-1, n - 1), wage: range(1, n + 1) }),
  approaches: [{ code: { js: `
function earnMore(boss, wage) {
  const n = boss.length, size = Array(n).fill(1);
  for (let i = n - 1; i > 0; i--) size[boss[i]] += size[i];
  const seat = Array(n).fill(0), free = Array(n).fill(1);
  for (let i = 1; i < n; i++) {
    const p = boss[i];
    seat[i] = free[p];                            //@ seat
    free[p] += size[i];
    free[i] = seat[i] + 1;
  }
  const tree = Array(n + 1).fill(0);
  const taken = (last) => {                       // on the seats 0 to last
    let total = 0;
    for (let s = last + 1; s > 0; s &= s - 1) total += tree[s];
    return total;
  };
  const more = Array(n).fill(0);
  const order = boss.map((_, i) => i).sort((a, b) => wage[b] - wage[a]);
  for (const i of order) {
    const begin = seat[i], end = seat[i] + size[i] - 1;
    more[i] = taken(end) - taken(begin);          //@ count
    for (let s = begin + 1; s <= n; s += s & -s) tree[s]++; //@ sit
  }
  return more;                                    //@ end
}
` } }],
}
