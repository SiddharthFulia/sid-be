// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
const FIRST = [[1, 2, 7], [0, 3, 2], [4, 5, 9], [0, 1, 4], [3, 4, 6], [2, 5, 5], [1, 4, 3]]
export default {
  level: 'medium',
  call: {
    name: 'canGetThere',
    takes: {
      n: { type: 'int', label: 'Chambers', min: 1, max: 8000, most: 7 },
      passages: { type: 'int[][]', label: 'Passages: [a, b, minutes]', min: 0, max: 1000000, least: 0, upTo: 16000, most: 9 },
      visitors: { type: 'int[][]', label: 'Visitors: [start, goal, torch]', min: 0, max: 1000000, least: 1, upTo: 8000, most: 5 },
    },
    gives: 'bool[]',
    valid({ n, passages, visitors }) {
      for (const [list, one] of [[passages, 'Passages'], [visitors, 'Visitors']]) for (const x of list) {
        if (x.length !== 3) return `${one}: each one needs three numbers, such as [0, 2, 5].`
        if (x[0] >= n || x[1] >= n) return `${one}: there is no chamber ${Math.max(x[0], x[1])}. The last one is ${n - 1}.`
        if (x[2] < 1) return `${one}: the time has to be at least 1 minute.`
      }
      if (passages.some(([a, b]) => a === b)) return 'Passages: each one has to join two different chambers.'
    },
  },
  examples: [
    { in: { n: 6, passages: FIRST, visitors: [[0, 5, 8], [3, 4, 4], [3, 4, 5], [2, 0, 7]] }, out: [true, false, true, false], why: 'The third visitor cannot take the passage of 6 minutes from 3 to 4, but the detour over 0 and 1 has only 2, 4 and 3. For the second one the 4 minutes between 0 and 1 are too long.' },
    { in: { n: 3, passages: [[0, 1, 10], [0, 1, 3]], visitors: [[1, 0, 4], [1, 2, 50], [2, 2, 1]] }, out: [true, false, true], why: 'Of two passages between the same chambers one is short enough. To chamber 2 there is none at all, but the last visitor is there already.' },
  ],
  cases: [
    { name: 'One chamber', in: { n: 1, passages: [], visitors: [[0, 0, 1]] } },
    { name: 'No passages', in: { n: 3, passages: [], visitors: [[0, 2, 1000000], [1, 1, 5]] } },
    { name: 'One passage, three torches', in: { n: 2, passages: [[0, 1, 5]], visitors: [[0, 1, 5], [1, 0, 6], [0, 1, 4]] } },
    { name: 'A chain that opens link by link', in: { n: 5, passages: [[3, 4, 8], [0, 1, 2], [2, 3, 6], [1, 2, 4]], visitors: [[0, 4, 9], [0, 4, 8], [0, 3, 7], [0, 2, 5], [0, 2, 4]] } },
    { name: 'The strongest torch first', in: { n: 4, passages: [[0, 1, 1], [1, 2, 3], [2, 3, 5]], visitors: [[0, 3, 6], [0, 3, 5], [0, 2, 3], [0, 1, 2]] } },
    { name: 'Two short passages in a row', in: { n: 3, passages: [[0, 1, 1], [1, 2, 1]], visitors: [[0, 2, 3], [0, 2, 2], [2, 0, 1]] } },
    { name: 'All passages equally long', in: { n: 4, passages: [[0, 1, 7], [1, 2, 7], [2, 0, 7]], visitors: [[0, 2, 7], [0, 2, 8], [0, 3, 8]] } },
    { name: 'Several passages between two chambers', in: { n: 3, passages: [[0, 1, 9], [1, 0, 2], [1, 2, 4], [2, 1, 4]], visitors: [[0, 2, 5], [0, 1, 3], [0, 2, 4]] } },
    { name: 'A ring and a long way round', in: { n: 6, passages: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 0, 9]], visitors: [[0, 5, 2], [5, 0, 1], [0, 5, 10]] } },
    { name: 'The longest time', in: { n: 3, passages: [[0, 1, 1000000], [1, 2, 999999]], visitors: [[0, 2, 1000000], [1, 2, 1000000]] } },
  ],
  large: [1000, 8000],
  random(r, size) {
    const n = size ?? r.int(2, 7), top = size === undefined ? 9 : 1000000, passages = [], pairs = new Map()
    const count = size === undefined ? r.int(1, 9) : 2 * size
    for (let i = 0; i < count; i++) {
      const a = r.int(0, n - 1), b = (a + r.int(1, n - 1)) % n, key = `${Math.min(a, b)} ${Math.max(a, b)}`
      if ((pairs.get(key) ?? 0) >= 2) continue
      pairs.set(key, (pairs.get(key) ?? 0) + 1)
      passages.push([a, b, r.int(1, top)])
    }
    while (size && passages.length < count) passages.push([0, r.int(1, n - 1), r.int(1, top)])
    return { n, passages, visitors: r.list(size ?? r.int(1, 5), () => [r.int(0, n - 1), r.int(0, n - 1), r.int(1, size === undefined ? 10 : r.pick([500000, 1000000]))]) }
  },
  worst(n) {
    const passages = range(0, 2 * n).map((i) => { const a = i % (n - 1), b = i < n ? (a + 1) % (n - 1) : (a * 17 + 5) % (n - 1); return [a, a === b ? (b + 2) % (n - 1) : b, 1 + ((i * 7919) % 5000)] })
    return { n, passages, visitors: range(0, n).map((q) => [q % (n - 1), n - 1, 6000 + ((q * 101) % 997)]) }
  },
  approaches: [{ code: { js: `
function canGetThere(n, passages, visitors) {
  const speaker = Array.from({ length: n }, (_, i) => i);   //@ alone
  function find(x) {
    while (speaker[x] !== x) {
      speaker[x] = speaker[speaker[x]];
      x = speaker[x];
    }
    return x;
  }

  const sorted = [...passages].sort((a, b) => a[2] - b[2]);   //@ sort
  const order = visitors.map((_, q) => q);
  order.sort((a, b) => visitors[a][2] - visitors[b][2]);   //@ sort
  const answer = Array(visitors.length).fill(false);
  let next = 0;
  for (const q of order) {
    const [start, goal, torch] = visitors[q];
    while (next < sorted.length && sorted[next][2] < torch) {
      const [a, b] = sorted[next++];
      speaker[find(a)] = find(b);                //@ open
    }
    answer[q] = find(start) === find(goal);      //@ ask
  }
  return answer;                                 //@ end
}
` } }],
}
