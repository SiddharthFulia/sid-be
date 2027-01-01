// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  call: {
    name: 'pathsToLight',
    takes: {
      nearer: { type: 'int[]', label: 'Nearer to gate', min: -1, max: 19998, least: 1, upTo: 20000, most: 9 },
      evenings: { type: 'int[][]', label: 'Open houses', min: 0, max: 19999, least: 1, upTo: 10000, most: 3 },
    },
    gives: 'int[]',
    valid({ nearer, evenings }) {
      const n = nearer.length
      if (nearer[0] !== -1) return 'House 0 stands at the gate, so the first list begins with −1.'
      const wrong = nearer.findIndex((p, i) => i > 0 && (p < 0 || p >= i))
      if (wrong > 0) return `The house nearer to the gate than house ${wrong} has a smaller number: 0 to ${wrong - 1}.`
      if (evenings.some((e) => !e.length)) return 'At least one house is open every evening.'
      if (evenings.some((e) => e.some((h) => h >= n))) return `There are only the houses 0 to ${n - 1}.`
      if (evenings.some((e) => new Set(e).size < e.length)) return 'No house stands twice in the list of one evening.'
      if (evenings.reduce((a, e) => a + e.length, 0) > 20000) return 'All evenings together have at most 20,000 open houses.'
      return undefined
    },
  },
  examples: [
    { in: { nearer: [-1, 0, 0, 1, 1, 3, 4, 2, 3], evenings: [[8, 6, 5, 4], [7, 3], [2]] }, out: [5, 4, 0], why: 'On the first evening houses 4, 5, 6 and 8 are open. The paths 5 to 3, 8 to 3, 3 to 1, 1 to 4 and 4 to 6 are lit, five in all. The gate stays dark, because nobody has to go there. On the third evening one house is open, and no path is needed.' },
    { in: { nearer: [-1, 0, 1, 2], evenings: [[0, 3], [2, 1], [3, 0, 1]] }, out: [3, 1, 3], why: 'The houses stand in one row. From house 0 to house 3 all three paths are lit. If house 1 in between opens as well, nothing is added.' },
    { in: { nearer: [-1, 0, 0, 0, 0], evenings: [[1, 2], [4, 1, 3]] }, out: [2, 3], why: 'All paths begin at house 0. For each open house its own path is lit, and house 0 is only passed.' },
  ],
  cases: [
    { name: 'Only house 0', in: { nearer: [-1], evenings: [[0]] } },
    { name: 'Two houses', in: { nearer: [-1, 0], evenings: [[1], [0, 1], [1, 0]] } },
    { name: 'All houses are open', in: { nearer: [-1, 0, 1, 0, 1, 3], evenings: [[5, 2, 4, 0, 1, 3], [2, 4, 5]] } },
    { name: 'One open house lies behind the other', in: { nearer: [-1, 0, 1, 1, 3, 4, 2], evenings: [[1, 5], [5, 3, 1], [6, 2, 1]] } },
    { name: 'The numbers jump from branch to branch', in: { nearer: [-1, 0, 0, 1, 2, 1, 2, 3, 4], evenings: [[3, 4, 5, 6], [5, 6, 7, 8], [8, 1, 7, 2]] } },
    { name: 'Two houses behind each one', in: { nearer: range(0, 31).map((i) => (i - 1) >> 1), evenings: [[30, 7, 14, 9, 22], range(15, 31), [15, 16, 17, 18]] } },
    { name: 'A long row with short branches', in: { nearer: range(0, 40).map((i) => (i < 2 ? i - 1 : i % 2 ? i - 1 : i - 2)), evenings: [[39, 1, 20, 21], [5, 9, 31, 17, 2]] } },
  ],
  large: [2000, 20000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 9) : n, near = r.pick([2, 3, 1e9]), nearer = r.list(count, (i) => (i ? r.int(Math.max(0, i - near), i - 1) : -1))
    if (n === undefined) return { nearer, evenings: r.list(r.int(1, 3), () => r.shuffle(range(0, count)).slice(0, r.int(1, count))) }
    const all = r.shuffle(range(0, n)), most = r.pick([3, 60, n / 2]), evenings = []
    for (let i = 0; i < n;) { const k = r.int(1, most); evenings.push(all.slice(i, i + k)); i += k }
    return { nearer, evenings }
  },
  worst: (n) => ({ nearer: range(0, n).map((i) => i - 1), evenings: range(0, n >> 1).map((i) => [n - 1 - i, i]) }),
  approaches: [{ code: { js: `
function pathsToLight(nearer, evenings) {
  const n = nearer.length, depth = Array(n).fill(0);
  const size = Array(n).fill(1), place = Array(n).fill(0), free = Array(n).fill(1);
  for (let v = n - 1; v > 0; v--) size[nearer[v]] += size[v];
  for (let v = 1; v < n; v++) {
    place[v] = free[nearer[v]];
    free[nearer[v]] += size[v];
    free[v] = place[v] + 1;
    depth[v] = depth[nearer[v]] + 1;
  }

  const low = [Array(n).fill(0)];
  for (let v = 0; v < n; v++) low[0][place[v]] = depth[v];   //@ depth
  for (let half = 1; 2 * half <= n; half *= 2) {
    const last = low[low.length - 1], row = [];              //@ low
    for (let i = 0; i + 2 * half <= n; i++) {
      row.push(Math.min(last[i], last[i + half]));
    }
    low.push(row);
  }

  function paths(x, y) {
    const p = Math.min(place[x], place[y]), q = Math.max(place[x], place[y]);
    if (p === q) return 0;
    const j = 31 - Math.clz32(q - p);
    const least = Math.min(low[j][p + 1], low[j][q + 1 - 2 ** j]);   //@ least
    return depth[x] + depth[y] - 2 * (least - 1);
  }

  const answer = [];
  for (const houses of evenings) {
    const line = [...houses].sort((x, y) => place[x] - place[y]);   //@ sort
    let walked = 0;
    for (let i = 0; i < line.length; i++) {
      const y = line[(i + 1) % line.length];
      walked += paths(line[i], y);            //@ walk
    }
    answer.push(walked / 2);                  //@ half
  }
  return answer;                              //@ end
}
` } }],
}
