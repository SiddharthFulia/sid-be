// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const upTo = (v, back, out = []) => { for (; v >= 0; v = back[v]) out.push(v); return out }
function wayOf(back, a, b) {
  const one = [a], two = [b]
  while (one.at(-1) !== two.at(-1)) { const x = one.at(-1), y = two.at(-1); if (x > y) one.push(back[x]); else two.push(back[y]) }
  return { way: [...one, ...two.slice(0, -1).reverse()], meet: one.at(-1) }
}
const inns = (r, n, on, most, trips, ends = () => r.int(0, n - 1)) => {
  const back = range(0, n).map((i) => (i ? on(i) : -1)), deep = [0]
  for (let i = 1; i < n; i++) deep[i] = deep[back[i]] + 1
  const jump = back.map((p) => Math.max(p, 0)), ups = [jump]
  while (1 << ups.length < n) { const last = ups.at(-1); ups.push(last.map((p) => last[p])) }
  const meet = (a, b) => {
    if (deep[a] < deep[b]) [a, b] = [b, a]
    for (let j = ups.length - 1; j >= 0; j--) if (deep[a] - deep[b] >= 1 << j) a = ups[j][a]
    if (a === b) return a
    for (let j = ups.length - 1; j >= 0; j--) if (ups[j][a] !== ups[j][b]) { a = ups[j][a]; b = ups[j][b] }
    return back[a]
  }
  return { back, price: range(0, n).map(() => r.int(1, most)), trips: range(0, trips).map(() => { const a = ends(), b = ends(); return [a, b, r.int(1, deep[a] + deep[b] - 2 * deep[meet(a, b)] + 1)] }) }
}
export default {
  level: 'very hard',
  sections: ['range-queries', 'search-trees'],
  call: {
    name: 'kthSoups',
    takes: {
      back: { type: 'int[]', label: 'Trail back to inn', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 },
      price: { type: 'int[]', label: 'Price of the soup', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 8 },
      trips: { type: 'int[][]', label: 'Trips: from, to, k', min: 0, max: 50000, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[]',
    valid({ back, price, trips }) {
      const n = back.length
      if (back[0] !== -1) return 'Inn 0 has no trail back, so its entry is -1.'
      const odd = back.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The trail from inn ${odd} has to lead back to an inn with a smaller number, 0 to ${odd - 1}.`
      if (price.length !== n) return `There are ${n} inns, so ${n} prices are needed.`
      if (trips.some((t) => t.length !== 3)) return 'Each trip needs three numbers: from, to and k.'
      if (trips.some(([a, b]) => a >= n || b >= n)) return `Trips: the last inn is number ${n - 1}.`
      if (trips.some((t) => t[2] < 1)) return 'Trips: k is at least 1.'
      if (n > 300) return undefined
      const short = trips.find(([a, b, k]) => wayOf(back, a, b).way.length < k)
      return short ? `On the way from ${short[0]} to ${short[1]} there are fewer than ${short[2]} inns.` : undefined
    },
  },
  examples: [
    { in: { back: [-1, 0, 0, 1, 1, 2, 4, 4], price: [5, 8, 3, 9, 3, 5, 8, 3], trips: [[6, 5, 4], [3, 7, 4], [2, 2, 1]] }, out: [5, 9, 3], why: 'From 6 to 5 you pass 6, 4, 1, 0, 2 and 5 with the prices 8, 3, 8, 5, 3 and 5. In order that is 3, 3, 5, 5, 8, 8, and the fourth is 5. From 3 to 7 the prices are 9, 8, 3 and 3, so the fourth is 9. The last trip is a single inn.' },
    { in: { back: [-1, 0, 1, 2], price: [40, 7, 100, 12], trips: [[3, 0, 3], [1, 3, 3]] }, out: [40, 100], why: 'The whole way costs 7, 12, 40 and 100, so the third is 40. Without inn 0 only 7, 12 and 100 are left, and the third is 100.' },
  ],
  hidden: [
    { name: 'A single inn', in: { back: [-1], price: [1000000000], trips: [[0, 0, 1]] }, breaks: 'Leaving out the inn where both ends meet. There is no other one.', catches: ['Leaves out the inn where the ways meet'] },
    { name: 'The turn is in the middle', in: { back: [-1, 0, 0], price: [2, 7, 4], trips: [[1, 2, 2], [2, 1, 3]] }, breaks: 'Counting the inn where the two halves meet once for each half. Then 2 is there twice, and the second is 2.', catches: ['Counts the inn where the ways meet twice', 'Takes the k-th most expensive one'] },
    { name: 'The same price everywhere', in: { back: [-1, 0, 0, 1], price: [6, 6, 6, 6], trips: [[3, 2, 4], [3, 2, 1], [0, 3, 3]] }, breaks: 'Sorting only the different prices. Here there is just one of them, but four soups.', catches: ['Counts equal prices only once'] },
    { name: 'Far away from inn 0', in: { back: [-1, 0, 1, 1], price: [1, 20, 30, 10], trips: [[2, 3, 1]] }, breaks: 'Counting everything between the two inns and inn 0. The cheapest soup is there, but nobody passes it.', catches: ['Counts all the way to inn 0'] },
    { name: 'Nine and a hundred', in: { back: [-1, 0, 1], price: [100, 9, 25], trips: [[0, 2, 1], [2, 0, 3]] }, breaks: 'Sorting the prices as texts. Then 100 comes first and 9 last.', catches: ['Sorts the prices as texts'] },
    { name: 'Straight down', in: { back: [-1, 0, 1, 2, 3], price: [5, 1, 4, 2, 3], trips: [[1, 4, 1], [1, 4, 4], [4, 1, 2]] }, breaks: 'A trip whose upper end is the turning point itself. It belongs to the way, and exactly once.', catches: ['Counts the inn where the ways meet twice', 'Leaves out the inn where the ways meet'] },
    { name: 'A thousand by chance', size: 1000, make: (r, n) => inns(r, n, (i) => r.int(Math.max(0, i - 4), i - 1), 1e9, n), breaks: 'Every slip at the turning point, on a thousand ways of all lengths.', catches: ['Counts the inn where the ways meet twice', 'Leaves out the inn where the ways meet', 'Counts all the way to inn 0'] },
    { name: 'Largest size, one long trail', size: 50000, make: (r, n) => inns(r, n, (i) => i - 1, 1e9, n, () => (r.chance(0.5) ? r.int(0, n >> 4) : r.int(n - (n >> 4) - 1, n - 1))), breaks: 'Collecting the prices of each trip and sorting them. Half of the trips pass more than 40,000 inns.', catches: ['collect-and-sort'] },
    { name: 'Largest size, two long arms', size: 50000, make: (r, n) => inns(r, n, (i) => Math.max(0, i - 2), 1e9, n, () => r.int(n - (n >> 3) - 1, n - 1)), breaks: 'Sorting each way. Half of them go up one arm to inn 0 and down the other one, past more than 40,000 inns.', catches: ['collect-and-sort'] },
    { name: 'Largest size, few prices', size: 50000, make: (r, n) => inns(r, n, (i) => i - 1, 3, n, () => (r.chance(0.5) ? r.int(0, n >> 4) : r.int(n - (n >> 4) - 1, n - 1))), breaks: 'Sorting each way anew. That the prices are only 1, 2 and 3 does not make the 40,000 inns on it fewer.', catches: ['collect-and-sort'] },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => inns(r, n, (i) => r.int(0, i - 1), 1e9, n), breaks: 'A way to the meeting point that only works when one end lies above the other.' },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5)
    return inns(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), r.pick([4, 9, 120]), r.int(1, 4))
  },
  worst: (n) => ({ back: range(-1, n - 1), price: range(0, n).map((i) => ((i * 7919) % 100003) + 1), trips: range(0, n).map((i) => [0, n - 1, (i % n) + 1]) }),
  approaches: [{ code: { js: `
function kthSoups(back, price, trips) {
  const n = back.length;
  const sorted = Int32Array.from(new Set(price)).sort();
  const place = new Map();
  sorted.forEach((x, i) => place.set(x, i));
  const left = [0], right = [0], count = [0];     //@ begin
  const root = [];
  for (let v = 0; v < n; v++) {
    let old = v ? root[back[v]] : 0, lo = 0, hi = sorted.length;
    const at = place.get(price[v]);
    root.push(count.length);
    while (true) {
      count.push(count[old] + 1);                 //@ fresh
      if (hi - lo === 1) {
        left.push(0);
        right.push(0);
        break;
      }
      const mid = (lo + hi) >> 1;
      if (at < mid) {
        left.push(count.length);
        right.push(right[old]);
        old = left[old];
        hi = mid;
      } else {
        left.push(left[old]);
        right.push(count.length);
        old = right[old];
        lo = mid;
      }
    }
  }
  const size = back.map(() => 1), heavy = back.map(() => 0), head = back.map(() => 0);
  for (let v = n - 1; v > 0; v--) size[back[v]] += size[v];
  for (let v = 1; v < n; v++) {
    const best = heavy[back[v]];
    if (best === 0 || size[v] > size[best]) heavy[back[v]] = v;
  }
  for (let v = 1; v < n; v++) head[v] = heavy[back[v]] === v ? head[back[v]] : v;
  const answers = [];
  for (let [a, b, k] of trips) {
    let x = a, y = b;
    while (head[x] !== head[y]) {
      if (head[x] > head[y]) x = back[head[x]];
      else y = back[head[y]];
    }
    const meet = Math.min(x, y);                  //@ meet
    let p = root[a], q = root[b], r = root[meet], s = meet ? root[back[meet]] : 0;
    let lo = 0, hi = sorted.length;
    while (hi - lo > 1) {
      const less = count[left[p]] + count[left[q]] - count[left[r]] - count[left[s]]; //@ less
      const mid = (lo + hi) >> 1;
      if (k <= less) {
        p = left[p], q = left[q], r = left[r], s = left[s]; //@ left
        hi = mid;
      } else {
        k -= less;                                //@ right
        p = right[p], q = right[q], r = right[r], s = right[s];
        lo = mid;
      }
    }
    answers.push(sorted[lo]);                     //@ answer
  }
  return answers;                                 //@ end
}
` } }],
}
