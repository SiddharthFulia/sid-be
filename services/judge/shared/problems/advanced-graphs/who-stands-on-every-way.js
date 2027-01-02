// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function fan(n) {
  const k = n >> 1
  return { locks: n, canals: [...upTo(k - 1).map((i) => [i, i + 1]), ...upTo(n - k).flatMap((i) => [[k - 1, k + i], [Math.min(1, k - 2), k + i]])] }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'guardedBy',
    takes: {
      locks: { type: 'int', label: 'Locks', min: 1, max: 100000, most: 8 },
      canals: { type: 'int[][]', label: 'Canals (from, to)', min: 0, max: 99999, least: 0, upTo: 200000, most: 12 },
    },
    gives: 'int[]',
    valid({ locks, canals }) {
      if (canals.some((c) => c.length !== 2)) return 'Each canal needs two locks, such as [0, 3].'
      for (const [a, b] of canals) {
        if (a >= locks || b >= locks) return `There is no lock ${Math.max(a, b)}. With ${locks} ${locks === 1 ? 'lock' : 'locks'} the last one is ${locks - 1}.`
        if (a === b) return 'A canal has to join two different locks.'
      }
    },
  },
  examples: [
    { in: { locks: 8, canals: [[0, 7], [0, 1], [1, 3], [1, 2], [7, 2], [2, 3], [3, 5], [3, 4], [4, 2], [4, 5], [5, 6]] }, out: [7, 0, 0, 3, 0, 1, 0, 0], why: 'All boats to 4, 5 and 6 come through 3. Lock 5 can be reached without 4, but lock 6 not without 5. Around 1, 2 and 7 there is always another way.' },
    { in: { locks: 5, canals: [[0, 2], [2, 4], [3, 4], [1, 3]] }, out: [2, 0, 1, 0, 0], why: 'No boat ever gets to 1 and 3. So the canal from 3 to 4 opens no second way, and every boat to 4 comes through 2.' },
    { in: { locks: 4, canals: [[0, 1], [0, 2], [2, 1], [1, 3]] }, out: [3, 1, 0, 0], why: 'To 1 there are two ways, one straight from the lake and one through 2. To 3 all of them lead through 1.' },
  ],
  hidden: [
    { name: 'Only the lake', in: { locks: 1, canals: [] }, breaks: 'Code that takes at least one canal for granted. The keeper at the lake guards nobody here.' },
    { name: 'A tree of canals', in: { locks: 7, canals: [[0, 4], [4, 2], [4, 6], [6, 1], [0, 3], [3, 5]] }, breaks: 'Counting only the locks straight below a keeper. 4 guards lock 1 as well, two canals further down.', catches: ['Counts only the next locks'] },
    { name: 'Two long arms meet, then a row', in: { locks: 8, canals: [[0, 1], [1, 2], [2, 5], [0, 3], [3, 4], [4, 5], [5, 6], [6, 7]] }, breaks: 'Counting all locks that can be reached from a keeper. From 1 a boat can get to 7, but it need not have passed 1.', catches: ['Counts all locks that can be reached from it'] },
    { name: 'A river nobody comes to', in: { locks: 6, canals: [[0, 1], [1, 2], [4, 2], [5, 4], [4, 5]] }, breaks: 'Counting locks that no boat reaches as lost when a lock is closed. Nobody gets to 3, 4 and 5 in any case.', catches: ['Counts locks nobody can reach anyway'] },
    { name: 'The way back is no way in', in: { locks: 5, canals: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]] }, breaks: 'Using canals in both directions. Against the arrow one could get to 3 without passing 2.', catches: ['Uses canals in both directions'] },
    { name: 'Ways from below', in: { locks: 5, canals: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [4, 3]] }, breaks: 'Looking at each lock once. When 3 or 4 has its turn, the other one is not settled, and its way from the lake is missed.', catches: ['Looks at each lock only once'] },
    { name: 'A ring with two entrances', in: { locks: 6, canals: [[0, 1], [0, 5], [1, 2], [2, 3], [3, 4], [4, 2], [5, 4]] }, breaks: 'Settling 2 before the canal from 4 has been looked at. A boat can come to 4 through 5 and go on to 2 without passing 1.', catches: ['Looks at each lock only once'] },
    { name: 'A detour round a detour', in: { locks: 8, canals: [[0, 2], [0, 1], [1, 3], [1, 2], [2, 3], [0, 4], [0, 5], [4, 5], [4, 6], [5, 6], [6, 7]] }, breaks: 'Taking the start of the longest detour for the guard. For 3 it is 1, but 2 lies between, and that can be reached without 1.', catches: ['Leaves out the last correction'] },
    { name: 'Middle size, by chance', size: 1000, make: 'random', breaks: 'Counting the locks that can be reached, and looking at each lock only once.', catches: ['Counts all locks that can be reached from it', 'Counts only the next locks', 'Leaves out the last correction'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ locks: n, canals: upTo(n - 1).map((i) => [i, i + 1]) }), want: ({ locks }) => upTo(locks).map((i) => locks - 1 - i), breaks: 'A walk for every closed lock, 5 billion steps. And a walk that calls itself, 100,000 calls deep.', catches: ['close-each-lock'] },
    { name: 'Largest size, a deep row and a fan', size: 100000, make: (r, n) => fan(n), want: ({ locks }) => { const k = locks >> 1; return upTo(locks).map((i) => (i >= k ? 0 : i < 2 ? locks - 1 - i : k - 1 - i)) }, breaks: 'Climbing up guard by guard for each canal. 50,000 locks have one way from the top and one from the depth.', catches: ['close-each-lock', 'climb-until-they-meet'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'A walk for every closed lock. And everything that goes wrong only where many detours lie in each other.', catches: ['close-each-lock', 'Leaves out the last correction'] },
  ],
  random(r, n) {
    const locks = n ?? r.int(1, 7), canals = []
    if (!n) {
      if (locks > 1) for (let k = r.int(locks - 1, Math.min(12, 2 * locks)); k > 0; k--) { const a = r.chance(0.3) ? 0 : r.int(0, locks - 1), c = r.int(0, locks - 2); canals.push([a, c < a ? c : c + 1]) }
      return { locks, canals }
    }
    // One in twenty cannot be reached; of the others each has a way in from one before it
    const name = [0, ...r.shuffle(upTo(n - 1)).map((x) => x + 1)], good = n - Math.floor(n / 20)
    for (let i = 1; i < good; i++) canals.push([name[r.int(Math.max(0, i - 50), i - 1)], name[i]])
    while (canals.length < 2 * n) { const a = r.int(0, n - 1), b = r.int(0, n - 1); if (a !== b && (b < good || a >= good)) canals.push([name[a], name[b]]) }
    return { locks, canals: r.shuffle(canals) }
  },
  worst: (n) => ({ locks: n, canals: upTo(n - 1).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function guardedBy(locks, canals) {
  const out = Array.from({ length: locks }, () => []), into = out.map(() => []);
  for (const [a, b] of canals) {
    out[a].push(b);
    into[b].push(a);
  }
  const num = Array(locks).fill(-1), order = [], up = [], todo = [[0, -1]];
  while (todo.length > 0) {
    const [x, came] = todo.pop();
    if (num[x] >= 0) continue;
    num[x] = order.length;                         //@ number
    order.push(x);
    up.push(came);
    for (const y of out[x]) if (num[y] < 0) todo.push([y, num[x]]);
  }
  const k = order.length, back = order.map((_, i) => i), best = [...back];
  const guard = Array(k).fill(0), top = Array(k).fill(-1), waiting = order.map(() => []);

  function farthest(v) {
    if (top[v] < 0) return v;
    const way = [];
    for (let x = v; top[top[x]] >= 0; x = top[x]) way.push(x);
    for (let i = way.length - 1; i >= 0; i--) {
      const x = way[i], above = top[x];
      if (back[best[above]] < back[best[x]]) best[x] = best[above];
      top[x] = top[above];
    }
    return best[v];
  }

  for (let w = k - 1; w > 0; w--) {
    for (const x of into[order[w]]) {
      if (num[x] >= 0) back[w] = Math.min(back[w], back[farthest(num[x])]);   //@ reach
    }
    waiting[back[w]].push(w);
    top[w] = up[w];                                //@ hang
    for (const v of waiting[up[w]]) {
      const u = farthest(v);                       //@ settle
      guard[v] = back[u] < back[v] ? u : up[w];    //@ settle
    }
    waiting[up[w]] = [];
  }
  for (let w = 1; w < k; w++) {
    if (guard[w] !== back[w]) guard[w] = guard[guard[w]];   //@ correct
  }
  const count = Array(locks).fill(0);
  for (let w = k - 1; w > 0; w--) {
    count[order[guard[w]]] += count[order[w]] + 1;   //@ count
  }
  return count;                                    //@ end
}
` } }],
}
