// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[2, 1, 3], [3, 5, 2], [1, 3, -2], [3, 4, 6], [1, 4, 1], [0, 2, 5]]
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'oneRound',
    takes: {
      n: { type: 'int', label: 'Places', min: 1, max: 50000, most: 7 },
      known: { type: 'int[][]', label: 'Known rides (place, charge)', min: -100000000, max: 100000000, least: 0, upTo: 50000, most: 7 },
      streets: { type: 'int[][]', label: 'Streets (from, to, use)', min: -1000, max: 49999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int[][]',
    valid({ n, known, streets }) {
      const seen = new Set()
      for (const ride of known) {
        if (ride.length !== 2) return 'Each known ride needs a place and a charge, such as [0, 12].'
        if (ride[0] < 0 || ride[0] >= n) return `There is no place ${ride[0]}. With ${n} places the last one is ${n - 1}.`
        if (seen.has(ride[0])) return `Place ${ride[0]} stands twice among the known rides.`
        seen.add(ride[0])
      }
      for (const street of streets) {
        if (street.length !== 3) return 'Each street needs two places and its use, such as [0, 2, -5].'
        if (street[0] < 0 || street[1] < 0) return 'Places are numbered from 0.'
        if (street[0] >= n || street[1] >= n) return `There is no place ${Math.max(street[0], street[1])}. With ${n} places the last one is ${n - 1}.`
        if (street[0] === street[1]) return `A street leads from place ${street[0]} to itself.`
        if (street[2] > 1000) return 'A street uses at most 1,000.'
      }
    },
  },
  examples: [
    { in: { n: 6, known: [[0, 0], [1, 9], [2, 4], [4, 12]], streets: FIRST }, out: [[1, 7], [3, 5], [4, 8]], why: 'Place 1 goes from 9 to 7, place 3 is reached with 5, and place 4 goes from 12 to 11 and then to 8. The street from 3 to 5 came too early: nobody had been at 3 yet.' },
    { in: { n: 3, known: [[0, 0], [2, 6]], streets: [[1, 2, -4], [0, 2, 6]] }, out: [], why: 'No ride to place 1 is known, so its street is no use. From 0 to 2 it takes 6, and that is no better than the 6 that is known.' },
    { in: { n: 3, known: [[0, 0]], streets: [[0, 1, 3], [1, 2, 1], [2, 0, -5]] }, out: [[0, -1], [1, 3], [2, 4]], why: 'This circle gives back more than it uses. A second round would make all numbers smaller again, but only one is asked for.' },
  ],
  hidden: [
    { name: 'One place without streets', in: { n: 1, known: [], streets: [] }, breaks: 'Taking it for granted that the depot is in the list. Nothing is known here and nothing gets better, so the answer is empty.' },
    { name: 'Nobody has been at the start', in: { n: 3, known: [[0, 0]], streets: [[1, 2, -5]] }, breaks: 'Calculating with a large number for "no ride". Minus 5 it is a smaller one, and place 2 would seem to be reached.', catches: ['Goes on from places without a ride'] },
    { name: 'From nowhere to nowhere, twice', in: { n: 4, known: [[3, 7]], streets: [[0, 1, -1], [1, 2, -1]] }, breaks: 'Calculating with a large number for "no ride". Then the places 1 and 2 pass it on to each other, a little smaller each time.', catches: ['Goes on from places without a ride'] },
    { name: 'One place gets better three times', in: { n: 3, known: [[0, 0], [1, 20], [2, 1]], streets: [[0, 1, 9], [2, 1, 5], [0, 1, 2]] }, breaks: 'Writing a pair for every improvement. There are three, but all at the same place.', catches: ['Lists a place for every improvement'] },
    { name: 'A lucky order', in: { n: 4, known: [[0, 0]], streets: [[0, 1, 2], [1, 2, 2], [2, 3, 2]] }, breaks: 'Reading all numbers from the list before the round. Each street builds on the one before, so place 3 is reached with 6.', catches: ['Reads the numbers from before the round', 'Leaves out places that are reached for the first time'] },
    { name: 'An unlucky order', in: { n: 4, known: [[0, 0]], streets: [[2, 3, 2], [1, 2, 2], [0, 1, 2]] }, breaks: 'Going on until nothing changes any more. After one round only place 1 is reached.', catches: ['Goes on until nothing changes'] },
    { name: 'The street leads the other way', in: { n: 2, known: [[0, 5], [1, 0]], streets: [[0, 1, 3]] }, breaks: 'Riding up a one-way street. From 1 to 0 it would be 3, but the street leads from 0 to 1.', catches: ['Uses each street in both directions'] },
    { name: 'Just as good is not better', in: { n: 3, known: [[2, 7], [0, 0], [1, 4]], streets: [[0, 1, 4], [1, 2, 3]] }, breaks: 'Listing a place whose number stays the same. Both streets lead to the value that is known already.', catches: ['Takes an equal number for a better one'] },
    { name: 'Downhill and uphill', in: { n: 3, known: [[0, 3], [1, 3], [2, 3]], streets: [[2, 1, -1000], [0, 1, 1000]] }, breaks: 'Leaving out streets that charge the battery. Place 1 gets 3 - 1,000 = -997.', catches: ['Leaves out streets with a negative use'] },
    { name: 'Smallest and largest charge', in: { n: 3, known: [[0, -100000000], [1, 100000000]], streets: [[1, 2, 1000], [0, 1, -1000]] }, breaks: 'Taking 100,000,000 for "no ride". A ride with it is known, so place 2 gets 100,001,000.', catches: ['Leaves out places that are reached for the first time'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Writing a pair for every improvement. With two streets to each place many improve more than once.', catches: ['Lists a place for every improvement', 'Reads the numbers from before the round'] },
    { name: 'Largest size, downhill in order', size: 100000, make: (r, m) => { const n = Math.min(50000, (m >> 1) + 1); return { n, known: [[0, 0]], streets: range(0, m).map((i) => [i % n, (i + 1) % n, -1000]) } }, want: ({ n }) => (n === 50000 ? range(0, n).map((v) => [v, v ? -1000 * (n + v) : -2000 * n]) : undefined), breaks: 'Reading the numbers from before the round. Each street passes its number on to the next, twice round the town.', catches: ['Reads the numbers from before the round', 'Leaves out streets with a negative use'] },
    { name: 'Largest size, no ride is known', size: 100000, make: (r, m) => { const n = Math.min(50000, Math.max(2, m >> 1)); return { n, known: [], streets: r.list(m, () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(-1000, 0)] }) } }, want: () => [], breaks: 'Calculating with a large number for "no ride". Nobody has left the depot, so 100,000 streets downhill change nothing.', catches: ['Goes on from places without a ride'] },
    { name: 'Largest size, all just as good', size: 100000, make: (r, m) => { const n = Math.min(50000, m + 1); return { n, known: r.shuffle(range(0, n)).map((v) => [v, 3 * v]), streets: range(0, m).map((i) => [i % (n - 1), (i % (n - 1)) + 1, 3]) } }, want: () => [], breaks: 'Asking for "less than or equal". Each street leads to just the number that is known already, and the answer is empty.', catches: ['Takes an equal number for a better one'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(50000, Math.max(2, n >> 1)); return { n: size, known: r.shuffle(range(0, size)).slice(0, size - (size >> 2)).map((v) => [v, r.int(-1000, 1000)]), streets: r.list(n, () => { const a = r.int(0, size - 1); return [a, (a + r.int(1, size - 1)) % size, r.int(-1000, 1000)] }) } }
    const few = r.int(3, 6), pairs = r.shuffle(range(0, few).flatMap((a) => range(0, few).filter((b) => b !== a).map((b) => [a, b]))).slice(0, r.int(0, 8))
    return { n: few, known: r.shuffle(range(0, few)).slice(0, r.int(1, few - 1)).map((v) => [v, r.int(0, 15)]), streets: pairs.map(([a, b]) => [a, b, r.int(-4, 9)]) }
  },
  worst: (n) => ({ n, known: [[0, 0]], streets: range(1, n).map((v) => [v - 1, v, 1]) }),
  approaches: [{ code: { js: `
function oneRound(n, known, streets) {
  const best = Array(n).fill(Infinity);              //@ begin
  for (const [place, charge] of known) best[place] = charge;
  const improved = Array(n).fill(false);             //@ begin

  for (const [a, b, use] of streets) {
    if (best[a] === Infinity) continue;              //@ skip
    if (best[a] + use >= best[b]) continue;          //@ keep
    best[b] = best[a] + use;                         //@ better
    improved[b] = true;                              //@ better
  }

  const gained = [];                                 //@ end
  for (let v = 0; v < n; v++) {                      //@ end
    if (improved[v]) gained.push([v, best[v]]);      //@ end
  }
  return gained;                                     //@ end
}
` } }],
}
