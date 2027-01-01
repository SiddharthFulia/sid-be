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
  cases: [
    { name: 'The bag holds nothing', in: { parcels: [[1, 5], [2, 8]], limit: 0 } },
    { name: 'All of them fit', in: { parcels: [[1, 4], [2, 6], [3, 5]], limit: 8 } },
    { name: 'It fits to the kilo', in: { parcels: [[4, 7], [5, 9]], limit: 5 } },
    { name: 'One heavy parcel beats two light ones', in: { parcels: [[2, 3], [3, 4], [6, 20]], limit: 7 } },
    { name: 'Two light parcels beat a heavy one', in: { parcels: [[5, 9], [3, 6], [3, 6]], limit: 6 } },
    { name: 'Two equal parcels', in: { parcels: [[3, 5], [3, 5], [2, 1]], limit: 6 } },
    { name: 'A light one that would be taken again', in: { parcels: [[1, 3], [4, 7], [5, 8]], limit: 8 } },
    { name: 'The bag stays partly empty', in: { parcels: [[5, 30], [2, 4], [2, 5]], limit: 6 } },
    { name: 'The best three of five', in: { parcels: [[2, 6], [3, 8], [4, 9], [1, 1], [5, 12]], limit: 8 } },
  ],
  large: [20, 100],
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
