// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
function byChance(r, n, fast, heavy) {
  return { places: range(0, n).map((i) => 2 * i + r.int(0, 1)), speeds: r.ints(n, -fast, fast), weights: r.ints(n, 1, heavy) }
}
function clouds(r, q) {
  const places = [], speeds = [], weights = []
  for (const [middle, way] of [[q, 5], [q + 50000, -5]]) {
    const inner = range(0, q).map(() => [r.int(501, 900), r.int(1, 10)])
    for (let j = q; j >= 1; j--) { places.push(middle - j); speeds.push(way + inner[j - 1][0]); weights.push(inner[j - 1][1]) }
    for (let j = 1; j <= q; j++) { places.push(middle + j); speeds.push(way - inner[j - 1][0]); weights.push(inner[j - 1][1]) }
  }
  return { places, speeds, weights, moments: [25, 4999, 5000] }
}
export default {
  level: 'very hard',
  sections: ['heaps'],
  call: {
    name: 'dropsLeft',
    takes: {
      places: { type: 'int[]', label: 'Places from left to right', min: 0, max: 100000, least: 1, upTo: 50000, most: 7 },
      speeds: { type: 'int[]', label: 'Speeds', min: -1000, max: 1000, least: 1, upTo: 50000, most: 7 },
      weights: { type: 'int[]', label: 'Weights', min: 1, max: 10, least: 1, upTo: 50000, most: 7 },
      moments: { type: 'int[]', label: 'Seconds to look at', min: 0, max: 50000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
    valid({ places, speeds, weights, moments }) {
      if (speeds.length !== places.length || weights.length !== places.length) return 'Every drop needs a place, a speed and a weight.'
      if (places.some((x, i) => i > 0 && x <= places[i - 1])) return 'The places have to rise from left to right, and no two may be the same.'
      if (moments.some((t, i) => i > 0 && t <= moments[i - 1])) return 'The seconds have to rise.'
    },
  },
  examples: [
    { in: { places: [1, 3, 6, 8, 10], speeds: [3, -1, -1, -2, 1], weights: [1, 3, 4, 4, 3], moments: [0, 1, 2, 3, 6] }, out: [5, 4, 3, 2, 2], why: 'The first two drops meet after half a second, the third and the fourth after 2 seconds. After 3 seconds these two new drops meet as well. What they become slides to the left, away from the last drop.' },
    { in: { places: [2, 6, 10], speeds: [2, 0, -2], weights: [1, 5, 2], moments: [1, 2] }, out: [3, 1], why: 'After 2 seconds all three are at place 6, and they become one at the same time.' },
    { in: { places: [0, 3], speeds: [4, 4], weights: [1, 2], moments: [50] }, out: [2], why: 'Both are equally fast, so the distance stays 3 forever.' },
  ],
  hidden: [
    { name: 'A single drop', in: { places: [7], speeds: [-3], weights: [10], moments: [0, 50000] }, breaks: 'Looking for a neighbour that does not exist.' },
    { name: 'A plan that is out of date', in: { places: [0, 6, 10, 15], speeds: [3, 1, -1, 1], weights: [3, 3, 2, 2], moments: [1, 2, 3, 10, 40, 41] }, breaks: 'Believing a plan from before a union. By second 3 the three on the left are one drop. An old plan would join it with the fourth, 38 seconds too early.', catches: ['Believes old plans'] },
    { name: 'Hit from behind and in front', in: { places: [0, 5, 7, 20], speeds: [3, 1, -1, 0], weights: [2, 2, 2, 1], moments: [1, 2, 3, 20, 40] }, breaks: 'Planning anew only for the next drop. The one before the union meets it earlier than it was planned.', catches: ['Forgets the drop before the union'] },
    { name: 'The heavy one decides', in: { places: [0, 10, 30], speeds: [5, -5, 0], weights: [9, 1, 1], moments: [1, 6, 7, 8, 20] }, breaks: 'Taking the average of the two speeds. The joined drop has speed 4 and not 0, and so it reaches the third one.', catches: ['Takes the plain average of the speeds'] },
    { name: 'Exactly on the second', in: { places: [0, 6, 21], speeds: [3, 0, 0], weights: [1, 2, 1], moments: [1, 2, 16, 17, 18] }, breaks: 'Counting a union only from the next second on. They meet at second 2 and at second 17.', catches: ['Counts a union one second late'] },
    { name: 'One after the other, all alike', in: { places: [3, 4, 5, 6, 7, 8, 9], speeds: [-2, -2, -2, -2, -2, -2, -2], weights: [1, 2, 3, 4, 3, 2, 1], moments: [0, 10, 1000] }, breaks: 'Dividing by a difference of speeds that is 0.' },
    { name: 'Two thousand drops, 200 seconds', size: 2000, make: (r, n) => ({ ...byChance(r, n, 3, 10), moments: range(1, Math.max(1, Math.floor(n / 10)) + 1) }), breaks: 'Small slips that only show when drops have been joined many times.', catches: ['Believes old plans', 'Forgets the drop before the union', 'Takes the plain average of the speeds', 'Counts a union one second late', 'Counts only the first plan'] },
    { name: 'Largest size, nobody meets', size: 50000, make: 'worst', want: ({ places, moments }) => moments.map(() => places.length), breaks: 'Going through all drops for each second: 2.5 billion steps, and every time all of them are still there.', catches: ['each-second-by-itself'] },
    { name: 'Largest size, slow drops by chance', size: 50000, make: (r, n) => ({ ...byChance(r, n, 2, 10), moments: range(1, n + 1) }), breaks: 'Going on with drops that are long gone. They keep meeting during all 50,000 seconds, until only a few large ones are left.', catches: ['each-second-by-itself', 'Believes old plans', 'Takes the plain average of the speeds', 'Forgets the drop before the union'] },
    { name: 'Largest size, fast drops by chance', size: 50000, make: (r, n) => ({ ...byChance(r, n, 1000, 10), moments: range(0, n) }), breaks: 'A heap full of old plans. Almost all unions happen in the first few seconds.', catches: ['each-second-by-itself', 'Counts only the first plan'] },
    { name: 'Largest size, threes that meet at once', size: 50000, make: (r, n) => {
      const weights = range(0, n).map(() => r.int(1, 10)), base = range(0, Math.ceil(n / 3)).map(() => r.int(-2, 2))
      return { places: range(0, n).map((i) => 2 * i), speeds: range(0, n).map((i) => base[Math.floor(i / 3)] + 1 - (i % 3)), weights, moments: range(1, n + 1) }
    }, breaks: 'Losing one of three. Thousands of times three drops come to the same place in the same second.', catches: ['each-second-by-itself', 'Counts a union one second late', 'Forgets the drop before the union'] },
    { name: 'Largest size, two clouds', size: 50000, make: (r, n) => clouds(r, Math.max(1, n >> 2)), breaks: 'Decimals. Each cloud becomes one drop after 25 seconds, and the two meet exactly at second 5,000, not one later.', catches: ['Calculates with decimals'] },
  ],
  random(r, n = r.int(2, 6)) {
    let at = r.int(0, 3)
    const places = range(0, n).map(() => { const here = at; at += r.int(1, 5); return here })
    let second = r.int(0, 1)
    return { places, speeds: r.ints(n, -3, 3), weights: r.ints(n, 1, 4), moments: range(0, r.int(2, 6)).map(() => { const now = second; second += r.int(1, 3); return now }) }
  },
  worst: (n) => ({
    places: range(0, n).map((i) => 2 * i + (i === n - 1 ? 2 : 0)),
    speeds: range(0, n).map((i) => Math.round((2000 * i) / Math.max(1, n - 1)) - 1000),
    weights: range(0, n).map((i) => 1 + (i % 10)),
    moments: range(1, n + 1),
  }),
  approaches: [{ code: { js: `
function meet(a, b) {
  const closer = a[1] * b[0] - b[1] * a[0];
  if (closer <= 0) return Infinity;
  return Math.ceil((b[2] * a[0] - a[2] * b[0]) / closer);   // the first whole second
}

function firstFrom(moments, time) {
  let low = 0, high = moments.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (moments[middle] < time) low = middle + 1;
    else high = middle;
  }
  return low;
}

function dropsLeft(places, speeds, weights, moments) {
  const n = places.length;
  const drops = weights.map((w, i) => [w, w * speeds[i], w * places[i]]);   //@ begin
  const before = weights.map((_, i) => i - 1);          //@ begin
  const after = weights.map((_, i) => i + 1);           //@ begin
  const drawer = new Array(n).fill(-1);                 //@ begin
  const drawers = Array.from({ length: moments.length + 1 }, () => []);   //@ begin

  function plan(a, now) {
    const b = after[a];
    const time = b < n ? meet(drops[a], drops[b]) : Infinity;
    drawer[a] = Math.max(now, firstFrom(moments, time));   //@ plan
    drawers[drawer[a]].push(a);                         //@ plan
  }

  for (let a = 0; a < n; a++) plan(a, 0);               //@ first
  let left = n;                                         //@ first
  const answers = [];                                   //@ first
  for (let now = 0; now < moments.length; now++) {
    while (drawers[now].length) {
      const a = drawers[now].pop();                     //@ pop
      if (drawer[a] !== now) continue;                  //@ old
      const b = after[a];                               //@ join
      drops[a] = drops[a].map((sum, k) => sum + drops[b][k]);   //@ join
      after[a] = after[b];                              //@ join
      if (after[b] < n) before[after[b]] = a;
      drawer[b] = -1;                                   //@ join
      left--;                                           //@ join
      plan(a, now);                                     //@ again
      if (before[a] >= 0) plan(before[a], now);
    }
    answers.push(left);                                 //@ answer
  }
  return answers;                                       //@ done
}
` } }],
}
