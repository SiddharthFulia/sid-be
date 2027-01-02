// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const mixed = (r, n) => { const list = range(0, n); for (let i = n - 1; i > 0; i--) { const j = r.int(0, i); [list[i], list[j]] = [list[j], list[i]] } return list }
const table = (r, n, most) => range(0, n).map((a) => range(0, n).map((b) => (a === b ? 0 : r.int(1, most))))
const spoiled = (r, n) => { const tour = mixed(r, n), i = r.int(0, n - 1); tour[i] = tour[(i + 1 + r.int(0, n - 2)) % n]; return tour }
export default {
  level: 'easy',
  sections: ['graph-search', 'matrices'],
  call: {
    name: 'shortestRound',
    takes: {
      minutes: { type: 'int[][]', label: 'Minutes from place to place', min: 0, max: 100000, least: 2, upTo: 30, most: 5 },
      plans: { type: 'int[][]', label: 'Plans', min: 0, max: 29, least: 1, upTo: 20000, most: 5 },
    },
    gives: 'int',
    valid({ minutes, plans }) {
      const n = minutes.length
      if (minutes.some((row) => row.length !== n)) return 'Minutes: each place needs a time to every place, so as many columns as rows.'
      if (plans.some((plan) => !plan.length || plan.length > 40)) return 'Plans: each one has 1 to 40 stops.'
      if (plans.some((plan) => plan.some((place) => place >= n))) return `Plans: the places go from 0 to ${n - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { minutes: [[0, 4, 9, 7], [5, 0, 3, 8], [6, 2, 0, 4], [3, 5, 6, 0]], plans: [[2, 0, 1, 3], [1, 2, 3], [0, 1, 2, 3], [1, 2, 1, 2]] }, out: 14, why: 'The first plan takes 6 + 4 + 8 + 6 = 24 minutes, the third one 4 + 3 + 4 + 3 = 14. The second plan never comes to place 0, and the last one leaves out 0 and 3.' },
    { in: { minutes: [[0, 8], [3, 0]], plans: [[1, 0]] }, out: 11, why: '3 minutes from place 1 to place 0 and 8 minutes back.' },
    { in: { minutes: [[0, 1, 1], [1, 0, 1], [1, 1, 0]], plans: [[0, 2], [2, 1, 0, 1]] }, out: -1, why: 'The first plan leaves out place 1, and the second one stops there twice.' },
  ],
  hidden: [
    { name: 'The way back is the longest', in: { minutes: [[0, 1, 9], [2, 0, 1], [90, 5, 0]], plans: [[0, 1, 2], [0, 2, 1]] }, breaks: 'Forgetting the drive from the last stop to the first one. It takes 90 minutes here, and so the other plan is the shorter one.', catches: ['Forgets the way back'] },
    { name: 'Up and down the hill', in: { minutes: [[0, 2, 30], [40, 0, 3], [4, 50, 0]], plans: [[1, 2, 0]] }, breaks: 'Reading the table with row and column swapped. Against the hill the same round takes 120 minutes.', catches: ['Reads the table the wrong way round'] },
    { name: 'One left out, one twice', in: { minutes: [[0, 7, 7, 7], [7, 0, 1, 7], [7, 1, 0, 7], [7, 7, 7, 0]], plans: [[0, 1, 2, 1], [3, 1, 0, 2]] }, breaks: 'Checking only how many stops there are. The first plan has four, but place 3 is not among them.', catches: ['Counts only the stops'] },
    { name: 'All there, one of them twice', in: { minutes: [[0, 9, 1], [9, 0, 1], [1, 1, 0]], plans: [[0, 2, 1, 2], [0, 1, 2]] }, breaks: 'Checking only that no place is missing. The first plan stops twice at place 2, and with that it is even shorter.', catches: ['Checks only that none is missing'] },
    { name: 'Begins somewhere else', in: { minutes: [[0, 3, 8], [6, 0, 2], [1, 20, 0]], plans: [[1, 2, 0], [2, 1, 0]] }, breaks: 'Driving back to place 0 in the end. The van goes back to where this plan began.', catches: ['Always drives back to place 0'] },
    { name: 'No good plan', in: { minutes: [[0, 5, 5], [5, 0, 5], [5, 5, 0]], plans: [[0], [1, 2], [2, 0, 2]] }, breaks: 'Returning 0 or a huge number when no plan is good. The task wants -1.' },
    { name: 'No minutes at all', in: { minutes: [[0, 0], [0, 0]], plans: [[0, 1]] }, breaks: 'Taking a round of 0 minutes for no plan at all.' },
    { name: 'The longest drives', in: { minutes: [[0, 100000, 1], [1, 0, 100000], [100000, 1, 0]], plans: [[2, 0, 1], [0, 2, 0, 1]] }, breaks: 'A start value for the shortest round that is not large enough. This one takes 300,000 minutes.', catches: ['Checks only that none is missing', 'Reads the table the wrong way round'] },
    { name: 'Thirty places, some plans', size: 300, make: (r, n) => ({ minutes: table(r, 30, 100000), plans: range(0, n).map((i) => (i % 3 ? mixed(r, 30) : spoiled(r, 30))) }), breaks: 'A tick list that is too short for place 29, or plans that are not checked at all.', catches: ['Reads the table the wrong way round', 'Forgets the way back'] },
    { name: 'Most plans, by chance', size: 20000, make: 'worst', breaks: 'Something slow for each stop. There are 600,000 of them.', catches: ['Counts only the stops'] },
    { name: 'Again and again through the middle', size: 20000, make: (r, n) => ({ minutes: range(0, 30).map((a) => range(0, 30).map((b) => (a === b ? 0 : a && b ? r.int(500, 900) : r.int(1, 9)))), plans: range(0, n).map((i) => (i % 500 === 2 ? mixed(r, 30) : mixed(r, 29).flatMap((p, k) => (k % 3 && k !== 1 ? [p + 1] : [0, p + 1])))) }), breaks: 'Plans with 40 stops that come to every place, but eleven times to place 0. That makes them short, and it is not allowed.', catches: ['Checks only that none is missing'] },
  ],
  random: (r, n = r.int(2, 4)) => ({ minutes: table(r, n, 9), plans: range(0, r.int(1, 4)).map(() => (r.chance(0.6) ? mixed(r, n) : r.chance(0.5) ? spoiled(r, n) : r.ints(r.int(1, 5), 0, n - 1))) }),
  worst: (n) => ({ minutes: range(0, 30).map((a) => range(0, 30).map((b) => (a === b ? 0 : ((a * 7919 + b * 104729) % 99991) + 10))), plans: range(0, n).map((i) => { const step = [1, 7, 11, 13, 17, 19, 23, 29][i % 8]; return range(0, 30).map((k) => (k * step + (i >> 3)) % 30).map((p, k, list) => (k === (i * 5) % 30 && i % 2 ? list[(k + 1) % 30] : p)) }) }),
  approaches: [{ code: { js: `
function shortestRound(minutes, plans) {
  const places = minutes.length, all = 2 ** places - 1;
  let best = -1;                                   //@ all
  for (const plan of plans) {
    let seen = 0, length = 0;
    for (let i = 0; i < plan.length; i++) {
      seen |= 1 << plan[i];                        //@ tick
      length += minutes[plan[i]][plan[(i + 1) % plan.length]];   //@ add
    }
    if (seen === all && plan.length === places && (best < 0 || length < best)) {
      best = length;                               //@ best
    }
  }
  return best;                                     //@ end
}
` } }],
}
