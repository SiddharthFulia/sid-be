// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'orderByRoute',
    takes: {
      parcels: { type: 'int[]', label: 'Parcels', min: 1, max: 1000000, least: 0, upTo: 50000, most: 8 },
      route: { type: 'int[]', label: 'Route', min: 1, max: 1000000, least: 0, upTo: 1000, most: 6 },
    },
    gives: 'int[]',
    valid: ({ route }) => (new Set(route).size < route.length ? 'Route: every house may stand there only once.' : undefined),
  },
  examples: [
    { in: { parcels: [9, 4, 12, 7, 4, 25, 7, 2], route: [7, 12, 4] }, out: [7, 7, 12, 4, 4, 2, 9, 25], why: 'The van passes 7 first, then 12, then 4. Nobody drives to 9, 25 and 2, so they follow at the end, rising.' },
    { in: { parcels: [5, 30, 8, 30], route: [8, 6, 30] }, out: [8, 30, 30, 5], why: 'House 6 is on the route but gets nothing today. 5 is the smallest number and still comes last, because it is not on the route.' },
    { in: { parcels: [31, 8, 100], route: [] }, out: [8, 31, 100], why: 'Without a route every house is unknown. What is left is plain sorting.' },
  ],
  cases: [
    { name: 'No parcels', in: { parcels: [], route: [3, 1] } },
    { name: 'Nobody on the route', in: { parcels: [40, 6, 6, 13], route: [2, 5] } },
    { name: 'Everybody on the route', in: { parcels: [1, 2, 3, 3, 2, 1], route: [3, 1, 2] } },
    { name: 'All for one house', in: { parcels: [8, 8, 8], route: [9, 8] } },
    { name: 'Unknown numbers of different length', in: { parcels: [100, 9, 31, 10, 1000], route: [31] } },
    { name: 'The route falls', in: { parcels: [1, 5, 3, 4, 2], route: [5, 4, 3, 2, 1] } },
    { name: 'Smallest and largest numbers', in: { parcels: [999999, 1000000, 1, 1000000, 2], route: [1000000, 2] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 8)) {
    const top = n > 8 ? 99999 : r.pick([6, 12, 40]), stops = new Set(), m = n > 8 ? Math.min(1000, n) : r.int(0, 5)
    while (stops.size < m) stops.add(r.int(1, top))
    const route = r.shuffle([...stops])
    return { parcels: Array.from({ length: n }, () => (route.length && r.chance(0.6) ? r.pick(route) : r.int(1, top))), route }
  },
  worst: (n) => ({ parcels: Array.from({ length: n }, (_, i) => 99999 - i), route: Array.from({ length: Math.min(n, 1000) }, (_, i) => i + 1) }),
  approaches: [{ code: { js: `
function orderByRoute(parcels, route) {
  const place = new Map(route.map((house, i) => [house, i]));   //@ place
  const key = (house) => place.get(house) ?? route.length + house;   //@ key
  return [...parcels].sort((a, b) => key(a) - key(b));   //@ sort
}
` } }],
}
