// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const FIRST = [[5, 3], [0, 3], [6, 0], [1, 6], [2, 3], [1, 5], [6, 2], [4, 1], [2, 4]]
function network(r, n, odd) {
  const k = n - (n % 2), name = r.shuffle(range(0, n)), links = [], seen = new Set()
  const add = (a, b) => { const key = Math.min(a, b) * n + Math.max(a, b); if (a === b || seen.has(key)) return false; seen.add(key); links.push([name[a], name[b]]); return true }
  for (let i = 0; i < k; i++) add(i, (i + 1) % k)
  if (n > k) add(0, k)
  for (let i = 0; i < n - 2 - odd; i++) { const a = r.int(0, k - 1); add(a, (a + 1 + 2 * r.int(0, (k >> 1) - 1)) % k) }
  const mixed = r.shuffle(links.splice(0))
  for (let i = 0, a = 0; i < odd && a + 2 < k; a++) if (add(a, a + 2)) i++
  const extra = links.splice(0)
  extra.forEach((link, i) => mixed.splice(Math.floor((mixed.length * (i + 1)) / (extra.length + 1)), 0, link))
  return { n, links: mixed }
}
function arcs(n) {
  const links = range(0, n - 1).map((i) => [i, i + 1]), left = Math.max(1, Math.floor(n * 0.4)), seen = new Set()
  for (let t = 0; t <= n; t++) {
    const i = t % left, j = n - 1 - ((n - 1 + i) % 2) - 2 * ((i + 13 * Math.floor(t / left)) % Math.max(1, Math.floor(n / 6)))
    if (j > i + 1 && !seen.has(i * n + j)) { seen.add(i * n + j); links.push([i, j]) }
  }
  return { n, links }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'advanced-graphs'],
  call: {
    name: 'spoilingLinks',
    takes: {
      n: { type: 'int', label: 'Masts', min: 1, max: 50000, most: 8 },
      links: { type: 'int[][]', label: 'Pairs that hear each other', min: 0, max: 49999, least: 0, upTo: 100000, most: 11 },
    },
    gives: 'int[]',
    valid({ n, links }) {
      if (links.some((q) => q.length !== 2)) return 'Each link needs two masts, such as [0, 3].'
      const far = links.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no mast ${far}. With ${n} masts the last one is ${n - 1}.`
      const same = links.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: no mast is linked with itself.`
      if (new Set(links.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < links.length) return 'Each pair may be there only once, [0, 3] and [3, 0] are the same.'
    },
  },
  examples: [
    { in: { n: 7, links: FIRST }, out: [0, 5], why: 'The ring 0, 3, 5, 1, 6 has five masts, so the camps cannot alternate in it. Without 5–3 or without 1–5 they can, and both are on every ring of this kind.' },
    { in: { n: 6, links: [[3, 4], [4, 5], [5, 3], [0, 1], [1, 2], [0, 2]] }, out: [], why: 'Two rings of three masts that do not touch. Whichever link is taken away, one of them is left.' },
    { in: { n: 5, links: [[2, 0], [0, 4], [1, 2], [3, 1], [4, 3], [1, 0]] }, out: [0, 2], why: '0, 1 and 2 make a ring of three. Without 2–0 or without 1–2 only a ring of four is left. Without 1–0 a ring of all five masts is left, so place 5 is missing in the answer.' },
  ],
  hidden: [
    { name: 'One mast', in: { n: 1, links: [] }, breaks: 'Expecting at least one link. Nothing is wrong here, so the list is empty.' },
    { name: 'It works already', in: { n: 5, links: [[3, 1], [0, 3], [4, 2]] }, breaks: 'Naming links although nothing is wrong. With zero odd rings every line lies on “all” of them.', catches: ['Names links although it works'] },
    { name: 'Three in a ring', in: { n: 3, links: [[2, 1], [0, 2], [1, 0]] }, breaks: 'Forgetting the link that closes the ring. Each of the three will do.', catches: ['Forgets the link that closes the ring'] },
    { name: 'A ring of three with a tail', in: { n: 5, links: [[1, 0], [1, 4], [4, 3], [3, 1], [2, 4]] }, breaks: 'Naming links outside the ring. 1–0 and 2–4 lie on no ring at all.' },
    { name: 'Two rings share one link', in: { n: 4, links: [[0, 1], [1, 3], [2, 0], [3, 2], [1, 2]] }, breaks: 'Believing that two odd rings cannot be mended with one link. 1–2 lies on both of them.', catches: ['Takes a whole odd ring'] },
    { name: 'An even ring uses the link too', in: { n: 6, links: [[4, 0], [4, 3], [2, 3], [0, 1], [1, 2], [3, 5], [5, 0]] }, breaks: 'Looking only at the odd rings. 4–0 and 4–3 lie on a ring of five, but on a ring of four as well.', catches: ['Ignores the even rings'] },
    { name: 'Only the link across is left', in: { n: 6, links: [[0, 3], [3, 1], [1, 5], [5, 2], [2, 4], [4, 0], [1, 0]] }, breaks: 'Searching only among the lines of the tree. In a walk 0, 3, 1, 5, 2, 4 the one answer, 1–0, is not among them.', catches: ['Forgets the link that closes the ring', 'Ignores the even rings'] },
    { name: 'The ring is far from mast 0', in: { n: 7, links: [[0, 1], [5, 4], [3, 6], [6, 5], [4, 2], [2, 3]] }, breaks: 'Walking only from mast 0. The part with the odd ring has no link to it.', catches: ['Walks only from mast 0'] },
    { name: 'One odd ring in each part', in: { n: 7, links: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [5, 6]] }, breaks: 'Treating each part by itself. Each could be mended with one link, but both together cannot.', catches: ['Walks only from mast 0', 'Takes a whole odd ring'] },
    { name: 'Two odd rings that touch in one mast', in: { n: 5, links: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]] }, breaks: 'Mixing up a shared mast with a shared link. Two rings meet in 2, but have no link in common.', catches: ['Takes a whole odd ring'] },
    { name: 'Largest size, one long odd ring', size: 50000, make: (r, n) => { const k = n % 2 ? n : n - 1, name = r.shuffle(range(0, n)); return { n, links: r.shuffle(range(0, k)).map((i) => [name[i], name[(i + 1) % k]]) } }, want: ({ links }) => range(0, links.length), breaks: 'Taking away each link and trying anew, or a walk that calls itself: the line is 49,999 masts long.', catches: ['every-link', 'Forgets the link that closes the ring'] },
    { name: 'Largest size, one link too many', size: 50000, make: (r, n) => network(r, n, 1), want: ({ links }) => [links.length >> 1], breaks: 'Trying each link. Only one of 100,000 is to blame here, and it stands in the middle of the list.', catches: ['every-link', 'Ignores the even rings'] },
    { name: 'Largest size, two links too many', size: 50000, make: (r, n) => network(r, n, 2), want: () => [], breaks: 'Naming every link that closes an odd ring. With two of them it is not enough to take away one.', catches: ['every-link', 'Names each link that closes an odd ring'] },
    { name: 'Largest size, arcs over the middle', size: 50000, make: (r, n) => arcs(n), want: ({ n, links }) => { let low = 0, high = n; for (let i = n - 1; i < links.length; i++) { low = Math.max(low, links[i][0]); high = Math.min(high, links[i][1]) } return range(low, high) }, breaks: 'Adding 1 to every line below an arc. 50,000 arcs with 30,000 lines each would be over a billion additions.', catches: ['every-link'] },
  ],
  random(r, size) {
    const n = size ?? r.int(3, 7), links = [], seen = new Set(), name = r.shuffle(range(0, n)), camp = r.list(n, () => r.chance(0.5))
    const add = (a, b) => { const key = Math.min(a, b) * n + Math.max(a, b); if (a === b || seen.has(key)) return; seen.add(key); links.push(r.chance(0.5) ? [name[a], name[b]] : [name[b], name[a]]) }
    for (let i = 1; i < n; i++) if (r.chance(0.9)) add(i, r.chance(0.6) ? i - 1 : r.int(0, i - 1))
    for (let i = 0, more = size ? n >> 2 : r.int(0, 4); i < more; i++) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (!size || camp[a] !== camp[b]) add(a, b) }
    return { n, links: r.shuffle(links) }
  },
  worst: (n) => { const k = Math.max(3, n % 2 ? n : n - 1); return { n: Math.max(3, n), links: range(0, k).map((i) => [i, (i + 1) % k]) } },
  approaches: [{ code: { js: `
function spoilingLinks(n, links) {
  const near = Array.from({ length: n }, () => []);
  links.forEach(([a, b], i) => {
    near[a].push([b, i]);
    near[b].push([a, i]);
  });
  const depth = new Int32Array(n).fill(-1), above = new Int32Array(n).fill(-1);
  const up = new Int32Array(n).fill(-1), at = new Int32Array(n);
  const marks = new Int32Array(n), order = [];
  let odd = 0, last = -1;
  for (let root = 0; root < n; root++) {
    if (depth[root] >= 0) continue;
    depth[root] = 0;
    order.push(root);
    const path = [root];
    while (path.length > 0) {
      const x = path[path.length - 1];
      if (at[x] === near[x].length) {
        path.pop();
        continue;
      }
      const [y, i] = near[x][at[x]++];
      if (depth[y] < 0) {
        depth[y] = depth[x] + 1;
        above[y] = x;
        up[y] = i;
        order.push(y);                           //@ walk
        path.push(y);                            //@ walk
      } else if (depth[y] < depth[x] && i !== up[x]) {
        if ((depth[x] - depth[y]) % 2 === 0) {
          marks[x]++;                            //@ odd
          marks[y]--;                            //@ odd
          odd++;                                 //@ odd
          last = i;                              //@ odd
        } else {
          marks[x]--;                            //@ even
          marks[y]++;                            //@ even
        }
      }
    }
  }
  if (odd === 0) {
    return [];                                   //@ none
  }
  const answer = [];
  for (let k = n - 1; k >= 0; k--) {
    const x = order[k];
    if (up[x] < 0) continue;
    if (marks[x] === odd) {
      answer.push(up[x]);                        //@ take
    }
    marks[above[x]] += marks[x];                 //@ sum
  }
  if (odd === 1) {
    answer.push(last);                           //@ own
  }
  return answer.sort((a, b) => a - b);           //@ end
}
` } }],
}
