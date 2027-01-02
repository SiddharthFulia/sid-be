// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const powerBelow = (n) => 2 ** Math.floor(Math.log2(n))
const house = (flats, extra = () => 0) => {
  const n = flats.length, meters = [...Array(n).fill(0), ...flats]
  for (let i = n - 1; i > 0; i--) meters[i] = Math.max(0, meters[2 * i] + meters[2 * i + 1] + extra(i))
  return meters
}
export default {
  level: 'easy',
  sections: ['binary-trees'],
  call: {
    name: 'firstLeak',
    takes: { meters: { type: 'int[]', label: 'Litres each meter shows', min: 0, max: 1000000000, least: 2, upTo: 131072, most: 16 } },
    gives: 'int',
    valid({ meters }) {
      if (powerBelow(meters.length) !== meters.length) return 'The list has 2 · n places, and n is a power of two. So its length is 2, 4, 8, 16 and so on.'
      if (meters[0] !== 0) return 'Place 0 is not used. Write a 0 there.'
      return undefined
    },
  },
  examples: [
    { in: { meters: [0, 41, 20, 21, 9, 11, 13, 8, 4, 5, 6, 3, 7, 6, 8, 0] }, out: 5, why: 'Behind meter 5 are the flats 10 and 11 with 6 + 3 = 9, but it shows 11. Meter 2 fits: 9 + 11 = 20.' },
    { in: { meters: [0, 30, 12, 18, 5, 7, 10, 8] }, out: 0, why: 'Four flats. 5 + 7 = 12, 10 + 8 = 18 and 12 + 18 = 30, so nothing is lost.' },
    { in: { meters: [0, 25, 9, 14, 4, 5, 6, 7] }, out: 1, why: 'Two meters do not fit: 9 + 14 is not 25, and 6 + 7 is not 14. Meter 1 has the smaller number.' },
  ],
  hidden: [
    { name: 'A single flat', in: { meters: [0, 7] }, breaks: 'A house without any split. Meter 1 is a flat, and nothing has to be compared.', catches: ['Goes on into the flats'] },
    { name: 'Two flats and a leak', in: { meters: [0, 12, 5, 6] }, breaks: 'A loop that ends one meter too early. Here the only split is also the last one.', catches: ['Stops before the last split'] },
    { name: 'The last split leaks', in: { meters: house([3, 1, 4, 1, 5, 9, 2, 6], (i) => (i === 7 ? 3 : 0)) }, breaks: 'Stopping before meter n − 1. It is the last one in front of a split.', catches: ['Stops before the last split', 'Adds up the flats behind each meter'] },
    { name: 'Nothing leaks', in: { meters: house([2, 7, 1, 8, 2, 8, 1, 8]) }, breaks: 'Comparing a flat with places behind the end of the list.', catches: ['Goes on into the flats', 'Looks for the two at 2i + 1 and 2i + 2'] },
    { name: 'Two leaks', in: { meters: house([1, 1, 1, 1], (i) => (i > 1 ? i : 0)) }, breaks: 'Returning the last one that was found. The smallest number is wanted.', catches: ['Returns the last one'] },
    { name: 'The street fits the flats', in: { meters: [0, 20, 11, 9, 5, 5, 5, 5] }, breaks: 'Comparing only the meter at the street with all flats. One meter shows one litre too much here, the other one too little.', catches: ['Compares only the street with the flats'] },
    { name: 'The largest values', in: { meters: [0, 1000000000, 1000000000, 1000000000] }, breaks: 'Nothing if you add two numbers only. All flats of a large house together could be too much for 32 bits.' },
    { name: 'A meter that shows too little', in: { meters: [0, 9, 4, 5, 2, 3, 0, 5] }, breaks: 'Asking only whether a meter shows more than the two behind it.', catches: ['Only looks for meters that show more'] },
    { name: 'A thousand flats, by chance', size: 1024, make: (r, n) => { const last = powerBelow(n) - 1, bad = [r.int(2, last), r.int(2, last), last]; return { meters: house(r.ints(last + 1, 0, 5000), (i) => (bad.includes(i) ? 1 : 0)) } }, breaks: 'Anything that is only right for a few flats. Three meters do not fit here.', catches: ['Adds up the flats behind each meter', 'Returns the last one'] },
    { name: 'Largest size, nothing leaks', size: 65536, make: (r, n) => ({ meters: house(r.ints(powerBelow(n), 0, 15000)) }), want: () => 0, breaks: 'Going through all flats again for each meter on the way.', catches: ['Goes on into the flats'] },
    { name: 'Largest size, only the last split', size: 65536, make: (r, n) => ({ meters: house(r.ints(powerBelow(n), 0, 15000), (i) => (i === powerBelow(n) - 1 ? -1 : 0)) }), want: ({ meters }) => meters.length / 2 - 1, breaks: 'Ending too early. Only the very last comparison finds the meter, which shows one litre too little.', catches: ['Stops before the last split', 'Adds up the flats behind each meter'] },
  ],
  random: (r, n) => {
    const flats = n === undefined ? 2 ** r.int(0, 3) : powerBelow(n), often = r.pick([0, 1, 2, 3])
    return { meters: house(r.ints(flats, 0, n === undefined ? 9 : 5000), (i) => (r.int(1, n === undefined ? 8 : flats) <= often && i > (n ? 9 : 0) ? r.pick([-2, -1, 1, 2, 3]) : 0)) }
  },
  worst: (n) => ({ meters: house(Array(powerBelow(n)).fill(1)) }),
  approaches: [{ code: { js: `
function firstLeak(meters) {
  const n = meters.length / 2;                           //@ begin
  for (let i = 1; i < n; i++) {
    if (meters[i] !== meters[2 * i] + meters[2 * i + 1]) {  //@ compare
      return i;                                          //@ found
    }
  }
  return 0;                                              //@ none
}
` } }],
}
