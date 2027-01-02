// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'bestRide',
    takes: {
      parcels: { type: 'int[][]', label: 'Parcels [kilos, pay]', min: 1, max: 10000, least: 1, upTo: 100, most: 5, width: 2 },
      limit: { type: 'int', label: 'Limit of the bag', min: 0, max: 10000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { parcels: [[3, 11], [5, 20], [6, 21], [4, 14]], limit: 7 }, out: 25, why: 'The parcels of 3 and 4 kilos weigh 7 together and bring 11 + 14 = 25.' },
    { in: { parcels: [[2, 9]], limit: 5 }, out: 9, why: 'There is only one such parcel, so 3 kilos stay free.' },
    { in: { parcels: [[4, 30], [6, 50]], limit: 3 }, out: 0, why: 'Both are too heavy, so the ride brings nothing.' },
  ],
  hidden: [
    { name: 'The bag holds nothing', in: { parcels: [[1, 5], [2, 8]], limit: 0 }, breaks: 'Code that takes a parcel before it looks whether it still fits.' },
    { name: 'All of them fit', in: { parcels: [[1, 4], [2, 6], [3, 5]], limit: 8 }, breaks: 'Code that fills the one row from left to right.', catches: ['Fills the one row from left to right', 'Only counts loads that fill the bag to the kilo'] },
    { name: 'It fits to the kilo', in: { parcels: [[4, 7], [5, 9]], limit: 5 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One heavy parcel beats two light ones', in: { parcels: [[2, 3], [3, 4], [6, 20]], limit: 7 }, breaks: 'Code that only counts loads that fill the bag to the kilo.', catches: ['Only counts loads that fill the bag to the kilo'] },
    { name: 'Two light parcels beat a heavy one', in: { parcels: [[5, 9], [3, 6], [3, 6]], limit: 6 }, breaks: 'Code that takes the highest pay first.', catches: ['Takes the highest pay first'] },
    { name: 'Two equal parcels', in: { parcels: [[3, 5], [3, 5], [2, 1]], limit: 6 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A light one that would be taken again', in: { parcels: [[1, 3], [4, 7], [5, 8]], limit: 8 }, breaks: 'Code that takes the best pay per kilo first.', catches: ['Takes the best pay per kilo first', 'Fills the one row from left to right', 'Only counts loads that fill the bag to the kilo'] },
    { name: 'The bag stays partly empty', in: { parcels: [[5, 30], [2, 4], [2, 5]], limit: 6 }, breaks: 'Code that only counts loads that fill the bag to the kilo.', catches: ['Only counts loads that fill the bag to the kilo'] },
    { name: 'The best three of five', in: { parcels: [[2, 6], [3, 8], [4, 9], [1, 1], [5, 12]], limit: 8 }, breaks: 'Code that takes the best pay per kilo first, or that fills the one row from left to right.', catches: ['Takes the best pay per kilo first', 'Fills the one row from left to right'] },
    { name: 'Random, size 100', size: 100, make: 'random', breaks: 'Ways that are right but too slow. “Take or leave each parcel” runs out of time here.', catches: ['take-or-leave-each', 'Takes the best pay per kilo first', 'Takes the highest pay first', 'Fills the one row from left to right'] },
    { name: 'Hardest, size 100', size: 100, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Take or leave each parcel” runs out of time here.', catches: ['take-or-leave-each', 'Fills the one row from left to right', 'Only counts loads that fill the bag to the kilo'] },
  ],
  random: (r, n) => (n
    ? { parcels: upTo(n).map(() => { const kilos = r.int(1, n * 4); return [kilos, Math.max(1, kilos * 3 + r.int(-20, 20))] }), limit: n * 100 }
    : { parcels: upTo(r.int(1, 5)).map(() => [r.int(1, 6), r.int(1, 20)]), limit: r.int(1, 8) }),
  worst: (n) => ({ parcels: upTo(n).map((i) => [1 + (i % 7), 10 + ((i * 13) % 29)]), limit: n * 100 }),
  approaches: [{ code: { js: `
function bestRide(parcels, limit) {
  const best = new Array(limit + 1).fill(0);         //@ begin
  for (const [kilos, pay] of parcels) {              //@ parcel
    for (let w = limit; w >= kilos; w--) {           //@ take
      best[w] = Math.max(best[w], best[w - kilos] + pay);   //@ take better
    }
  }
  return best[limit];                                //@ end
}
` } }],
}
