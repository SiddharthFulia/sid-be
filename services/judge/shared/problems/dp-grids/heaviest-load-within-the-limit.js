// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'easy',
  call: {
    name: 'heaviestLoad',
    takes: {
      trucks: { type: 'int[]', label: 'Trucks in tonnes', min: 1, max: 10000, least: 1, upTo: 100, most: 4 },
      limit: { type: 'int', label: 'Limit of the ferry', min: 0, max: 10000, most: 9 },
    },
    gives: 'int',
  },
  examples: [
    { in: { trucks: [7, 3, 5, 7], limit: 9 }, out: 8, why: '3 + 5 = 8. No selection weighs exactly 9, and with a 7 on board nothing else fits.' },
    { in: { trucks: [6, 5], limit: 9 }, out: 6, why: 'Together they weigh 11, and that is too much. So the heavier one crosses alone.' },
    { in: { trucks: [12, 10], limit: 9 }, out: 0, why: 'Both are too heavy, and the ferry crosses empty.' },
  ],
  hidden: [
    { name: 'Nothing may drive on', in: { trucks: [4, 2], limit: 0 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'One truck that just fits', in: { trucks: [6], limit: 6 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One truck, one tonne too heavy', in: { trucks: [7], limit: 6 }, breaks: 'Code that takes the load closest to the limit, even if it is above.', catches: ['Takes the load closest to the limit, even if it is above'] },
    { name: 'All of them fit', in: { trucks: [1, 2, 3], limit: 9 }, breaks: 'Code that adds to the set while going through it, so a truck drives twice.', catches: ['Adds to the set while going through it, so a truck drives twice'] },
    { name: 'Two equal trucks', in: { trucks: [4, 6, 4], limit: 9 }, breaks: 'Code that lets the heaviest truck on first, then whatever still fits.', catches: ['Lets the heaviest truck on first, then whatever still fits', 'Takes the load closest to the limit, even if it is above'] },
    { name: 'The light ones are in the way', in: { trucks: [2, 3, 8], limit: 8 }, breaks: 'Code that lets the lightest trucks on first, as many as possible.', catches: ['Lets the lightest trucks on first, as many as possible'] },
    { name: 'One that would have to drive twice', in: { trucks: [2, 9], limit: 5 }, breaks: 'Code that adds to the set while going through it, so a truck drives twice.', catches: ['Adds to the set while going through it, so a truck drives twice'] },
    { name: 'One tonne over', in: { trucks: [5, 5], limit: 9 }, breaks: 'Code that takes the load closest to the limit, even if it is above.', catches: ['Takes the load closest to the limit, even if it is above'] },
    { name: 'The heaviest is not part of it', in: { trucks: [8, 6, 3, 2], limit: 9 }, breaks: 'Code that lets the heaviest truck on first, then whatever still fits.', catches: ['Lets the heaviest truck on first, then whatever still fits', 'Lets the lightest trucks on first, as many as possible'] },
    { name: 'Random, size 100', size: 100, make: 'random', breaks: 'Ways that are right but too slow. “Decide for each truck: stay or drive on” runs out of time here.', catches: ['stay-or-drive-on', 'Lets the lightest trucks on first, as many as possible'] },
    { name: 'Hardest, size 100', size: 100, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Decide for each truck: stay or drive on” runs out of time here.', catches: ['stay-or-drive-on', 'Lets the lightest trucks on first, as many as possible'] },
  ],
  random: (r, n) => {
    if (!n) return { trucks: upTo(r.int(1, 4)).map(() => r.int(1, 10)), limit: r.int(1, 9) }
    const step = r.pick([1, 3, 7])
    return { trucks: upTo(n).map(() => step * r.int(1, 100)), limit: n * 100 }
  },
  worst: (n) => ({ trucks: upTo(n).map((i) => 3 * (20 + ((i * 11) % 37))), limit: n * 100 }),
  approaches: [{ code: { js: `
function heaviestLoad(trucks, limit) {
  const fits = (1n << BigInt(limit + 1)) - 1n;
  let loads = 1n;                                //@ begin
  for (const truck of trucks) {
    const moved = (loads << BigInt(truck)) & fits;   //@ shift
    loads |= moved;                              //@ join
  }
  return loads.toString(2).length - 1;           //@ end
}
` } }],
}
