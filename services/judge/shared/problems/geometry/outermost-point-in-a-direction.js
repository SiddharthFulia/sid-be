// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'easy',
  call: {
    name: 'lastBuoy',
    takes: {
      buoys: { type: 'int[][]', label: 'Places of the buoys', min: -30000000, max: 30000000, least: 1, upTo: 50000, wide: 2, most: 8 },
      wave: { type: 'int[]', label: 'Direction of the wave', min: -30000000, max: 30000000, least: 2, upTo: 2, most: 2 },
    },
    gives: 'int',
    valid({ buoys, wave }) {
      if (buoys.some((p) => p.length !== 2)) return 'Every buoy needs exactly two numbers, x and y.'
      if (wave[0] === 0 && wave[1] === 0) return 'The wave has to move, so its two numbers cannot both be 0.'
    },
  },
  examples: [
    { in: { buoys: [[3, 8], [9, 1], [5, 5], [8, 4], [6, 7], [1, 3]], wave: [2, 1] }, out: 3, why: 'The front reaches (8, 4) last. (9, 1) is further right and (3, 8) further up, but both are passed before.' },
    { in: { buoys: [[4, 1], [2, 5], [2, 2], [6, 3]], wave: [-1, 0] }, out: 1, why: 'The wave goes straight to the left. Two buoys float at x = 2 and are reached together, so the smaller index counts.' },
    { in: { buoys: [[7, 7], [1, 1], [4, 4]], wave: [1, -1] }, out: 0, why: 'All three lie along the front. It reaches them at the same moment.' },
  ],
  cases: [
    { name: 'A single buoy, behind the start', in: { buoys: [[-5, -5]], wave: [1, 1] } },
    { name: 'All places below zero', in: { buoys: [[-9, -2], [-4, -8], [-3, -5], [-7, -1]], wave: [1, 2] } },
    { name: 'Straight down', in: { buoys: [[3, 4], [8, 1], [5, 6], [1, 1]], wave: [0, -3] } },
    { name: 'A steep way, nearly straight up', in: { buoys: [[9, 6], [0, 7], [4, 7], [8, 6]], wave: [1, 9] } },
    { name: 'All at one place', in: { buoys: [[2, 6], [2, 6], [2, 6]], wave: [-3, 5] } },
    { name: 'The last two are reached together', in: { buoys: [[1, 1], [6, 2], [4, 6], [2, 5]], wave: [2, 1] } },
    { name: 'To the lower left', in: { buoys: [[2, 9], [9, 1], [3, 3], [1, 6]], wave: [-2, -3] } },
    { name: 'One step apart in the largest bay', in: { buoys: [[30000000, 29999999], [29999999, 30000000], [-30000000, 30000000]], wave: [29999999, 30000000] } },
    { name: 'Straight down, with all its force', in: { buoys: [[0, 0], [0, 5]], wave: [0, -30000000] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const m = n ? 30000000 : 9
    let wave
    do wave = [r.int(n ? -m : -3, n ? m : 3), r.int(n ? -m : -3, n ? m : 3)]; while (!wave[0] && !wave[1])
    const low = n || r.chance(0.3) ? -m : 0
    return { buoys: r.list(n ?? r.int(2, 8), () => [r.int(low, low < 0 && !n ? 0 : m), r.int(low, low < 0 && !n ? 0 : m)]), wave }
  },
  worst: (n) => ({ buoys: range(0, n).map((i) => [-29900000 + 1100 * i, ((i * 7919) % 1000) - 500]), wave: [3, 1] }),
  approaches: [{ code: { js: `
function lastBuoy(buoys, wave) {
  const [dx, dy] = wave;
  let best = 0;                              //@ start
  let farthest = buoys[0][0] * dx + buoys[0][1] * dy;   //@ start
  for (let i = 1; i < buoys.length; i++) {
    const far = buoys[i][0] * dx + buoys[i][1] * dy;    //@ number
    if (far > farthest) {
      best = i;                              //@ better
      farthest = far;                        //@ better
    }
  }
  return best;                               //@ end
}
` } }],
}
