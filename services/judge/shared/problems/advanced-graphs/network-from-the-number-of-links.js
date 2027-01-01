// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'swapBracelets',
    takes: { wishes: { type: 'int[]', label: 'Bracelets wished for', min: 1, max: 999, least: 1, upTo: 1000, most: 7 } },
    gives: 'int[][]',
    valid({ wishes }) {
      if (wishes.reduce((a, b) => a + b, 0) > 40000) return 'All wishes together may be 40,000 bracelets at most.'
    },
  },
  same: (got, want, { wishes }) => {
    if (!Array.isArray(got)) return false
    if (!want.length) return !got.length
    const has = wishes.map(() => 0), seen = new Set(), n = wishes.length
    for (const pair of got) {
      if (!Array.isArray(pair) || pair.length !== 2) return false
      const [a, b] = pair
      if (![a, b].every((x) => Number.isInteger(x) && x >= 0 && x < n) || a === b) return false
      const key = Math.min(a, b) * n + Math.max(a, b)
      if (seen.has(key)) return false
      seen.add(key)
      has[a]++
      has[b]++
    }
    return has.every((k, i) => k === wishes[i])
  },
  examples: [
    { in: { wishes: [2, 3, 1, 2, 1, 3] }, out: [[0, 1], [0, 5], [1, 3], [1, 5], [2, 3], [4, 5]], why: 'Child 1 swaps with 0, 3 and 5, so it has 3 bracelets. The others get their number as well.' },
    { in: { wishes: [3, 3, 1, 1] }, out: [], why: 'Children 0 and 1 want 3 bracelets each, so both have to swap with everybody. Then 2 and 3 have two bracelets each, but they want only one.' },
    { in: { wishes: [1, 1, 1] }, out: [], why: 'Two of them swap, and nobody is left for the third. With every swap two bracelets are handed out, so an odd sum can never come true.' },
    { in: { wishes: [2, 2, 2] }, out: [[0, 1], [0, 2], [1, 2]], why: 'Everybody swaps with everybody.' },
  ],
  cases: [
    { name: 'A child alone', in: { wishes: [1] } },
    { name: 'One swap', in: { wishes: [1, 1] } },
    { name: 'Two children, two bracelets each', in: { wishes: [2, 2] } },
    { name: 'More than there are children', in: { wishes: [1, 4, 1, 2] } },
    { name: 'The large wish comes last', in: { wishes: [1, 1, 2] } },
    { name: 'One swaps with all', in: { wishes: [1, 1, 4, 1, 1] } },
    { name: 'The order changes on the way', in: { wishes: [3, 2, 2, 3, 2, 2] } },
    { name: 'Even sum, and still impossible', in: { wishes: [4, 4, 1, 4, 1, 2] } },
  ],
  large: [6, 30, 1000],
  random(r, n) {
    const size = n || r.int(2, 6), seen = new Set(), wishes = Array(size).fill(0)
    const swap = (a, b) => { const key = Math.min(a, b) * size + Math.max(a, b); if (a !== b && !seen.has(key)) { seen.add(key); wishes[a]++; wishes[b]++ } }
    // Some children are popular, most are not
    const some = () => Math.floor(size * Math.min(r.int(0, 999), r.int(0, 999), r.int(0, 999)) / 1000)
    for (let k = n ? Math.min(16 * n, n * n) : r.int(1, 8); k > 0; k--) swap(n ? some() : r.int(0, size - 1), r.int(0, size - 1))
    for (let i = 0; i < size; i++) if (!wishes[i]) { if (n) swap(i, (i + 1) % size); else wishes[i] = 1 }
    if (!n && r.chance(0.3)) wishes[r.int(0, size - 1)]++
    return { wishes: r.shuffle(wishes) }
  },
  worst: (n) => ({ wishes: Array(n).fill(Math.max(1, Math.min(40, n - 1 - (n % 2 ? 0 : n > 2 ? 1 : 0)))) }),
  approaches: [{ code: { js: `
function swapBracelets(wishes) {
  const n = wishes.length;
  const line = wishes.map((_, child) => child);
  line.sort((a, b) => wishes[b] - wishes[a]);   //@ sort
  const wanted = line.map((child) => wishes[child]);   //@ sort
  const swaps = [];
  for (let first = 0; first < n; first++) {
    const need = wanted[first];                //@ first
    if (need === 0) break;
    const last = first + need;                 //@ first
    if (last >= n || wanted[last] === 0) return [];   //@ fail
    const height = wanted[last];
    let start = last, end = last;
    while (start - 1 > first && wanted[start - 1] === height) start--;
    while (end + 1 < n && wanted[end + 1] === height) end++;   //@ block
    const back = end - (last - start);         //@ block
    for (let i = first + 1; i <= end; i++) {
      if (i >= start && i < back) continue;    // equal, but not at the back
      wanted[i]--;                             //@ swap
      swaps.push([line[first], line[i]]);      //@ swap
    }
    wanted[first] = 0;
  }
  return swaps;                                //@ end
}
` } }],
}
