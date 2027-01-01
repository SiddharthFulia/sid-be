// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'medium',
  call: {
    name: 'placesShown',
    takes: { points: { type: 'int[]', label: 'Points of each game', min: 1, max: 1000000, least: 1, upTo: 50000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { points: [5, 8, 5, 3, 9, 7] }, out: [1, 1, 2, 4, 1, 3], why: 'The second 5 comes after an 8, so it is on place 2. The 3 has three better games before it: 5, 8 and 5. Before the 7 only 8 and 9 were better.' },
    { in: { points: [4, 4, 6, 4] }, out: [1, 1, 1, 2], why: 'The first two share place 1. After the 6 another 4 is only on place 2.' },
    { in: { points: [100, 300, 200, 300, 50] }, out: [1, 1, 2, 1, 5], why: 'The second 300 is as good as the first one, so both are on place 1. All four are better than 50.' },
  ],
  cases: [
    { name: 'A single game', in: { points: [7] } },
    { name: 'All games equal', in: { points: [6, 6, 6, 6, 6] } },
    { name: 'Better every time', in: { points: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'Worse every time', in: { points: [8, 7, 6, 5, 4, 3, 2] } },
    { name: 'Equal ones in front and behind', in: { points: [5, 9, 9, 5, 9, 5, 1] } },
    { name: 'Fewest and most points possible', in: { points: [1, 1000000, 1, 999999, 1000000] } },
    { name: 'Powers of two and their neighbours', in: { points: [8, 7, 9, 16, 15, 17, 4, 3, 8, 16] } },
    { name: 'Up and down', in: { points: range(0, 40).map((i) => (i * 17) % 23 + 1) } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const n = size ?? r.int(1, 8), top = size === undefined ? r.pick([3, 10, 16]) : 1000000
    return { points: r.list(n, () => r.int(1, top)) }
  },
  worst: (n) => ({ points: range(0, n).map((i) => 1000000 - n + 1 + i) }),
  approaches: [{ code: { js: `
function placesShown(points) {
  let top = 0;
  for (const p of points) top = Math.max(top, p);
  const cell = new Int32Array(top + 1);       //@ begin

  return points.map((p, i) => {
    let upTo = 0;
    for (let c = p; c > 0; c -= c & -c) upTo += cell[c];   //@ count
    for (let c = p; c <= top; c += c & -c) cell[c]++;      //@ enter
    return i - upTo + 1;                      //@ place
  });
}
` } }],
}
