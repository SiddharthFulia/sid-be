// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
const sorted = (list) => [...list].sort((a, b) => a - b)
const letter = (i) => (i < 26 ? String.fromCharCode(65 + i) : `K${i}`)
const a = (i) => `${'AEFHILMNORSX'.includes(letter(i)) ? 'an' : 'a'} ${letter(i)}`
const nearOf = (threads) => { const near = range(0, threads.length + 1).map(() => []); for (const [x, y] of threads) { near[x].push(y); near[y].push(x) } return near }
function orderFrom(near, root) {
  const above = near.map(() => -1), order = [root]
  for (const v of order) for (const w of near[v]) if (w !== above[v]) { above[w] = v; order.push(w) }
  return { above, order }
}
const inPlaces = (r, up) => { const names = r.shuffle(range(0, up.length)); return r.shuffle(up.flatMap((p, i) => (i ? [r.chance(0.5) ? [names[i], names[p]] : [names[p], names[i]]] : []))) }
function everyShape(n) {
  const up = [-1]
  for (let size = 1; up.length + size <= n; size++) {
    let level = range(1, size + 1)
    while (level && up.length + size <= n) {
      const first = up.length, last = []
      level.forEach((l, i) => { last[l] = first + i; up.push(l === 1 ? 0 : last[l - 1]) })
      let p = size - 1, q
      while (p >= 0 && level[p] <= 2) p--
      for (q = p - 1; q >= 0 && level[q] !== level[p] - 1;) q--
      const next = [...level]
      for (let i = p; p >= 0 && i < size; i++) next[i] = next[i - (p - q)]
      level = p < 0 ? null : next
    }
  }
  while (up.length < n) up.push(0)
  return up
}
function smallParts(threads) {
  const near = nearOf(threads), hub = near.reduce((b, list, v) => (list.length > near[b].length ? v : b), 0), { above, order } = orderFrom(near, hub)
  const held = near.map(() => []), kind = [], kinds = new Map(), depth = [0], left = [], count = []
  for (const v of order.slice(1).reverse()) { const key = sorted(held[v]).join(' '); if (!kinds.has(key)) kinds.set(key, kinds.size); kind[v] = kinds.get(key); held[above[v]].push(kind[v]); count[kind[v]] = (count[kind[v]] ?? 0) + 1 }
  let best = hub, most = kinds.size + 1
  depth[hub] = 0
  for (const v of order.slice(1)) {
    depth[v] = depth[above[v]] + 1
    const path = []
    for (let x = v; x !== hub; x = above[x]) path.push(kind[x])
    const lost = new Set(path.filter((k) => path.filter((other) => other === k).length === count[k])).size, different = 1 + depth[v] + kinds.size - lost
    if (different > most || (different === most && v < best)) { best = v; most = different }
  }
  return best
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'bestRing',
    takes: { threads: { type: 'int[][]', label: 'Threads between two rings', min: 0, max: 99999, least: 0, upTo: 99999, most: 9 } },
    gives: 'int',
    valid: ({ threads }) => {
      const n = threads.length + 1
      if (threads.some((pair) => pair.length !== 2)) return 'Each thread ties exactly two rings together.'
      if (threads.some((pair) => pair.some((v) => v >= n))) return `With ${n - 1} threads there are ${n} rings, numbered from 0 to ${n - 1}.`
      const near = nearOf(threads), seen = Array(n).fill(false), list = [0]
      seen[0] = true
      for (const v of list) for (const w of near[v]) if (!seen[w]) { seen[w] = true; list.push(w) }
      return list.length === n ? undefined : 'All rings have to hang together, without a circle.'
    },
  },
  examples: [
    { in: { threads: [[0, 6], [3, 0], [1, 5], [6, 7], [3, 2], [1, 3], [4, 1]] }, out: 2, why: 'Hung by ring 2 there are 6 kinds: a ring alone, a ring with one below it, a chain of three, a ring with two below it, the branch of ring 3, and the whole. Rings 4, 5 and 7 give 6 as well, but 2 is the smallest.' },
    { in: { threads: [[2, 5], [3, 4], [1, 4], [2, 1], [0, 1]] }, out: 3, why: 'By ring 1, in the middle, there are only 3 kinds: a ring alone, a ring with one below it, and the whole. By ring 3 there are 5, as the branches of 4 and 1 are new kinds. Ring 5 gives 5 as well, but 3 is smaller.' },
    { in: { threads: [] }, out: 0, why: 'There is a single ring, and its branch is the whole.' },
  ],
  hidden: [
    { name: 'Two rings', in: { threads: [[1, 0]] }, breaks: 'Returning the last ring that reaches the most. Both give 2 kinds, and 0 is smaller.', catches: ['Takes the last of several'] },
    { name: 'Three in a row', in: { threads: [[1, 0], [2, 0]] }, breaks: 'Going back to ring 0 without taking the exchange back. Ring 2 then seems to give more kinds than ring 1.', catches: ['Does not take the exchange back'] },
    { name: 'Two equal ends and a chain', in: { threads: [[3, 2], [2, 4], [0, 1], [5, 2], [4, 0]] }, breaks: 'Joining the numbers with XOR. Hung by ring 1, ring 2 holds two equal branches, and they cancel each other.', catches: ['Joins the random numbers with XOR'] },
    { name: 'One and one is not two', in: { threads: [[0, 4], [2, 3], [1, 3], [3, 0]] }, breaks: 'Adding up small numbers of the kinds. Two branches of kind 1 make 2, and so does a single one of kind 2.', catches: ['Adds up the numbers of the kinds'] },
    { name: 'The ends of the longest way', in: { threads: [[6, 1], [5, 1], [2, 1], [3, 6], [4, 3], [0, 6]] }, breaks: 'Believing that a long way down means many kinds. Ring 0 lies on no longest way, and it is the best one.', catches: ['Takes an end of a longest way'] },
    { name: 'A short end is better', in: { threads: [[4, 2], [0, 1], [5, 6], [0, 4], [6, 3], [6, 0]] }, breaks: 'Taking an end of a longest way. Ring 1 gives as many kinds as ring 2 and has the smaller number.', catches: ['Takes an end of a longest way'] },
    { name: 'A chain and a fork of three', in: { threads: [[7, 3], [6, 7], [6, 4], [0, 3], [3, 5], [5, 1], [5, 2]] }, breaks: 'Comparing sizes. Hung by ring 0, the branches of 5 and 7 have three rings each, but not the same shape.', catches: ['Compares only how many rings a branch has'] },
    { name: 'Chain and fork once more', in: { threads: [[0, 2], [4, 2], [2, 1], [0, 3], [6, 1], [1, 5], [7, 3]] }, breaks: 'Comparing sizes. Hung by ring 4, the branches of 0 and 1 have three rings each, but one is a chain.', catches: ['Compares only how many rings a branch has'] },
    { name: 'Turned round', in: { threads: [[2, 3], [9, 5], [4, 5], [7, 4], [0, 10], [6, 8], [3, 8], [1, 5], [8, 9], [10, 9]] }, breaks: 'Reading what hangs side by side in its order. Rings 5 and 8 both hold a single ring and a chain of two.', catches: ['Keeps the order of the branches'] },
    { name: 'Turned round, further down', in: { threads: [[8, 7], [6, 5], [0, 6], [1, 9], [4, 1], [8, 4], [2, 9], [3, 4], [0, 10], [1, 6]] }, breaks: 'Comparing lists that are not sorted. Hung by ring 2, rings 4 and 6 hold the same in another order.', catches: ['Keeps the order of the branches'] },
    { name: 'Largest size, by chance', size: 99999, make: 'random', breaks: 'Hanging the mobile by every ring and naming all branches again.', catches: ['every-ring'], near: ['leave-one-out: java'] },
    { name: 'Largest size, one chain', size: 99999, make: (r, n) => ({ threads: inPlaces(r, range(-1, n)) }), breaks: 'Recursion, and every ring as the top one. The chain is 100,000 levels deep.', catches: ['every-ring'], near: ['leave-one-out: java'] },
    { name: 'Largest size, one in the middle', size: 99999, make: (r, n) => ({ threads: range(1, n + 1).map((i) => [0, i]) }), want: ({ threads }) => (threads.length > 1 ? 1 : 0), breaks: 'Going through all neighbours of the ring in the middle again for each of them.', catches: ['every-ring'] },
    { name: 'Largest size, long with short sides', size: 99999, make: (r, n) => ({ threads: inPlaces(r, range(0, n + 1).map((i) => (i ? Math.max(0, i - r.int(1, 4)) : -1))) }), breaks: 'Recursion, and names that grow with the branch. Nearly all kinds are different here.', catches: ['every-ring'], near: ['leave-one-out: java'] },
    { name: 'Largest size, every small shape once', size: 99999, make: (r, n) => ({ threads: inPlaces(r, everyShape(n + 1)) }), want: ({ threads }) => smallParts(threads), breaks: 'Writing a list for each branch that is left out. 8,696 different ones hang around one ring, and that makes 75 million entries.', catches: ['every-ring', 'leave-one-out: python, js'], near: ['leave-one-out: java, cpp'] },
  ],
  random: (r, n = 0) => {
    const size = n ? n + 1 : r.int(1, 10), wide = n ? size : r.pick([1, 2, 4, 9])
    return { threads: inPlaces(r, range(0, size).map((i) => (i ? r.int(Math.max(0, i - wide), i - 1) : -1))) }
  },
  worst: (n) => ({ threads: range(1, n + 1).map((i) => [i, i % 2 ? Math.max(0, i - 2) : i - 1]) }),
  approaches: [{ code: { js: `
const P = 2 ** 52 - 47;

function exchange(count, out, into) {
  let change = 0;
  if (--count[out] === 0) change--;
  if (count[into]++ === 0) change++;
  return change;
}

function bestRing(threads) {
  const n = threads.length + 1;
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of threads) {
    near[a].push(b);
    near[b].push(a);
  }
  const above = new Array(n).fill(-1), order = [0];        //@ order
  for (const v of order) {                         //@ order
    for (const w of near[v]) {
      if (w === above[v]) continue;
      above[w] = v;
      order.push(w);
    }
  }
  const kinds = new Map(), number = [];            //@ order
  const kindOf = (total) => {
    if (!kinds.has(total)) {
      kinds.set(total, number.length);
      number.push(Math.floor(Math.random() * P));
    }
    return kinds.get(total);
  };
  const total = new Array(n).fill(0);              //@ order
  const below = new Array(n).fill(0), rest = new Array(n).fill(0);         //@ order
  for (let i = n - 1; i > 0; i--) {
    const v = order[i];                            //@ below
    below[v] = kindOf(total[v]);                   //@ below
    total[above[v]] = (total[above[v]] + number[below[v]]) % P;    //@ below
  }
  for (let i = 1; i < n; i++) {
    const v = order[i];                            //@ rest
    rest[v] = kindOf((total[above[v]] - number[below[v]] + P) % P);        //@ rest
    total[v] = (total[v] + number[rest[v]]) % P;   //@ rest
  }

  const count = new Array(number.length).fill(0);  //@ hang
  let different = 1;                               //@ hang
  for (let i = 1; i < n; i++) {
    if (count[below[order[i]]]++ === 0) different++;
  }
  let best = 0, most = different;                  //@ hang
  const stack = [...near[0]];                      //@ hang
  while (stack.length > 0) {
    const ring = stack.pop();
    if (ring < 0) {
      different += exchange(count, rest[~ring], below[~ring]);     //@ back
      continue;
    }
    different += exchange(count, below[ring], rest[ring]);         //@ move
    if (different > most || (different === most && ring < best)) {
      best = ring;                                 //@ best
      most = different;                            //@ best
    }
    stack.push(~ring);
    for (const w of near[ring]) {
      if (w !== above[ring]) stack.push(w);
    }
  }
  return best;                                     //@ end
}
` } }],
}
