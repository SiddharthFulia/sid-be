// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const linksOf = (paths) => { const links = range(0, paths.length + 1).map(() => []); for (const [a, b] of paths) { links[a]?.push(b); links[b]?.push(a) } return links }
function walk(links, start = 0, closed = -1) {
  const back = new Map([[start, closed]]), order = [start]
  for (const v of order) for (const w of links[v]) if (w !== back.get(v) && !back.has(w)) { back.set(w, v); order.push(w) }
  return { back, order }
}
const joined = (n, names, on) => range(1, n).map((i) => (i % 2 ? [names[on(i)], names[i]] : [names[i], names[on(i)]]))
export default {
  level: 'hard',
  call: {
    name: 'mostTickets',
    takes: { paths: { type: 'int[][]', label: 'Paths between clearings', min: 0, max: 99999, least: 1, upTo: 99999, most: 7 } },
    gives: 'long',
    valid({ paths }) {
      const n = paths.length + 1
      if (paths.some((p) => p.length !== 2)) return 'Each path joins two clearings.'
      if (paths.some((p) => p.some((v) => v >= n))) return `With ${many(n - 1, 'path')} there are only the clearings 0 to ${n - 1}.`
      if (walk(linksOf(paths)).order.length < n) return 'The paths form a circle somewhere, or a clearing is not joined to the others.'
      return undefined
    },
  },
  examples: [
    { in: { paths: [[3, 0], [3, 5], [1, 5], [6, 3], [2, 6], [2, 7], [4, 2]] }, out: 6, why: 'The trail 0, 3, 5, 1 has three paths and the trail 7, 2, 4 has two. That makes 3 · 2 = 6 tickets. The longest trail of all has five paths, but next to it there is no room for a second one.' },
    { in: { paths: [[4, 1], [6, 0], [2, 7], [1, 6], [5, 3], [7, 5], [3, 4]] }, out: 9, why: 'All clearings lie in one row. One path in the middle stays free, and three are left on each side of it.' },
    { in: { paths: [[4, 1], [0, 4], [2, 4], [3, 2]] }, out: 2, why: 'One trail is the path between 2 and 3. The other one goes from 0 through 4 to 1.' },
  ],
  hidden: [
    { name: 'Two clearings', in: { paths: [[1, 0]] }, breaks: 'Using the only path for both trails. One trail has it, and for the other one nothing is left: 0.' },
    { name: 'All around one clearing', in: { paths: [[3, 0], [3, 1], [2, 3], [3, 4], [5, 3]] }, breaks: 'Counting the clearings. Every trail with a path goes through clearing 3, so the answer is 0.', catches: ['Takes the longest trail of all for one side'] },
    { name: 'Both trails make a bend', in: { paths: [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5], [6, 4]] }, breaks: 'Looking only for trails that begin at the free path. Here both pass by it: 1, 0, 2 and 5, 3, 4, 6.', catches: ['Cuts the longest trail in two'] },
    { name: 'Two arms of later branches', in: { paths: [[0, 1], [1, 2], [3, 1], [0, 4], [5, 0], [6, 5]] }, breaks: 'Joining only an arm from before with one from after. If the branch of 1 is left out, both arms at clearing 0 come later: 4, 0, 5, 6.', catches: ['Takes the longest trail first'] },
    { name: 'The longest one takes both places', in: { paths: [[6, 2], [2, 0], [0, 4], [4, 1], [2, 3], [5, 4]] }, breaks: 'Marking the longest trail first. It goes through 2, 0 and 4, and beside it only single clearings are left.', catches: ['Takes the longest trail first', 'Cuts the longest trail in two'] },
    { name: 'The other one lies above', in: { paths: [[1, 0], [1, 2], [3, 2], [4, 3], [5, 4], [5, 6]] }, breaks: 'Looking only at what hangs below. From clearing 0 all is one long row, and one of the trails always lies above the free path.', catches: ['Forgets what lies further up'] },
    { name: 'A short one at the end', in: { paths: [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [3, 6]] }, breaks: 'Taking the longest trail of all for one side, whatever the other one uses. Every trail with four paths has the middle in it.', catches: ['Takes the longest trail of all for one side'] },
    { name: 'Three hundred by chance', size: 300, make: 'random', breaks: 'Every rule of thumb, in a tree with many branches.', catches: ['Takes the longest trail of all for one side', 'Cuts the longest trail in two', 'Forgets what lies further up'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { paths: r.shuffle(joined(n, names, (i) => i - 1)) } }, want: ({ paths: { length: m } }) => Math.floor((m - 1) / 2) * Math.ceil((m - 1) / 2), breaks: 'Looking at both sides of each path anew. A recursion would go tens of thousands of clearings deep, and the product needs 64 bits.', catches: ['both-sides-of-every-path'] },
    { name: 'Largest size, all around two', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { paths: joined(n, names, (i) => (i === 1 ? 0 : i % 2)) } }, want: () => 4, breaks: 'Putting the best of all other branches together anew for each branch. One clearing has 50,000 of them.', catches: ['both-sides-of-every-path'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => { const names = r.shuffle(range(0, n)); return { paths: joined(n, names, (i) => r.int(Math.max(0, i - 200), i - 1)) } }, breaks: 'Long trails with many side branches.', catches: ['both-sides-of-every-path'] },
  ],
  random(r, n = r.int(2, 8)) {
    const near = r.chance(0.6), names = r.shuffle(range(0, n))
    return { paths: r.shuffle(joined(n, names, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1))) }
  },
  worst: (n) => ({ paths: joined(n, range(0, n), (i) => i - 1) }),
  approaches: [{ code: { js: `
function mostTickets(paths) {
  const n = paths.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of paths) { links[a].push(b); links[b].push(a); }
  const list = () => new Array(n).fill(0);
  const back = list().fill(-1), order = [0];                       //@ start
  for (const v of order) {
    for (const w of links[v]) if (w !== back[v]) { back[w] = v; order.push(w); }
  }
  const arm = list(), best = list(), up = list(), out = list();
  for (let i = n - 1; i > 0; i--) {
    const v = order[i], p = back[v];
    best[p] = Math.max(best[p], best[v], arm[p] + arm[v] + 1);     //@ best
    arm[p] = Math.max(arm[p], arm[v] + 1);                         //@ arm
  }
  let most = 0;
  for (const p of order) {
    const below = links[p].filter((w) => w !== back[p]);
    let a = up[p], b = out[p];
    for (const w of below) {
      up[w] = a;
      out[w] = b;                                                  //@ front
      b = Math.max(b, best[w], a + arm[w] + 1);
      a = Math.max(a, arm[w] + 1);
    }
    a = b = 0;
    for (const w of below.reverse()) {
      out[w] = Math.max(out[w], b, up[w] + a);                     //@ join
      up[w] = Math.max(up[w], a) + 1;
      most = Math.max(most, best[w] * out[w]);                     //@ most
      b = Math.max(b, best[w], a + arm[w] + 1);
      a = Math.max(a, arm[w] + 1);
    }
  }
  return most;                                                     //@ end
}
` } }],
}
