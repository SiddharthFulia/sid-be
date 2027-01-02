// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function survey(crossings, streets) {
  const near = upTo(crossings).map(() => []), parent = Array(crossings).fill(-1), depth = Array(crossings).fill(-1), turn = Array(crossings).fill(0)
  const order = [], ends = upTo(crossings).map(() => []), onRing = Array(crossings).fill(false)
  let ok = true
  for (const [a, b] of streets) { near[a].push(b); near[b].push(a) }
  for (let start = 0; start < crossings; start++) {
    if (depth[start] >= 0) continue
    depth[start] = 0
    order.push(start)
    for (const way = [start]; way.length; ) {
      const x = way.at(-1)
      if (turn[x] === near[x].length) { way.pop(); continue }
      const y = near[x][turn[x]++]
      if (depth[y] < 0) { parent[y] = x; depth[y] = depth[x] + 1; way.push(y); order.push(y) } else if (depth[y] < depth[x] - 1) {
        ends[y].push(x)
        for (let z = x; z !== y; z = parent[z]) { if (onRing[z]) ok = false; onRing[z] = true }
      }
    }
  }
  return { parent, order, ends, onRing, ok }
}
function mixed(r, crossings, streets) {
  const name = r.shuffle(upTo(crossings))
  return { crossings, streets: r.shuffle(streets).map(([a, b]) => (r.int(0, 1) ? [name[a], name[b]] : [name[b], name[a]])) }
}
function cactus(r, n, longest, alone) {
  const streets = []
  for (let k = 1; k < n; ) {
    const at = r.int(0, k - 1), more = r.int(1, longest - 1)
    if (more < 2 || k + more > n) { if (r.int(1, alone) > 1) streets.push([at, k]); k++; continue }
    for (let i = 0; i < more; i++) streets.push([i ? k + i - 1 : at, k + i])
    streets.push([k + more - 1, at])
    k += more
  }
  return streets
}
function garland(n) {
  const streets = []
  let at = 0
  for (let k = 1; k < n; k += 5) {
    const row = upTo(Math.min(5, n - k)).map((i) => k + i)
    row.forEach((x, i) => streets.push([i ? x - 1 : at, x]))
    if (row.length > 1) streets.push([row.at(-1), at])
    at = row[row.length >> 1]
  }
  return streets
}
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'tree-techniques'],
  call: {
    name: 'mostBuskers',
    takes: {
      crossings: { type: 'int', label: 'Crossings', min: 1, max: 50000, most: 9 },
      streets: { type: 'int[][]', label: 'Streets', min: 0, max: 49999, least: 0, upTo: 74997, most: 12 },
    },
    gives: 'int',
    valid({ crossings, streets }) {
      const seen = new Set()
      for (const s of streets) {
        if (s.length !== 2) return 'Each street needs two crossings, such as [0, 3].'
        const [a, b] = s
        if (a >= crossings || b >= crossings) return `There is no crossing ${Math.max(a, b)}. The last one is ${crossings - 1}.`
        if (a === b) return 'A street has to lead to another crossing.'
        const key = Math.min(a, b) * crossings + Math.max(a, b)
        if (seen.has(key)) return `There are two streets between ${a} and ${b}.`
        seen.add(key)
      }
      if (!survey(crossings, streets).ok) return 'Some street belongs to two rings. Here each one may be in one ring at most.'
    },
  },
  examples: [
    { in: { crossings: 9, streets: [[6, 4], [0, 7], [6, 0], [5, 8], [3, 8], [1, 8], [6, 2], [1, 7], [2, 4], [0, 5]] }, out: 4, why: 'For example 1, 3, 4 and 5. In the ring of three only one can play, in the ring of five only two, and one more plays at 3.' },
    { in: { crossings: 3, streets: [[1, 2], [0, 1], [2, 0]] }, out: 1, why: 'A ring of three: everybody is everybody’s neighbour.' },
    { in: { crossings: 5, streets: [[3, 1], [1, 4]] }, out: 4, why: 'Only crossing 1 stays silent. 0 and 2 have no street at all, so nobody disturbs them.' },
  ],
  hidden: [
    { name: 'A single crossing', in: { crossings: 1, streets: [] }, breaks: 'Code that takes it for granted that there is a street. One busker can play.' },
    { name: 'No street at all', in: { crossings: 4, streets: [] }, breaks: 'Looking only at the part that can be reached from crossing 0. Here each crossing is a part of its own.', catches: ['Looks only at the first part'] },
    { name: 'A star', in: { crossings: 5, streets: [[2, 0], [2, 1], [2, 3], [4, 2]] }, breaks: 'Playing in the middle because it comes first. The four at the edge are far better.' },
    { name: 'Four in a row', in: { crossings: 6, streets: [[4, 1], [1, 3], [3, 5], [1, 0], [5, 2]] }, breaks: 'Mixing up the two numbers on the way up. If somebody plays here, only the number without a busker may come from below.' },
    { name: 'A ring of five alone', in: { crossings: 5, streets: [[3, 0], [0, 4], [4, 1], [1, 2], [2, 3]] }, breaks: 'Forgetting the street that closes the ring. Along the row three would fit, but the first and the last are neighbours.', catches: ['Forgets the street that closes a ring', 'Takes every other crossing'] },
    { name: 'Two rings at one crossing', in: { crossings: 6, streets: [[2, 4], [0, 4], [3, 0], [5, 1], [3, 1], [0, 5], [0, 2]] }, breaks: 'Always taking the crossing with the fewest neighbours. Crossing 1 has only two, but it blocks 3 and 5.', catches: ['Takes the fewest neighbours first'] },
    { name: 'A ring with things hanging on it', in: { crossings: 7, streets: [[5, 1], [1, 4], [6, 0], [5, 2], [3, 5], [6, 5], [0, 2], [4, 3]] }, breaks: 'Handing up the crossings of a ring one by one as well. Then they count twice.', catches: ['Hands up the crossings of a ring twice', 'Takes the fewest neighbours first'] },
    { name: 'Two parts, one with a ring', in: { crossings: 8, streets: [[7, 2], [2, 5], [5, 7], [0, 6], [6, 3]] }, breaks: 'Stopping after the first part. A ring, a row and two lonely crossings belong to one town.', catches: ['Looks only at the first part', 'Forgets the street that closes a ring'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Opening every ring and trying both cases for each. With thousands of rings that never ends.', catches: ['open-every-ring', 'Takes the fewest neighbours first', 'Hands up the crossings of a ring twice'] },
    { name: 'Largest size, one long line', size: 50000, make: (r, n) => mixed(r, n, upTo(n - 1).map((i) => [i, i + 1])), want: ({ crossings }) => (crossings + 1) >> 1, breaks: 'A walk in depth that calls itself. Here it goes 50,000 calls deep.' },
    { name: 'Largest size, one ring', size: 50000, make: (r, n) => mixed(r, n, upTo(n).map((i) => [i, (i + 1) % n])), want: ({ crossings }) => crossings >> 1, breaks: 'Looking at all the crossings of a ring again for each of them. This ring has 50,000.', catches: ['Hands up the crossings of a ring twice'] },
    { name: 'Largest size, a chain of triangles', size: 50000, make: (r, n) => mixed(r, n, upTo((n - 1) >> 1).flatMap((i) => [[2 * i, 2 * i + 1], [2 * i + 1, 2 * i + 2], [2 * i, 2 * i + 2]])), want: ({ crossings }) => ((crossings - 1) >> 1) + (crossings % 2 ? 0 : 1), breaks: 'Opening every ring and trying both cases. There are as many rings here as the limits allow.', catches: ['open-every-ring', 'Forgets the street that closes a ring'] },
    { name: 'Largest size, rings far down', size: 50000, make: (r, n) => mixed(r, n, garland(n)), breaks: 'Walking up to the start for each ring. Each ring hangs on the one before, 10,000 times.', catches: ['open-every-ring', 'Goes round each ring only once'] },
  ],
  random(r, n) {
    const size = n || r.int(1, 9)
    // The small ones fit into the picture, the large ones have rings of up to twelve
    return mixed(r, size, cactus(r, size, n ? 12 : 5, n ? 200 : 6))
  },
  worst: (n) => ({ crossings: n, streets: garland(n) }),
  approaches: [{ code: { js: `
function mostBuskers(crossings, streets) {
  const near = Array.from({ length: crossings }, () => []);
  for (const [a, b] of streets) {
    near[a].push(b);
    near[b].push(a);
  }
  const parent = Array(crossings).fill(-1), depth = Array(crossings).fill(-1);
  const turn = Array(crossings).fill(0), onRing = Array(crossings).fill(false);
  const order = [], ends = near.map(() => []);

  for (let start = 0; start < crossings; start++) {
    if (depth[start] >= 0) continue;
    depth[start] = 0;
    order.push(start);
    const way = [start];
    while (way.length > 0) {
      let x = way[way.length - 1];
      if (turn[x] === near[x].length) {
        way.pop();
        continue;
      }
      const y = near[x][turn[x]++];            //@ walk
      if (depth[y] < 0) {
        parent[y] = x;
        depth[y] = depth[x] + 1;
        order.push(y);
        way.push(y);
      } else if (depth[y] < depth[x] - 1) {
        ends[y].push(x);                       //@ ring
        for (; x !== y; x = parent[x]) onRing[x] = true;   //@ ring
      }
    }
  }

  const takes = Array(crossings).fill(1), skips = Array(crossings).fill(0);
  function along(end, top, a) {
    let b = skips[end];
    for (let x = parent[end]; x !== top; x = parent[x]) {
      [a, b] = [takes[x] + b, skips[x] + Math.max(a, b)];
    }
    return [a, b];
  }

  let total = 0;
  for (const x of order.reverse()) {
    for (const end of ends[x]) {
      const free = Math.max(...along(end, x, takes[end]));   //@ first
      const [, tight] = along(end, x, -Infinity);   //@ second
      skips[x] += free;                        //@ second
      takes[x] += tight;                       //@ second
    }
    if (parent[x] < 0) {
      total += Math.max(takes[x], skips[x]);   //@ root
    } else if (!onRing[x]) {
      takes[parent[x]] += skips[x];            //@ up
      skips[parent[x]] += Math.max(takes[x], skips[x]);   //@ up
    }
  }
  return total;                                //@ end
}
` } }],
}
