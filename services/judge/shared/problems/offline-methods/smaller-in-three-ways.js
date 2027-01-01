// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (i) => 'VWXYZ'[i]
export default {
  level: 'very hard',
  sections: ['sorting'],
  call: {
    name: 'clearWins',
    takes: {
      swim: { type: 'int[]', label: 'Places in swimming', min: 1, max: 50000, least: 1, upTo: 50000, most: 5 },
      bike: { type: 'int[]', label: 'Places in cycling', min: 1, max: 50000, least: 1, upTo: 50000, most: 5 },
      run: { type: 'int[]', label: 'Places in running', min: 1, max: 50000, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'long',
    valid({ swim, bike, run }) {
      const n = swim.length
      if (bike.length !== n || run.length !== n) return 'All three rankings need the same number of athletes.'
      for (const [part, list] of [['swimming', swim], ['cycling', bike], ['running', run]]) {
        const seen = new Set(list)
        for (let place = 1; place <= n; place++) if (!seen.has(place)) return `Nobody has place ${place} in ${part}. Each place from 1 to ${n} is needed once.`
      }
    },
  },
  examples: [
    { in: { swim: [1, 2, 3, 4, 5], bike: [2, 4, 1, 3, 5], run: [2, 3, 5, 1, 4] }, out: 4, why: 'Call the athletes V, W, X, Y and Z. V is ahead of W and of Z everywhere, W is ahead of Z everywhere, and so is Y. In the other six pairs each of the two is ahead somewhere.' },
    { in: { swim: [3, 1, 2], bike: [3, 1, 2], run: [2, 1, 3] }, out: 2, why: 'The second athlete won every part, so both others were beaten clearly. Between these two it is no clear win: one swam and cycled better, the other one ran better.' },
    { in: { swim: [1, 2, 3], bike: [2, 3, 1], run: [3, 1, 2] }, out: 0, why: 'Everybody is ahead of everybody else somewhere.' },
  ],
  cases: [
    { name: 'One athlete', in: { swim: [1], bike: [1], run: [1] } },
    { name: 'Two athletes, a clear win', in: { swim: [2, 1], bike: [2, 1], run: [2, 1] } },
    { name: 'Two athletes, one part against two', in: { swim: [1, 2], bike: [1, 2], run: [2, 1] } },
    { name: 'The same ranking three times', in: { swim: [1, 2, 3, 4], bike: [1, 2, 3, 4], run: [1, 2, 3, 4] } },
    { name: 'The best swimmer runs last', in: { swim: [1, 2, 3, 4, 5], bike: [3, 1, 5, 2, 4], run: [5, 4, 3, 2, 1] } },
    { name: 'Athletes in no order', in: { swim: [4, 2, 5, 1, 3], bike: [5, 1, 4, 2, 3], run: [4, 3, 5, 2, 1] } },
    { name: 'The first athlete is last everywhere', in: { swim: [4, 1, 3, 2], bike: [4, 2, 1, 3], run: [4, 3, 2, 1] } },
    { name: 'Eight athletes', in: { swim: [3, 7, 1, 8, 5, 2, 6, 4], bike: [2, 8, 3, 6, 4, 1, 7, 5], run: [1, 6, 4, 8, 7, 2, 5, 3] } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 5), places = range(1, n + 1)
    // A ranking that is close to the order of the swimmers, so that there are clear wins
    const near = (list) => { const key = list.map((x) => x + r.int(0, Math.ceil(n * 0.6))), order = range(0, n).sort((a, b) => key[a] - key[b] || a - b), out = Array(n); order.forEach((i, p) => { out[i] = p + 1 }); return out }
    const swim = r.shuffle(places)
    return { swim, bike: near(swim), run: r.chance(0.6) ? near(swim) : r.shuffle(places) }
  },
  worst: (n) => { const swim = range(0, n).map((i) => i + 1); return { swim, bike: swim, run: swim.map((p) => (p % 2 ? Math.min(n, p + 1) : p - 1)) } },
  approaches: [{ code: { js: `
function rising(places) {
  if (places.length < 2) return 0;               //@ single
  const half = places.length >> 1;
  const left = places.slice(0, half), right = places.slice(half);
  let pairs = rising(left) + rising(right);      //@ inside
  let i = 0, k = 0;
  for (const place of right) {
    while (i < half && left[i] < place) places[k++] = left[i++];   //@ smaller
    pairs += i;                                  //@ add
    places[k++] = place;
  }
  while (i < half) places[k++] = left[i++];
  return pairs;
}

function agree(one, other) {
  const line = new Array(one.length).fill(0);
  one.forEach((place, i) => { line[place - 1] = other[i]; });   //@ line
  return rising(line);
}

function clearWins(swim, bike, run) {
  const n = swim.length;
  const ticks = agree(swim, bike) + agree(bike, run) + agree(swim, run);
  return (ticks - (n * (n - 1)) / 2) / 2;        //@ end
}
` } }],
}
