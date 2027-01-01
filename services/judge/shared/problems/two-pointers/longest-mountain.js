// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'widestMountain',
    takes: { horizon: { type: 'int[]', label: 'Heights', min: 0, max: 10000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { horizon: [4, 7, 5, 2, 6, 9, 8, 3, 3, 1] }, out: 5, why: 'The mountain 2, 6, 9, 8, 3 takes up five places. The one before it, 4, 7, 5, 2, has four. Both share the valley with the 2.' },
    { in: { horizon: [1, 9, 1, 2, 3, 4, 2] }, out: 5, why: 'The top with 9 is the highest, but its mountain is only three places wide. The one with the top 4 is wider: 1, 2, 3, 4, 2.' },
    { in: { horizon: [2, 5, 5, 3] }, out: 0, why: 'It goes up and it goes down, but in between it is flat. So there is no single top.' },
  ],
  cases: [
    { name: 'A single place', in: { horizon: [3] } },
    { name: 'The smallest mountain', in: { horizon: [1, 2, 1] } },
    { name: 'Only up', in: { horizon: [1, 3, 6, 8] } },
    { name: 'Only down', in: { horizon: [9, 5, 4, 0] } },
    { name: 'Everything flat', in: { horizon: [4, 4, 4, 4] } },
    { name: 'The whole row is one mountain', in: { horizon: [0, 2, 5, 9, 6, 1] } },
    { name: 'Two mountains share a valley', in: { horizon: [3, 5, 1, 2, 4, 3] } },
    { name: 'Flat just before the top', in: { horizon: [1, 4, 4, 6, 2] } },
    { name: 'Flat at both feet', in: { horizon: [2, 2, 5, 3, 3] } },
    { name: 'The widest one comes last', in: { horizon: [8, 9, 7, 7, 1, 3, 5, 10, 4] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    if (n <= 10) return { horizon: r.ints(n, 0, r.pick([3, 6, 12])) }
    const horizon = [r.int(3000, 7000)]
    let way = 1, left = 0
    while (horizon.length < n) {
      if (!left) { way = -way; left = r.int(1, r.chance(0.1) ? 300 : 12) }
      left--
      horizon.push(Math.max(0, Math.min(10000, horizon.at(-1) + way * (r.chance(0.02) ? 0 : r.int(1, 9)))))
    }
    return { horizon }
  },
  worst: (n) => { const half = Math.min(Math.floor(n / 2), 10000); return { horizon: range(0, n).map((i) => { const k = i % (2 * half); return k <= half ? k : 2 * half - k }) } },
  approaches: [{ code: { js: `
function widestMountain(horizon) {
  let up = 0, down = 0, best = 0;            //@ begin
  for (let i = 1; i < horizon.length; i++) {
    const a = horizon[i - 1], b = horizon[i];
    if (a === b || (b > a && down > 0)) {
      up = down = 0;                         //@ new
    }
    if (b > a) up++;                         //@ up
    if (b < a) down++;                       //@ down
    if (up > 0 && down > 0) {
      best = Math.max(best, up + down + 1);  //@ best
    }
  }
  return best;                               //@ end
}
` } }],
}
