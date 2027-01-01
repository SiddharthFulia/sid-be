// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const linksOf = (bridges) => { const links = range(0, bridges.length + 1).map(() => []); for (const [a, b] of bridges) { links[a]?.push(b); links[b]?.push(a) } return links }
function walk(links) {
  const back = links.map(() => -1), met = links.map(() => false), order = [], waiting = [0]
  met[0] = true
  while (waiting.length) { const v = waiting.pop(); order.push(v); for (const w of links[v]) if (!met[w]) { met[w] = true; back[w] = v; waiting.push(w) } }
  const size = links.map(() => 1)
  for (const v of order.slice(1).reverse()) size[back[v]] += size[v]
  return { back, order, size }
}
const joined = (n, names, on) => range(1, n).map((i) => (i % 2 ? [names[on(i)], names[i]] : [names[i], names[on(i)]]))
export default {
  level: 'very hard',
  sections: ['binary-search', 'arrays'],
  call: {
    name: 'fairestSplit',
    takes: { bridges: { type: 'int[][]', label: 'Bridges between islands', min: 0, max: 99999, least: 2, upTo: 99999, most: 8 } },
    gives: 'int',
    valid({ bridges }) {
      const n = bridges.length + 1
      if (bridges.some((b) => b.length !== 2)) return 'Each bridge joins two islands.'
      if (bridges.some((b) => b.some((v) => v >= n))) return `With ${many(n - 1, 'bridge')} there are only the islands 0 to ${n - 1}.`
      if (walk(linksOf(bridges)).order.length < n) return 'The bridges form a circle somewhere, or an island is not joined to the others.'
      return undefined
    },
  },
  examples: [
    { in: { bridges: [[0, 7], [0, 2], [4, 2], [0, 1], [2, 8], [3, 2], [6, 8], [5, 1]] }, out: 2, why: 'Close the bridges between 0 and 2 and between 2 and 8. The areas are 0, 1, 5, 7 and 2, 3, 4 and 6, 8. They have 4, 3 and 2 islands. No other pair does better.' },
    { in: { bridges: [[2, 3], [0, 2], [1, 2], [5, 0], [5, 7], [6, 5], [4, 6]] }, out: 1, why: 'Close the bridges between 0 and 2 and between 5 and 6. The areas have 3, 2 and 3 islands.' },
    { in: { bridges: [[3, 0], [1, 3], [3, 2], [4, 3]] }, out: 2, why: 'Each closed bridge cuts off a single island. So two areas have 1 island and the third one always has 3.' },
  ],
  hidden: [
    { name: 'Three islands', in: { bridges: [[2, 0], [1, 2]] }, breaks: 'A solution that needs more than one pair of bridges to compare. Both are closed, and each area has one island: 0.' },
    { name: 'One branch inside the other', in: { bridges: [[4, 1], [0, 1], [4, 7], [5, 1], [6, 7], [2, 1], [1, 3]] }, breaks: 'Counting the islands of the inner branch twice. Nearly everything hangs on island 1, and what is cut off further down is missing there.', catches: ['Takes all branches as lying side by side'] },
    { name: 'Two branches side by side', in: { bridges: [[0, 3], [6, 3], [7, 0], [2, 0], [1, 0], [2, 4], [5, 7]] }, breaks: 'Looking only along one way down. The best two cuts lie in different branches of island 0.', catches: ['Closes only bridges one above the other'] },
    { name: 'A finished branch just above the half', in: { bridges: [[1, 2], [2, 6], [2, 0], [0, 3], [0, 5], [3, 4], [3, 7]] }, breaks: 'Taking only the largest finished size up to the half. The branches of 2 and 3 have three islands each, and half of the rest is 2.5.', catches: ['Closes only bridges one above the other'] },
    { name: 'A third is not the best beginning', in: { bridges: [[6, 4], [2, 4], [2, 7], [3, 2], [0, 2], [3, 1], [9, 0], [5, 9], [5, 8]] }, breaks: 'Cutting off 3 of the 10 islands first. Then 5 and 2 are the best that is left, but 4, 4 and 2 is possible.', catches: ['Cuts off a third first, then halves the rest', 'Closes only bridges that lie side by side'] },
    { name: 'Two of seven leave four and one', in: { bridges: [[0, 1], [0, 4], [1, 6], [4, 5], [1, 2], [1, 3]] }, breaks: 'Fixing the branch of 4 because its two islands are nearest to a third. With 3, 1 and 3 the difference is smaller.', catches: ['Cuts off a third first, then halves the rest'] },
    { name: 'Just above the half', in: { bridges: [[5, 0], [0, 6], [0, 4], [0, 1], [1, 2], [1, 7], [3, 1]] }, breaks: 'Looking only for sizes up to half of the rest. Here the first size above it is nearer.', catches: ['Looks only at the sizes up to the half'] },
    { name: 'A half that is no whole number', in: { bridges: [[3, 0], [1, 0], [0, 4], [4, 5], [4, 2]] }, breaks: 'Rounding half of 5 down to 2 and looking only from there downwards. The branch of 4 has three islands.', catches: ['Looks only at the sizes up to the half'] },
    { name: 'The smallest area counts too', in: { bridges: [[0, 4], [2, 0], [7, 2], [4, 1], [4, 6], [5, 6], [0, 3]] }, breaks: 'Making only the largest area small. It has 4 islands with 4, 3 and 1 as well as with 4, 2 and 2.', catches: ['Makes only the largest area small'] },
    { name: 'Three hundred by chance', size: 300, make: 'random', breaks: 'Every rule of thumb for the choice of the two bridges.', catches: ['Closes only bridges one above the other'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { bridges: r.shuffle(joined(n, names, (i) => i - 1)) } }, want: ({ bridges: { length: m } }) => ((m + 1) % 3 ? 1 : 0), breaks: 'Trying all pairs of bridges. A recursion would go tens of thousands of islands deep.', catches: ['try-every-pair'] },
    { name: 'Largest size, all around one island', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { bridges: joined(n, names, () => 0) } }, want: ({ bridges: { length: m } }) => m - 2, breaks: 'Trying all pairs, although every bridge cuts off a single island here.', catches: ['try-every-pair'] },
    { name: 'Largest size, a brush and a long arm', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)), q = Math.floor(n / 4); return { bridges: joined(n, names, (i) => (i <= q ? i - 1 : i === q + 1 ? 0 : i <= 2 * q ? i - 1 : 2 * q)) } }, breaks: 'Keeping the sizes in a list that is sorted anew each time. First many large sizes come in, and then many small ones in front of them.', catches: ['try-every-pair'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { bridges: joined(n, names, (i) => r.int(Math.max(0, i - 200), i - 1)) } }, breaks: 'Many branches of different sizes, side by side and inside each other.', catches: ['try-every-pair'] },
  ],
  random(r, n = r.int(3, 9)) {
    const near = r.chance(0.5), names = r.shuffle(range(0, n))
    return { bridges: r.shuffle(joined(n, names, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1))) }
  },
  worst: (n) => ({ bridges: joined(n, range(0, n), (i) => Math.max(0, i - 1 - (i % 3))) }),
  approaches: [{ code: { js: `
function fairestSplit(bridges) {
  const n = bridges.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of bridges) { links[a].push(b); links[b].push(a); }
  const back = Array(n).fill(-1), order = [], waiting = [0];
  while (waiting.length > 0) {
    const v = waiting.pop();
    order.push(v);
    for (const w of links[v]) if (w !== back[v]) { back[w] = v; waiting.push(w); }
  }
  const size = Array(n).fill(1);
  for (let i = n - 1; i > 0; i--) size[back[order[i]]] += size[order[i]];

  const firstFrom = (list, x) => {
    let low = 0, high = list.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (list[mid] < x) low = mid + 1; else high = mid;
    }
    return low;
  };
  // A Fenwick tree counts the finished branches of each size.
  const done = Array(n + 1).fill(0), path = [], outer = [];
  const upTo = (x) => { let c = 0; for (; x > 0; x -= x & -x) c += done[x]; return c; };
  const kth = (k) => {
    let x = 0;
    for (let step = 1 << 17; step > 0; step >>= 1) {
      if (x + step <= n && done[x + step] < k) { x += step; k -= done[x]; }
    }
    return x + 1;
  };
  let best = n, finished = 0;                                //@ start
  for (const v of order.slice(1)) {
    while (path.length > 0 && path.at(-1) !== back[v]) {
      outer.pop();
      finished++;
      for (let x = size[path.pop()]; x <= n; x += x & -x) done[x]++;    //@ leave
    }
    const s = size[v], rest = n - s;                         //@ rest
    const i = firstFrom(outer, rest / 2), c = upTo(rest >> 1);
    const near = i < outer.length ? [outer[i]] : [];
    if (i > 0) near.push(outer[i - 1]);
    if (c > 0) near.push(kth(c));
    if (c < finished) near.push(kth(c + 1));
    for (const x of near) {                                  //@ near
      const gap = Math.max(s, x, rest - x) - Math.min(s, x, rest - x);
      best = Math.min(best, gap);                            //@ best
    }
    path.push(v);
    outer.push(rest);                                        //@ push
  }
  return best;                                               //@ end
}
` } }],
}
