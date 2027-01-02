// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function oneWay(depths, parts, deeper) {
  const plain = [0], times = [0]
  depths.forEach((d, i) => { plain.push(plain[i] + d); times.push(times[i] + d * i) })
  return parts.map(([a, b]) => { const s = plain[b + 1] - plain[a], w = times[b + 1] - times[a]; return deeper ? (b + 1) * s - w : w - (a - 1) * s })
}
const longParts = (n) => range(0, Math.min(n, 100000)).map((i) => [i % (n >> 1), n - 1 - (i * 7) % (n >> 1)])
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'offline-methods'],
  call: {
    name: 'loadTotals',
    takes: {
      depths: { type: 'int[]', label: 'Depth of each section', min: 1, max: 100000, least: 1, upTo: 200000, most: 7 },
      parts: { type: 'int[][]', label: 'Parts (first, last section)', min: 0, max: 199999, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'long[]',
    valid({ depths, parts }) {
      for (const part of parts) {
        if (part.length !== 2) return 'A part has two numbers, its first and its last section.'
        if (part[0] > part[1]) return 'The last section of a part comes before the first one.'
        if (part[1] >= depths.length) return `The sections go from 0 to ${depths.length - 1}.`
      }
      return undefined
    },
  },
  examples: [
    { in: { depths: [5, 3, 6, 2, 4, 4, 7], parts: [[1, 6], [4, 6], [0, 2]] }, out: [63, 27, 23], why: 'Sections 1 to 6 allow 21 trips. Twelve of them pass section 3 and give 2 each, which is 24. The three trips before it give 3, 6 and 3, the six behind it 27 together.' },
    { in: { depths: [8, 8, 8], parts: [[0, 2], [1, 2], [1, 1]] }, out: [48, 24, 8], why: 'Every trip gives 8, and there are 6, 3 and 1 of them. Equal depths do not make a trip count twice.' },
  ],
  hidden: [
    { name: 'One section', in: { depths: [9], parts: [[0, 0]] }, breaks: 'Counting only trips from one section to another. Here the single section is the only trip there is.' },
    { name: 'Shallow water before the part', in: { depths: [1, 5, 5], parts: [[1, 2]] }, breaks: 'Taking the difference of two sums from the beginning of the canal. Trips that began in section 0 are still in there, and each adds a 1.', catches: ['Counts trips that began before the part'] },
    { name: 'The same depth on both sides', in: { depths: [4, 9, 4], parts: [[0, 2], [0, 1]] }, breaks: 'Counting for each section the trips in which none is shallower. The whole way then counts for both sections with 4.', catches: ['Counts trips with two shallowest sections twice'] },
    { name: 'Shallowest at the left end', in: { depths: [2, 6, 5, 9], parts: [[0, 3], [1, 3]] }, breaks: 'Stopping after the trips over the shallowest section. Everything behind it is missing then.', catches: ['Adds only the trips over the shallowest section'] },
    { name: 'Shallowest in the middle', in: { depths: [7, 3, 8], parts: [[0, 2]] }, breaks: 'Comparing only the first and the last section of a trip. From 7 to 8 the barge passes a 3.', catches: ['Looks only at the two ends of a trip', 'Goes on with the right side only'] },
    { name: 'Deeper and deeper', in: { depths: [1, 2, 3, 4, 5, 6], parts: [[0, 5], [2, 5], [3, 3]] }, breaks: 'Forgetting what lies on one side when the shallowest section stands at an end. Its own side is empty, the other one is not.', catches: ['Adds only the trips over the shallowest section', 'Counts trips that began before the part'] },
    { name: 'Three hundred deep sections', size: 300, make: (r, n) => ({ depths: Array(n).fill(100000), parts: [[0, n - 1], [n >> 1, n - 1]] }), want: ({ parts }) => parts.map(([a, b]) => ((b - a + 1) * (b - a + 2) / 2) * 100000), breaks: 'Adding up in 32 bits. 45,150 trips with 100,000 each make more than 4.5 billion.', catches: ['Adds up in 32 bits'] },
    { name: 'One shallow section in a deep canal', size: 400, make: (r, n) => ({ depths: range(0, n).map((i) => (i === n >> 1 ? 1 : 100000)), parts: [[0, n - 1], [0, n >> 1]] }), want: ({ depths, parts }) => parts.map(([a, b]) => { const m = depths.length >> 1, l = m - a, r = b - m; return (l + 1) * (r + 1) + ((l * (l + 1)) / 2 + (r * (r + 1)) / 2) * 100000 }), breaks: 'Being content with the trips over the shallowest section. They give almost nothing here, and the two sides give everything.', catches: ['Adds only the trips over the shallowest section', 'Goes on with the right side only', 'Adds up in 32 bits'] },
    { name: 'Five hundred, a little deeper each', size: 500, make: (r, n) => ({ depths: range(0, n).map((i) => 100000 - n + i + 1), parts: [[0, n - 1], [1, n - 1]] }), want: ({ depths, parts }) => oneWay(depths, parts, true), breaks: 'Sums in 32 bits, and trips that began one section too early. The second part leaves out the shallowest section of all.', catches: ['Adds up in 32 bits', 'Counts trips that began before the part'] },
    { name: 'Six hundred sections, by chance', size: 600, make: 'random', breaks: 'Any mistake that needs valleys inside of valleys to show, on both sides of the shallowest section.', catches: ['Counts trips that began before the part', 'Looks only at the two ends of a trip'] },
    { name: 'Largest size, equally deep everywhere', size: 200000, make: (r, n) => ({ depths: Array(n).fill(100000), parts: longParts(n) }), want: ({ parts }) => parts.map(([a, b]) => ((b - a + 1) * (b - a + 2) / 2) * 100000), breaks: 'Walking through each part. And sums with 16 digits, which do not fit into 32 bits.', catches: ['every-trip', 'one-walk-for-each-part'] },
    { name: 'Largest size, deeper and deeper', size: 200000, make: (r, n) => ({ depths: range(0, n).map((i) => 1 + (i >> 1)), parts: longParts(n) }), want: ({ depths, parts }) => oneWay(depths, parts, true), breaks: 'Looking for the shallowest section by going through the part. Here it is always the first one, and a stack holds all the others.', catches: ['every-trip', 'one-walk-for-each-part'] },
    { name: 'Largest size, shallower and shallower', size: 200000, make: (r, n) => ({ depths: range(0, n).map((i) => 1 + ((n - 1 - i) >> 1)), parts: longParts(n) }), want: ({ depths, parts }) => oneWay(depths, parts, false), breaks: 'Cutting at the shallowest section and then going on with both sides. That takes as many cuts as there are sections.', catches: ['every-trip', 'one-walk-for-each-part'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Whatever takes time for each section of a part. On average a part has about 67,000 of them.', catches: ['every-trip', 'one-walk-for-each-part'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 7)
    return { depths: r.ints(size, 1, n ? 100000 : 9), parts: r.list(n ? Math.min(n, 100000) : r.int(1, 4), () => [r.int(0, size - 1), r.int(0, size - 1)].sort((x, y) => x - y)) }
  },
  worst: (n) => ({ depths: range(0, n).map((i) => 1 + (i * 7919) % 99991), parts: range(0, Math.min(n, 100000)).map(() => [0, n - 1]) }),
  approaches: [{ code: { js: `
function loadTotals(depths, parts) {
  const n = depths.length, zeros = () => new Array(n + 1).fill(0);
  const row = zeros(), rows = zeros(), column = zeros(), columns = zeros();
  let stack = [n];
  for (let a = n - 1; a >= 0; a--) {
    while (stack.length > 1 && depths[stack[stack.length - 1]] >= depths[a]) stack.pop();
    const next = stack[stack.length - 1];
    row[a] = (next - a) * depths[a] + row[next];                       //@ rows
    rows[a] = rows[a + 1] + row[a];                                    //@ rows
    stack.push(a);
  }
  const waiting = depths.map(() => []), totals = new Array(parts.length);
  parts.forEach(([, last], k) => waiting[last].push(k));
  // column[b + 1] belongs to section b, and column[0] stays 0
  stack = [-1];
  for (let b = 0; b < n; b++) {
    while (stack.length > 1 && depths[stack[stack.length - 1]] >= depths[b]) stack.pop();
    const before = stack[stack.length - 1];
    column[b + 1] = (b - before) * depths[b] + column[before + 1];     //@ walk
    columns[b + 1] = columns[b] + column[b + 1];                       //@ walk
    stack.push(b);
    for (const k of waiting[b]) {
      const first = parts[k][0];
      let lo = 0, hi = stack.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (stack[mid] < first) lo = mid + 1;
        else hi = mid;
      }
      const m = stack[lo];                                             //@ cut
      const over = (m - first + 1) * (b - m + 1) * depths[m];          //@ cut
      const right = columns[b + 1] - columns[m + 1] - (b - m) * column[m + 1];  //@ right
      const left = rows[first] - rows[m] - (m - first) * row[m];       //@ left
      totals[k] = over + right + left;                                 //@ add
    }
  }
  return totals;                                                       //@ end
}
` } }],
}
