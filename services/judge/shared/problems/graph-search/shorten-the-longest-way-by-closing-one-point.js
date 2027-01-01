// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (k, one) => (k === 1 ? `1 ${one}` : `${k} ${one}s`)
const FIRST = [[5, 1], [3, 5], [1, 6], [0, 4], [3, 0], [2, 4], [0, 1], [1, 2], [6, 4]]
function inOrder(n, slopes) {
  const near = range(0, n).map(() => []), into = range(0, n).map(() => [])
  for (const [a, b] of slopes) { near[a].push(b); into[b].push(a) }
  const missing = into.map((xs) => xs.length), order = range(0, n).filter((x) => !missing[x])
  for (const x of order) for (const y of near[x]) if (--missing[y] === 0) order.push(y)
  return { near, into, order }
}
const mixed = (r, n, slopes) => { const name = r.shuffle(range(0, n)); return { n, slopes: r.shuffle(slopes).map(([a, b]) => [name[a], name[b]]) } }
const narrow = (n) => Math.max(1, Math.min(n - 2, Math.floor(n * 0.6)))
export default {
  level: 'very hard',
  sections: ['heaps', 'range-queries'],
  call: {
    name: 'closeOneHut',
    takes: {
      n: { type: 'int', label: 'Huts', min: 1, max: 50000, most: 8 },
      slopes: { type: 'int[][]', label: 'Slopes, from hut, to hut', min: 0, max: 49999, least: 0, upTo: 100000, most: 11 },
    },
    gives: 'int[]',
    valid({ n, slopes }) {
      if (slopes.some((q) => q.length !== 2)) return 'Each slope needs two huts, such as [0, 3].'
      const far = slopes.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no hut ${far}. With ${some(n, 'hut')} the last one is ${n - 1}.`
      if (new Set(slopes.map(([a, b]) => a * n + b)).size < slopes.length) return 'Each slope may be there only once.'
      if (inOrder(n, slopes).order.length < n) return 'These slopes lead round in a circle. That cannot be, as all of them go downhill.'
    },
  },
  examples: [
    { in: { n: 7, slopes: FIRST }, out: [1, 2], why: 'The longest runs have 4 slopes, such as 3, 5, 1, 6, 4, and all of them pass hut 1. Without it 3, 0, 4 is the longest, with 2 slopes.' },
    { in: { n: 6, slopes: [[4, 2], [2, 5], [1, 3], [3, 0]] }, out: [0, 2], why: 'Two runs with 2 slopes each have no hut in common. Whichever hut is closed, one of them stays. So all are equally good, and 0 is the smallest.' },
    { in: { n: 5, slopes: [[2, 4], [4, 1], [1, 3], [3, 0]] }, out: [1, 1], why: 'One run of 4 slopes. If the hut in its middle is closed, 2, 4 and 3, 0 are left, with 1 slope each.' },
  ],
  hidden: [
    { name: 'One hut', in: { n: 1, slopes: [] }, breaks: 'Asking for the longest run when nothing is left. After closing the only hut the length is 0.' },
    { name: 'No slope at all', in: { n: 4, slopes: [] }, breaks: 'Searching for a slope to begin with. Every hut is as good as the others, so it is 0.' },
    { name: 'A single slope', in: { n: 3, slopes: [[2, 1]] }, breaks: 'Choosing among equal huts by their place in the order. 1 and 2 are equally good, and 1 is smaller, although 2 comes first.', catches: ['Takes the first of equal huts in the order'] },
    { name: 'Two lines without a common hut', in: { n: 7, slopes: [[1, 2], [2, 3], [4, 5], [5, 6]] }, breaks: 'Looking only at the huts of a longest run. Nothing helps here, and hut 0, which has no slope, is the smallest.', catches: ['Tries only the huts of one longest run'] },
    { name: 'Three slopes side by side', in: { n: 6, slopes: [[2, 5], [4, 1], [3, 0]] }, breaks: 'Trying only the huts of the longest run that was found first. All three are equally long, and hut 0 lies on another one.', catches: ['Tries only the huts of one longest run', 'Takes the first of equal huts in the order'] },
    { name: 'The long part lies in front', in: { n: 6, slopes: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5]] }, breaks: 'Looking only at slopes that lead past the closed hut. If hut 4 is closed, the run from 0 to 3 lies wholly in front of it.', catches: ['Forgets runs that end in front'] },
    { name: 'The long part lies behind', in: { n: 6, slopes: [[5, 0], [0, 4], [4, 3], [3, 2], [1, 3]] }, breaks: 'Forgetting runs that begin only after the closed hut. Without 5 there are still 3 slopes from 0 to 2.', catches: ['Forgets runs that begin behind'] },
    { name: 'A slope past the middle', in: { n: 6, slopes: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 4], [4, 5]] }, breaks: 'Closing the hut in the middle of a longest run. A slope leads from 2 past hut 3 to 4.', catches: ['Closes the middle of a longest run'] },
    { name: 'Equal runs over two slopes', in: { n: 6, slopes: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [0, 5], [5, 3]] }, breaks: 'Noting each length only once. Three runs have the same length, and when one is taken out, the others have to stay.', catches: ['Keeps equal lengths only once'] },
    { name: 'The numbers are no order', in: { n: 5, slopes: [[4, 0], [0, 3], [3, 1], [1, 2]] }, breaks: 'Going through the huts by their numbers. The slopes lead from 4 over 0 and 3 to 1 and 2.' },
    { name: 'A short way round is left', in: { n: 7, slopes: [[6, 2], [2, 5], [5, 1], [1, 4], [6, 3], [3, 0], [0, 4]] }, breaks: 'Measuring only the pieces of the old longest run. Without 5 these have 1 slope each, but the way round over 3 and 0 still has 3.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Finding the longest run anew for each hut. That is 50,000 times 150,000 steps.', catches: ['every-hut'] },
    { name: 'Largest size, one narrow place', size: 50000, make: (r, n) => { const k = narrow(n), slopes = range(0, n - 1).map((i) => [n - 1 - i, n - 2 - i]); for (let i = 0; i + 2 < n; i++) if (i !== k - 1) slopes.push([n - 1 - i, n - 3 - i]); return { n, slopes: r.shuffle(slopes) } }, want: ({ n }) => { const k = narrow(n); return [n - 1 - k, Math.max(k - 1, n - 2 - k)] }, breaks: 'A function that calls itself for each hut of a run. The longest one goes through all 50,000 huts.', catches: ['every-hut', 'Closes the middle of a longest run'] },
    { name: 'Largest size, many equal lines', size: 50000, make: (r, n) => { const long = Math.max(2, Math.floor(n / 20)); return mixed(r, n, range(0, n - 1).filter((i) => (i + 1) % long).map((i) => [i, i + 1])) }, want: ({ n }) => [0, Math.max(2, Math.floor(n / 20)) - 1], breaks: 'Taking out all runs of a length at once. Twenty lines have the same length, and no single hut shortens them all.', catches: ['every-hut', 'Tries only the huts of one longest run'] },
    { name: 'Largest size, wide layers', size: 50000, make: (r, n) => { const wide = Math.max(2, Math.floor(n / 50)), slopes = [], seen = new Set(); for (let i = 0; i < 9 * n && slopes.length < 2 * n; i++) { const a = r.int(0, n - wide - 1), b = Math.min(n - 1, a - (a % wide) + wide * r.pick([1, 1, 1, 2, 5]) + r.int(0, wide - 1)); if (b > a && !seen.has(a * n + b)) { seen.add(a * n + b); slopes.push([a, b]) } } return mixed(r, n, slopes) }, breaks: 'Searching the whole bag for its longest run each time. It holds well over 50,000 runs here.', catches: ['every-hut'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 7), slopes = [], seen = new Set()
    const add = (a, b) => { if (a < b && b < n && !seen.has(a * n + b)) { seen.add(a * n + b); slopes.push([a, b]) } }
    if (size) for (let i = 0; i < 9 * n && slopes.length < 2 * n; i++) { const a = r.int(0, n - 2); add(a, a + r.int(1, 40)) }
    else { const p = r.pick([0.25, 0.4, 0.5]); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (slopes.length < 10 && r.chance(b === a + 1 ? 0.65 : p / (b - a))) add(a, b) }
    return mixed(r, n, slopes)
  },
  worst: (n) => ({ n, slopes: range(0, n - 1).flatMap((i) => [[i, i + 1], ...(i + 2 < n ? [[i, i + 2]] : [])]) }),
  approaches: [{ code: { js: `
function closeOneHut(n, slopes) {
  const near = Array.from({ length: n }, () => []), missing = new Int32Array(n);
  for (const [a, b] of slopes) {
    near[a].push(b);
    missing[b]++;
  }
  const order = [];
  for (let x = 0; x < n; x++) {
    if (missing[x] === 0) order.push(x);         //@ order
  }
  for (let i = 0; i < order.length; i++) {
    for (const y of near[order[i]]) {
      if (--missing[y] === 0) order.push(y);
    }
  }
  const ends = new Int32Array(n), begins = new Int32Array(n), place = new Int32Array(n);
  order.forEach((x, k) => {
    place[x] = k;
    for (const y of near[x]) ends[y] = Math.max(ends[y], ends[x] + 1);
  });
  for (let i = n - 1; i >= 0; i--) {
    const x = order[i];
    for (const y of near[x]) begins[x] = Math.max(begins[x], begins[y] + 1);
  }

  const spared = [];
  for (const [a, b] of slopes) {
    spared.push([ends[a] + 1 + begins[b], place[a] + 1, place[b] - 1]);    //@ over
  }
  for (let x = 0; x < n; x++) {
    spared.push([ends[x], place[x] + 1, n - 1], [begins[x], 0, place[x] - 1]);
  }
  spared.sort((p, q) => q[0] - p[0]);            //@ sort

  // for each place the next one without a number
  const after = Int32Array.from({ length: n + 1 }, (_, k) => k);
  const left = new Int32Array(n);
  function free(k) {
    while (after[k] !== k) {
      after[k] = after[after[k]];
      k = after[k];
    }
    return k;
  }
  for (const [length, low, high] of spared) {
    for (let k = free(low); k <= high; k = free(k + 1)) {
      left[k] = length;                          //@ paint
      after[k] = k + 1;                          //@ paint
    }
  }
  let at = 0;                                    //@ end
  for (let k = 1; k < n; k++) {
    if (left[k] < left[at] || (left[k] === left[at] && order[k] < order[at])) at = k;
  }
  return [order[at], left[at]];                  //@ end
}
` } }],
}
