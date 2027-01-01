// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const flip = (train, k) => [...train.slice(0, k).reverse(), ...train.slice(k)]
const sorted = (train) => train.every((w, i) => !i || train[i - 1] < w)
export default {
  level: 'medium',
  call: {
    name: 'flipsToSort',
    takes: { wagons: { type: 'int[]', label: 'Wagons', min: 1, max: 100, least: 1, upTo: 100, most: 6 } },
    gives: 'int[]',
    valid: ({ wagons }) => ([...wagons].sort((a, b) => a - b).every((w, i) => w === i + 1) ? undefined : `The wagons have to be the numbers 1 to ${wagons.length}, each of them once.`),
  },
  same(got, want, { wagons }) {
    if (!Array.isArray(got) || got.length > 2 * wagons.length || !got.every((k) => Number.isInteger(k) && k >= 1 && k <= wagons.length)) return false
    return sorted(got.reduce(flip, wagons))
  },
  examples: [
    { in: { wagons: [2, 4, 3, 1] }, out: [3, 2, 4], why: 'Flip 3 gives 3, 4, 2, 1. Flip 2 gives 4, 3, 2, 1. Flip 4 turns the whole train: 1, 2, 3, 4. The list 2, 4, 2, 3, 2 leads there too, so it is right as well.' },
    { in: { wagons: [3, 1, 2] }, out: [3, 2], why: 'Flip 3 gives 2, 1, 3. Now wagon 3 is in its place, and flip 2 puts the other two right.' },
    { in: { wagons: [1, 2, 3, 4, 5] }, out: [], why: 'The train is in order already.' },
  ],
  cases: [
    { name: 'One wagon', in: { wagons: [1] } },
    { name: 'Two the wrong way round', in: { wagons: [2, 1] } },
    { name: 'The whole train is reversed', in: { wagons: [6, 5, 4, 3, 2, 1] } },
    { name: 'The largest stands in front', in: { wagons: [5, 1, 2, 3, 4] } },
    { name: 'The smallest stands at the end', in: { wagons: [2, 3, 4, 5, 1] } },
    { name: 'Only the front pair is wrong', in: { wagons: [2, 1, 3, 4, 5, 6] } },
    { name: 'Four flips are needed at least', in: { wagons: [3, 1, 4, 2] } },
  ],
  large: [15, 100],
  random: (r, n = r.int(2, 6)) => ({ wagons: r.shuffle(range(1, n + 1)) }),
  worst: (n) => ({ wagons: [...range(1, n + 1).filter((x) => x % 2 === 0), ...range(1, n + 1).filter((x) => x % 2)] }),
  approaches: [{ code: { js: `
function flipsToSort(wagons) {
  const flips = [];                              //@ begin
  for (let size = wagons.length; size > 1; size--) {
    let place = wagons.indexOf(size) + 1;        //@ start
    for (const k of flips) {
      if (place <= k)                            //@ look
        place = k + 1 - place;                   //@ follow
    }
    if (place === size) continue;                //@ home
    if (place > 1) flips.push(place);            //@ two
    flips.push(size);                            //@ note
  }
  return flips;                                  //@ end
}
` } }],
}
