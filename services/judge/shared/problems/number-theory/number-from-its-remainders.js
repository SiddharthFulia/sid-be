// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const common = (a, b) => (b ? common(b, a % b) : a)
const roundOf = (sizes) => sizes.reduce((all, s) => (all / common(all, s)) * s, 1)
const MOST = 999999999999999
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'ticksOnPhoto',
    takes: {
      sizes: { type: 'int[]', label: 'Places of each ring', min: 1, max: 30000000, least: 1, upTo: 10, most: 4 },
      shown: { type: 'int[]', label: 'Shown on the photo', min: 0, max: 29999999, least: 1, upTo: 10, most: 4 },
    },
    gives: 'long',
    valid({ sizes, shown }) {
      if (sizes.length !== shown.length) return 'The photo has to show one place for each ring.'
      const i = sizes.findIndex((s, k) => shown[k] >= s)
      if (i >= 0) return `A ring with ${sizes[i]} places has the numbers 0 to ${sizes[i] - 1}, so it cannot show ${shown[i]}.`
      return roundOf(sizes) > MOST ? 'Together the rings have to be back at 0 after at most 15 digits of ticks.' : undefined
    },
  },
  examples: [
    { in: { sizes: [4, 6, 5], shown: [1, 5, 1] }, out: 41, why: '41 is 10 · 4 + 1, 6 · 6 + 5 and 8 · 5 + 1. No smaller number does all three.' },
    { in: { sizes: [4, 6], shown: [1, 2] }, out: -1, why: 'The ring of 4 shows 1 only after an odd number of ticks, the ring of 6 shows 2 only after an even one.' },
    { in: { sizes: [3, 7], shown: [2, 0] }, out: 14, why: 'The ring of 7 is at 0 after 0, 7 and 14 ticks. The ring of 3 shows 0, 1 and 2 then.' },
    { in: { sizes: [8, 3], shown: [0, 0] }, out: 0, why: 'The photo may have been taken before the first tick.' },
  ],
  cases: [
    { name: 'Each ring makes the jumps longer', in: { sizes: [5, 3, 7], shown: [2, 1, 4] } },
    { name: 'A ring with one place', in: { sizes: [1], shown: [0] } },
    { name: 'Two rings that share a two', in: { sizes: [6, 4, 7], shown: [0, 0, 5] } },
    { name: 'Equal rings at different places', in: { sizes: [6, 6], shown: [2, 3] } },
    { name: 'The second ring already fits', in: { sizes: [12, 4], shown: [11, 3] } },
    { name: 'Only the last ring disagrees', in: { sizes: [4, 9, 6], shown: [1, 3, 5] } },
    { name: 'One tick before all are at 0', in: { sizes: [5, 8, 9], shown: [4, 7, 8] } },
    { name: 'A factor that comes three times', in: { sizes: [8, 12, 20], shown: [3, 7, 3] } },
    { name: 'Nothing has moved yet', in: { sizes: [2, 3, 4, 6], shown: [0, 0, 0, 0] } },
    { name: 'Rings with a thousand places', in: { sizes: [1000, 999, 7], shown: [456, 579, 4] } },
  ],
  large: [1000, 1000000, 30000000],
  random(r, n) {
    if (!n) {
      const sizes = r.list(r.int(1, 3), () => r.int(2, 9)), t = r.int(0, 300)
      return { sizes, shown: r.chance(0.8) ? sizes.map((s) => t % s) : sizes.map((s) => r.int(0, s - 1)) }
    }
    // Two large rings, and small ones that divide them, so that all together stay below 15 digits
    const a = r.int(n >> 1, n), b = r.int(n >> 1, n), small = range(1, 100).filter((d) => a % d === 0 || b % d === 0)
    const sizes = [a, b, ...r.list(8, () => r.pick(small))], t = r.int(0, roundOf(sizes) - 1)
    if (n < 1e7) return { sizes, shown: sizes.map((s) => t % s) }
    // The largest one is a fake: its last ring is as large as the first and stands one place further
    sizes[9] = a
    return { sizes, shown: sizes.map((s, i) => (i < 9 ? t : t + 1) % s) }
  },
  worst: (n) => ({ sizes: [n, n - 1 || 1], shown: [n - 1, Math.max(0, n - 2)] }),
  approaches: [{ code: { js: `
function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

function jumpsForOne(turn, size) {
  let rest = size, below = turn % size, x = 0, nextX = 1;
  while (below > 0) {
    const times = Math.floor(rest / below);
    [rest, below] = [below, rest - times * below];
    [x, nextX] = [nextX, x - times * nextX];
  }
  return (x % size + size) % size;
}

function ticksOnPhoto(sizes, shown) {
  let time = 0, step = 1;
  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i], g = gcd(step, size);
    const missing = ((shown[i] - time) % size + size) % size;   //@ missing
    if (missing % g !== 0) return -1;        //@ fake
    const one = jumpsForOne(step / g, size / g);     //@ one
    const jumps = missing / g * one % (size / g);    //@ jump
    time += jumps * step;                    //@ jump
    step = step / g * size;                  //@ join
  }
  return time;                               //@ end
}
` } }],
}
