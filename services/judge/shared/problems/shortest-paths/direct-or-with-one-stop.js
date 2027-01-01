// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[1, 4, 30], [1, 0, 12], [0, 4, 15], [1, 2, 4], [2, 3, 3], [3, 4, 2], [1, 3, 14]]
const other = (r, n, x) => (x + r.int(1, n - 1)) % n
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'lowestFare',
    takes: {
      n: { type: 'int', label: 'Towns', min: 2, max: 1000, most: 7 },
      rides: { type: 'int[][]', label: 'Rides (from, to, price)', min: 0, max: 100000, least: 0, upTo: 100000, most: 9 },
      start: { type: 'int', label: 'Start', min: 0, max: 999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 999 },
    },
    gives: 'int',
    valid({ n, rides, start, goal }) {
      if (start === goal) return 'Start and goal have to be two different towns.'
      if (start >= n || goal >= n) return `There is no town ${Math.max(start, goal)}. With ${n} towns the last one is ${n - 1}.`
      for (const ride of rides) {
        if (ride.length !== 3) return 'Each ride needs two towns and a price, such as [0, 2, 15].'
        if (ride[0] >= n || ride[1] >= n) return `There is no town ${Math.max(ride[0], ride[1])}. With ${n} towns the last one is ${n - 1}.`
        if (ride[0] === ride[1]) return `A ride leads from town ${ride[0]} to itself.`
        if (ride[2] < 1) return 'Each ride costs at least 1.'
      }
    },
  },
  examples: [
    { in: { n: 5, rides: FIRST, start: 1, goal: 4 }, out: 16, why: 'With a change in town 3 the trip costs 14 + 2 = 16. By way of town 0 it would be 27, and the direct van wants 30. The trip 1, 2, 3, 4 for 9 needs two changes.' },
    { in: { n: 4, rides: [[3, 1, 6], [1, 0, 2], [0, 2, 7]], start: 3, goal: 2 }, out: -1, why: 'The only way leads over the towns 1 and 0, and that is one change too many.' },
    { in: { n: 3, rides: [[2, 0, 9], [2, 1, 3], [1, 0, 4], [1, 0, 8]], start: 2, goal: 0 }, out: 7, why: 'Two vans go from 1 to 0. With the cheaper one the trip costs 3 + 4 = 7, which is less than 9 for the direct van.' },
  ],
  hidden: [
    { name: 'No rides at all', in: { n: 2, rides: [], start: 0, goal: 1 }, breaks: 'Returning the large number the search for the lowest price began with. Nobody drives, so the answer is -1.' },
    { name: 'One ride, the dearest there is', in: { n: 2, rides: [[1, 0, 100000]], start: 1, goal: 0 }, breaks: 'Looking only for trips with a change. This one needs none.', catches: ['Forgets the direct ride'] },
    { name: 'The direct ride is no bargain', in: { n: 3, rides: [[0, 2, 9], [0, 1, 4], [1, 2, 4]], start: 0, goal: 2 }, breaks: 'Stopping as soon as a direct ride is found. With a change it costs 8 and not 9.', catches: ['Takes the direct ride whenever there is one'] },
    { name: 'A bargain with two changes', in: { n: 4, rides: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 3, 50]], start: 0, goal: 3 }, breaks: 'Searching for the cheapest way of all. It costs 3, but the bass would change vans twice.', catches: ['Allows any number of changes'] },
    { name: 'The cheap van stands first', in: { n: 3, rides: [[0, 1, 2], [0, 1, 7], [1, 2, 3], [1, 2, 6]], start: 0, goal: 2 }, breaks: 'Writing each price over the one before. The last van from 0 to 1 is the dear one.', catches: ['Keeps the last price between two towns'] },
    { name: 'A cheap ride to the wrong town', in: { n: 4, rides: [[2, 1, 1], [1, 3, 20], [2, 0, 5], [0, 3, 5]], start: 2, goal: 3 }, breaks: 'Taking the cheapest van out of the start and looking on from there. That makes 21, and by way of town 0 it is 10.', catches: ['Begins with the cheapest ride'] },
    { name: 'Two vans come towards you', in: { n: 3, rides: [[1, 0, 2], [2, 1, 2]], start: 0, goal: 2 }, breaks: 'Using a ride against its direction. Both vans go the other way.', catches: ['Uses each ride in both directions'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going on over more than one change. With 100 rides from each town there is a way of several cheap ones.', catches: ['Allows any number of changes'] },
    { name: 'Largest size, half leave, half arrive', size: 100000, make: 'worst', breaks: 'Going through all rides again for each van that leaves the start: 50,000 times 100,000 steps.', catches: ['ride-by-ride'] },
    { name: 'Largest size, every pair at top price', size: 100000, make: (r, n) => { const towns = Math.min(1000, Math.max(3, n >> 1)); return { n: towns, rides: range(0, n).map((i) => { const town = 1 + ((i >> 1) % (towns - 2)); return i % 2 ? [town, towns - 1, 100000] : [0, town, 100000] }), start: 0, goal: towns - 1 } }, want: () => 200000, breaks: 'Comparing 50,000 vans from the start with all rides, although many of them go to the same town at the same price.', catches: ['ride-by-ride', 'Forgets that there are two rides to pay'] },
  ],
  random(r, n) {
    if (n) { const towns = Math.min(1000, Math.max(3, n >> 2)); return { n: towns, rides: r.list(n, () => { const a = r.int(0, towns - 1); return [a, other(r, towns, a), r.int(1, 100000)] }), start: 0, goal: towns - 1 } }
    const few = r.int(3, 5), start = r.int(0, few - 1)
    const rides = r.list(r.int(0, 9), () => { const a = r.int(0, few - 1); return [a, other(r, few, a), r.int(1, 20)] })
    return { n: few, rides: rides.filter(([a, b], i) => rides.slice(0, i).filter((x) => x[0] === a && x[1] === b).length < 2), start, goal: other(r, few, start) }
  },
  worst: (n) => { const towns = Math.min(1000, Math.max(3, n >> 1)); return { n: towns, rides: range(0, n).map((i) => { const town = 1 + ((i * 7) % (towns - 2)), price = 1 + ((i * 7919) % 100000); return i < n >> 1 ? [0, town, price] : [town, towns - 1, price] }), start: 0, goal: towns - 1 } },
  approaches: [{ code: { js: `
function lowestFare(n, rides, start, goal) {
  const first = Array(n).fill(Infinity);             //@ begin
  const second = Array(n).fill(Infinity);            //@ begin
  for (const [a, b, price] of rides) {
    if (a === start) first[b] = Math.min(first[b], price);     //@ first
    if (b === goal) second[a] = Math.min(second[a], price);    //@ second
  }

  let best = first[goal];                            //@ direct
  for (let town = 0; town < n; town++) {
    best = Math.min(best, first[town] + second[town]);         //@ meet
  }
  return best < Infinity ? best : -1;                //@ end
}
` } }],
}
