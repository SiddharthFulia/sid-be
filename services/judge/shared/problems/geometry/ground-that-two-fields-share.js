// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const two = (v) => Math.round(v * 100) / 100 + 0
const name = ([x, y]) => `(${two(x)}, ${two(y)})`.replaceAll('-', '−')
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
function roundField(n, far, tall = far) {
  const s = Math.ceil(Math.sqrt(n / 1.8)) + 2, steps = [], common = (a, b) => { while (b) [a, b] = [b, a % b]; return Math.abs(a) }
  for (let x = -s; x <= s; x++) for (let y = 0; y <= s; y++) if ((y > 0 || x > 0) && common(x, y) === 1) steps.push([x, y])
  const half = steps.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[0] - b[0]).slice(0, Math.ceil(n / 2)), all = [...half, ...half.map(([x, y]) => [-x, -y])].sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]))
  let x = 0, y = 0
  const way = all.map(([u, v]) => [(x += u), (y += v)]), low = [0, 1].map((k) => way.reduce((m, p) => Math.min(m, p[k]), 1e9)), high = [0, 1].map((k) => way.reduce((m, p) => Math.max(m, p[k]), -1e9)), grow = [far, tall].map((f, k) => Math.max(1, Math.floor((2 * f) / (high[k] - low[k]))))
  return way.map((p) => p.map((v, k) => (v - low[k]) * grow[k] - Math.floor(((high[k] - low[k]) * grow[k]) / 2))).slice(0, Math.max(3, n))
}
function hull(points) {
  const order = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (all) => { const o = []; for (const p of all) { while (o.length > 1 && turn(o.at(-2), o.at(-1), p) <= 0) o.pop(); o.push(p) } return o.slice(0, -1) }
  return [...half(order), ...half(order.reverse())]
}
const turned = (r, field) => { const k = r.int(0, field.length - 1), out = [...field.slice(k), ...field.slice(0, k)]; return r.chance(0.5) ? out.reverse() : out }
const moved = (field, dx, dy) => field.map(([x, y]) => [x + dx, y + dy])
export default {
  level: 'hard',
  call: {
    name: 'disputedGround',
    takes: {
      first: { type: 'int[][]', label: 'Stones of the first field', min: -10000, max: 10000, least: 3, upTo: 1000, wide: 2, most: 6 },
      second: { type: 'int[][]', label: 'Stones of the second field', min: -10000, max: 10000, least: 3, upTo: 1000, wide: 2, most: 6 },
    },
    gives: 'double',
    valid(given) {
      for (const [field, which] of [[given.first, 'first'], [given.second, 'second']]) {
        if (field.some((p) => p.length !== 2)) return 'Every corner stone needs exactly two numbers, x and y.'
        const n = field.length
        let toLeft = false, toRight = false, swings = 0, last = 0, start = 0
        for (let i = 0; i < n; i++) {
          const a = field[i], b = field[(i + 1) % n], c = field[(i + 2) % n], t = turn(a, b, c), way = Math.sign(b[0] - a[0])
          if (t > 0) toLeft = true; else if (t < 0) toRight = true
          else if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) <= 0) return `The stones of the ${which} field have to be different and go once around it.`
          if (way) { if (last && way !== last) swings++; last = way; start ||= way }
        }
        if (toLeft && toRight) return `The ${which} field must not have a dent.`
        if (!toLeft && !toRight) return `The stones of the ${which} field must not all stand on one line.`
        if (swings + (last !== start) > 2) return `The stones must go around the ${which} field only once.`
      }
    },
  },
  examples: [
    { in: { first: [[1, 3], [6, 1], [9, 5], [6, 7], [2, 9]], second: [[5, 3], [5, 10], [13, 8], [12, 3]] }, out: 11.75, why: 'The shared ground has five corners. (9, 5) and (6, 7) are stones of the first field, (5, 3) is one of the second field. At (7.5, 3) and at (5, 7.5) two sides cross.' },
    { in: { first: [[0, 0], [12, 0], [0, 9]], second: [[3, 1], [5, 1], [5, 4], [3, 4]] }, out: 6, why: 'The second field lies inside the first one, so all of its 2 times 3 is shared. No side crosses another one.' },
    { in: { first: [[0, 0], [4, 1], [5, 6], [1, 5]], second: [[4, 1], [9, 0], [5, 6]] }, out: 0, why: 'The fields only touch, along the side from (4, 1) to (5, 6).' },
  ],
  hidden: [
    { name: 'Two fields far apart', in: { first: [[-9, -4], [-2, -8], [-3, 1]], second: [[2, 2], [9, 3], [7, 9], [3, 8]] }, breaks: 'Programs that stumble when no corner is left, or that find some ground all the same.' },
    { name: 'Frames that overlap, fields that do not', in: { first: [[0, 0], [10, 0], [0, 10]], second: [[9, 9], [9, 3], [3, 9]] }, breaks: 'Taking the frames around the fields. They share 36, but the slanted sides have a gap between them.', catches: ['Takes the ground that both frames share'] },
    { name: 'A star of two triangles', in: { first: [[0, 0], [12, 0], [6, 9]], second: [[0, 6], [6, -3], [12, 6]] }, breaks: 'Looking only for stones that stand in the other field. Here none does, and still the middle of the star is shared.', catches: ['Uses only stones that stand in the other field'] },
    { name: 'A cross of two bars', in: { first: [[-7, 2], [8, 2], [8, -1], [-7, -1]], second: [[3, -9], [-2, -9], [-2, 9], [3, 9]] }, breaks: 'The same with upright and level sides, both fields with the clock.', catches: ['Uses only stones that stand in the other field', 'Cuts on the wrong side when a field goes with the clock'] },
    { name: 'One deed inside the other', in: { first: [[1, 1], [2, 4], [4, 2]], second: [[-5, -5], [-6, 9], [9, 8], [8, -6]] }, breaks: 'Waiting for sides that cross. There are none, but the whole first field is shared.', catches: ['Says 0 when no sides cross', 'Cuts on the wrong side when a field goes with the clock'] },
    { name: 'The same field in both deeds', in: { first: [[0, 0], [7, -1], [10, 4], [5, 8], [-1, 5]], second: [[10, 4], [7, -1], [0, 0], [-1, 5], [5, 8]] }, breaks: 'Sides that lie on each other. They have no single crossing, and every corner is exactly on a line of the cut.', catches: ['Says 0 when no sides cross', 'Drops corners exactly on the cut'] },
    { name: 'Stones in the middle of straight sides', in: { first: [[0, 0], [3, 0], [8, 0], [8, 6], [8, 9], [4, 9], [0, 9]], second: [[3, 0], [12, 3], [8, 6], [3, 9]] }, breaks: 'Stones that stand exactly on a side of the other field. Each of them counts once, and no crossing comes on top.', catches: ['Drops corners exactly on the cut'] },
    { name: 'A crossing at thirds', in: { first: [[0, 0], [7, 1], [6, 8]], second: [[1, 6], [3, -2], [8, 5]] }, breaks: 'Rounding. Hardly any crossing of two sides lies on whole numbers.', catches: ['Rounds each crossing to whole numbers'] },
    { name: 'From border to border', in: { first: [[-10000, -10000], [10000, -10000], [10000, 10000], [-10000, 10000]], second: [[-10000, -9999], [10000, 9998], [9999, 10000], [-10000, -9998]] }, breaks: 'A strip of ground that is 28,000 long and less than 3 wide, across the largest field there is.' },
    { name: 'Only the tip reaches in', in: { first: [[0, 0], [10000, 0], [0, 10000]], second: [[5000, 4998], [10000, 9000], [9000, 10000]] }, breaks: 'Adding up many thin strips with the height in their middle. The shared ground is 2000/9002, about 0.22, and the frames share a hundred million times as much.', catches: ['Takes the ground that both frames share', 'Forgets the stones of the second field'] },
    { name: 'Two round fields', size: 60, make: (r, n) => { const k = Math.max(3, n); return { first: turned(r, roundField(k, 700, 500)), second: turned(r, moved(roundField(k, 400, 900), r.int(-300, 300), r.int(-300, 300))) } }, breaks: 'Everything at once: many stones of both fields and some crossings.', catches: ['Takes the ground that both frames share', 'Uses only stones that stand in the other field', 'Forgets the stones of the second field', 'Cuts on the wrong side when a field goes with the clock'] },
    { name: 'Largest size, two round fields', size: 1000, make: (r, n) => { const k = Math.max(3, n); return { first: turned(r, moved(roundField(k, 9000), r.int(-900, 900), r.int(-900, 900))), second: turned(r, moved(roundField(k, 9000), r.int(-900, 900), r.int(-900, 900))) } }, breaks: 'Going through all corners once more for every pair of sides. That would be a billion steps.', catches: ['Uses only stones that stand in the other field'] },
    { name: 'Largest size, almost the same field', size: 1000, make: (r, n) => { const field = roundField(Math.max(3, n), 9900); return { first: turned(r, field), second: turned(r, moved(field, 1, r.int(0, 2))) } }, breaks: 'Two copies of a field, moved by one step. Hundreds of sides run next to each other and hardly cross.' },
    { name: 'Largest size, wide and high', size: 1000, make: (r, n) => { const k = Math.max(3, n); return { first: turned(r, roundField(k, 9900, 3900)), second: turned(r, roundField(k, 3900, 9900)) } }, breaks: 'A wide field over a high one. Most stones are outside, and long rows of them fall away with each cut.', catches: ['Takes the ground that both frames share'] },
  ],
  random(r, n) {
    if (n) { const k = Math.max(3, Math.min(1000, n)); return { first: turned(r, moved(roundField(k, 9000), r.int(-900, 900), r.int(-900, 900))), second: turned(r, moved(roundField(k, 9000), r.int(-900, 900), r.int(-900, 900))) } }
    const high = r.pick([5, 9, 30]), field = () => { for (;;) { const out = hull(range(0, r.int(3, 6)).map(() => [r.int(0, high), r.int(0, high)])); if (out.length > 2) return turned(r, out) } }
    return { first: field(), second: field() }
  },
  worst(n) { const k = Math.max(3, Math.min(1000, n)), field = roundField(k, 9000); return { first: field, second: moved(field, 500, 300) } },
  approaches: [{ code: { js: `
function chains(field) {                 // the sides that run to the right and those to the left
  const there = [], back = [];
  field.forEach((a, i) => {
    const b = field[(i + 1) % field.length];
    if (a[0] < b[0]) there.push([a, b]);
    if (b[0] < a[0]) back.push([b, a]);
  });
  return [there, back].map((chain) => chain.sort((s, t) => s[0][0] - t[0][0]));
}

function disputedGround(first, second) {
  const four = [...chains(first), ...chains(second)], at = [0, 0, 0, 0];
  const xs = [first, second].map((field) => field.map((p) => p[0]));
  const left = Math.max(...xs.map((all) => Math.min(...all)));
  const right = Math.min(...xs.map((all) => Math.max(...all)));
  const cuts = [...new Set(xs.flat())].filter((x) => left <= x && x <= right)      //@ cuts
    .sort((a, b) => a - b);                                  //@ cuts
  let total = 0;
  for (let c = 1; c < cuts.length; c++) {
    const x0 = cuts[c - 1], x1 = cuts[c], parts = [0, 1];
    const lines = four.map((chain, k) => {                   // the heights at x0 and at x1
      while (chain[at[k]][1][0] <= x0) at[k]++;
      const [[x, y], [u, v]] = chain[at[k]], slope = (v - y) / (u - x);
      return [y + slope * (x0 - x), y + slope * (x1 - x)];   //@ heights
    });
    for (const [a, b] of lines) {
      for (const [p, q] of lines) {
        if ((a - p) * (b - q) < 0) parts.push((a - p) / (a - p - (b - q)));        //@ cross
      }
    }
    parts.sort((a, b) => a - b);
    for (let i = 1; i < parts.length; i++) {
      const s = parts[i - 1], t = parts[i], mid = (s + t) / 2;
      const h = lines.map(([a, b]) => a + (b - a) * mid);
      const high = Math.min(Math.max(h[0], h[1]), Math.max(h[2], h[3]));
      const low = Math.max(Math.min(h[0], h[1]), Math.min(h[2], h[3]));
      if (high > low) total += (high - low) * (t - s) * (x1 - x0);                 //@ add
    }
  }
  return total;                                              //@ done
}
` } }],
}
