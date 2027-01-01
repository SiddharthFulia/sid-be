// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[2, 1, -1], [1, 2, 6], [4, 5, -2], [0, 1, 1], [3, 4, 1], [5, 1, 6], [2, 4, 3], [1, 3, 4]]
const onward = (r, n, m, cost) => range(0, m).map(() => r.int(0, n - 2)).sort((a, b) => b - a).map((a) => [a, Math.min(n - 1, a + r.int(1, 3)), cost()])
function ring(r, from, to, total) {
  const size = to - from, costs = range(0, size).map(() => 0)
  for (let i = 1; i < size; i++) { const x = r.int(-400, 400); costs[i] += x; costs[i - 1] -= x }
  costs[0] += total
  return range(0, size).map((i) => [from + i, from + ((i + 1) % size), costs[i]])
}
export default {
  level: 'very hard',
  sections: ['binary-search', 'dp-advanced'],
  call: {
    name: 'cheapestRing',
    takes: {
      n: { type: 'int', label: 'Corners', min: 1, max: 1000, most: 7 },
      streets: { type: 'int[][]', label: 'Streets (from, to, cost)', min: -1000000, max: 1000000, least: 0, upTo: 5000, most: 9 },
    },
    gives: 'int[]',
    valid({ n, streets }) {
      for (const street of streets) {
        if (street.length !== 3) return 'Each street needs two corners and its cost, such as [0, 2, -5].'
        const far = street.slice(0, 2).find((v) => v < 0 || v >= n)
        if (far !== undefined) return `There is no corner ${far}. With ${n} corners the last one is ${n - 1}.`
        if (street[0] === street[1]) return 'A street leads to another corner, not back to its own.'
      }
    },
  },
  examples: [
    { in: { n: 6, streets: FIRST }, out: [9, 4], why: 'The ring 1, 3, 4, 5 costs 4 + 1 - 2 + 6 = 9 in 4 minutes. The ring 1, 2 costs only 5 in all, but in 2 minutes, and 5/2 is more than 9/4.' },
    { in: { n: 3, streets: [[0, 1, 4], [1, 0, -9], [1, 2, 1], [2, 0, -3]] }, out: [-5, 2], why: 'Going to and fro between 0 and 1 brings 5 cents every 2 minutes. The ring over all three corners costs 2 in 3 minutes.' },
    { in: { n: 4, streets: [[0, 2, 1], [0, 3, 2], [2, 1, 5], [3, 1, -8]] }, out: [], why: 'All streets lead towards corner 1, and none leads away from it.' },
  ],
  hidden: [
    { name: 'A single corner', in: { n: 1, streets: [] }, breaks: 'Giving back a number although there is no street and no ring.', catches: ['Says 0 if there is no ring'] },
    { name: 'The ring is far from corner 0', in: { n: 5, streets: [[0, 1, 1], [1, 0, 8], [3, 4, 2], [4, 3, 3]] }, breaks: 'Starting at corner 0 only. The better ring lies in another part of the town, and no street leads there.', catches: ['Starts at corner 0 only'] },
    { name: 'Costs and pay are equal', in: { n: 3, streets: [[0, 2, -6], [2, 1, 2], [1, 0, 4]] }, breaks: 'Mixing up an average of 0 with no ring, or giving back 0/3. The right answer is [0, 1].', catches: ['Leaves the fraction as it is'] },
    { name: 'Each round brings money', in: { n: 3, streets: [[2, 0, -5], [0, 1, 2], [1, 2, -4]] }, breaks: 'Rounding. The ring brings 7 cents in 3 minutes, and -7/3 is no whole number.', catches: ['Rounds the average down'] },
    { name: 'Streets side by side', in: { n: 4, streets: [[0, 1, 7], [0, 1, 2], [1, 0, 4], [0, 1, 5], [1, 2, 3], [2, 1, 4]] }, breaks: 'Keeping only the last of several streets between two corners. The cheapest of the three counts.' },
    { name: 'A very cheap street in front', in: { n: 4, streets: [[0, 1, -60], [1, 2, 3], [2, 3, 5], [3, 1, 2], [2, 1, 4]] }, breaks: 'Counting what lies before the ring. The bus drives the first street once, and the ring all day.', catches: ['Takes the smallest difference'] },
    { name: 'Six streets or two', in: { n: 6, streets: [[0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1], [3, 2, 2]] }, breaks: 'Choosing the ring with the smallest total. Two streets for 4 cents are worse than six streets for 9.', catches: ['Takes the smallest total'] },
    { name: 'Largest size, by chance', size: 5000, make: 'random', breaks: 'Starting from each corner alone. And the first ring one comes across is hardly ever the best of so many.', catches: ['each-alone', 'Takes the first ring it finds'] },
    { name: 'Largest size, one ring through all', size: 5000, make: (r, m) => { const n = Math.min(1000, Math.max(3, Math.floor(m / 5))); return { n, streets: [...range(0, n).map((i) => [n - 1 - i, (n - i) % n, r.int(-1000000, -900000)]), ...range(0, m - n).map((i) => { const a = r.int(0, n - 1); return [a, (a + 1 + (i % Math.min(5, n - 1))) % n, r.int(-100000, 1000000)] })] } }, breaks: 'Looking for short rings only. The best ring leads through every corner of the town.', catches: ['each-alone', 'Takes the smallest difference'] },
    { name: 'Largest size, no ring', size: 5000, make: (r, m) => { const n = Math.min(1000, Math.max(3, Math.floor(m / 5))); return { n, streets: onward(r, n, m, () => r.int(-1000000, 1000000)) } }, want: () => [], breaks: 'Believing that so many streets must close a ring somewhere. Here all of them lead to a higher corner.', catches: ['each-alone', 'Says 0 if there is no ring'] },
    { name: 'Largest size, two rings nearly alike', size: 5000, make: (r, m) => { const k = Math.min(499, Math.max(2, Math.floor(m / 10) - 1)), n = 2 * k + 1, streets = [...ring(r, 0, k, 1), ...ring(r, k, n, 1)]; while (streets.length < m) streets.push([r.int(0, k - 1), r.int(k, n - 1), r.int(-1000, 1000)]); return { n, streets } }, want: ({ n }) => [1, (n + 1) / 2], breaks: 'Rounding while comparing. One ring costs 1/499 cents per minute, the other 1/500.', catches: ['each-alone', 'Compares with three decimal places'] },
    { name: 'Largest costs', size: 5000, make: (r, m) => { const n = Math.min(1000, Math.max(3, Math.floor(m / 5))); return { n, streets: [...range(0, m - 1).map((i) => [n - 2 - Math.floor((i * (n - 1)) / (m - 1)), n - 1 - Math.floor((i * (n - 1)) / (m - 1)), 1000000]), [n - 1, 0, -1000000]] } }, breaks: 'Sums and products that do not fit into 32 bits. The only kind of ring costs 998,000,000 in 1,000 minutes.', catches: ['each-alone'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(1000, Math.max(3, Math.floor(n / 5))); return { n: size, streets: r.list(n, () => { const a = r.int(0, size - 1); return [a, (a + r.int(1, size - 1)) % size, r.int(-100000, 1000000)] }) } }
    const few = r.int(3, 6), all = r.shuffle(range(0, few).flatMap((a) => range(0, few).filter((b) => b !== a).map((b) => [a, b])))
    return { n: few, streets: all.slice(0, Math.min(all.length, r.int(few, 9))).map(([a, b]) => [a, b, r.int(-5, 9)]) }
  },
  worst: (n) => ({ n, streets: [...range(0, n).map((i) => [n - 1 - i, (n - i) % n, 3]), ...range(0, n - 1).map((i) => [n - 2 - i, n - 1 - i, 5])] }),
  approaches: [{ code: { js: `
function gcd(a, b) {
  return b ? gcd(b, a % b) : Math.abs(a);
}

function cheapestRing(n, streets) {
  const table = [Array(n).fill(0)];                  //@ begin
  for (let k = 1; k <= n; k++) {
    const above = table[k - 1], row = Array(n).fill(Infinity);           //@ row
    for (const [a, b, cost] of streets) {            //@ row
      if (above[a] + cost < row[b]) row[b] = above[a] + cost;
    }
    table.push(row);                                 //@ row
  }

  const last = table[n];
  let best = null;
  for (let v = 0; v < n; v++) {
    if (last[v] === Infinity) continue;              //@ never
    let top = last[v], bottom = n;                   //@ corner
    for (let k = 1; k < n; k++) {                    //@ corner
      const more = last[v] - table[k][v];            //@ corner
      if (more * bottom <= top * (n - k)) continue;  //@ corner
      top = more;                                    //@ larger
      bottom = n - k;                                //@ larger
    }
    if (!best || top * best[1] < best[0] * bottom) {
      best = [top, bottom];                          //@ best
    }
  }

  if (!best) return [];                              //@ none
  const shared = gcd(best[0], best[1]);              //@ end
  return [best[0] / shared, best[1] / shared];       //@ end
}
` } }],
}
