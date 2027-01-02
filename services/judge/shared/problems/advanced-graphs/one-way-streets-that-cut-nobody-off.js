// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const turn = (ways) => ways.map(([a, b]) => [b, a])
function found(wards, arrows) {
  const out = upTo(wards).map(() => []), seen = new Set([0])
  for (const [a, b] of arrows) out[a].push(b)
  for (const x of seen) for (const y of out[x]) seen.add(y)
  return seen
}
function ringAndMore(r, n, count) {
  const at = r.shuffle(upTo(n)), corridors = at.map((x, i) => [x, at[(i + 1) % n]])
  while (corridors.length < count) { const a = r.int(0, n - 1), b = r.int(0, n - 2); corridors.push([a, b < a ? b : b + 1]) }
  return { wards: n, corridors: r.shuffle(corridors.map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))) }
}
function twoRings(r, n) {
  const at = r.shuffle(upTo(n)), half = n >> 1, ring = (part) => part.map((x, i) => [x, part[(i + 1) % part.length]])
  return { wards: n, corridors: [...r.shuffle([...ring(at.slice(0, half)), ...ring(at.slice(half))].map(([a, b]) => (r.chance(0.5) ? [a, b] : [b, a]))), [at[0], at[half]]] }
}
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'oneWays',
    takes: {
      wards: { type: 'int', label: 'Wards', min: 2, max: 100000, most: 7 },
      corridors: { type: 'int[][]', label: 'Corridors', min: 0, max: 99999, least: 1, upTo: 120000, most: 10 },
    },
    gives: 'int[][]',
    valid({ wards, corridors }) {
      if (corridors.some((c) => c.length !== 2)) return 'Each corridor needs two wards, such as [0, 3].'
      for (const [a, b] of corridors) {
        if (a >= wards || b >= wards) return `There is no ward ${Math.max(a, b)}. With ${wards} wards the last one is ${wards - 1}.`
        if (a === b) return 'A corridor has to join two different wards.'
      }
    },
  },
  same(got, want, { wards, corridors }) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    if (!want.length) return true
    if (got.some((w, i) => !Array.isArray(w) || w.length !== 2 || !((w[0] === corridors[i][0] && w[1] === corridors[i][1]) || (w[0] === corridors[i][1] && w[1] === corridors[i][0])))) return false
    return found(wards, got).size === wards && found(wards, turn(got)).size === wards
  },
  examples: [
    { in: { wards: 7, corridors: [[0, 4], [2, 5], [4, 1], [0, 2], [5, 6], [4, 2], [3, 1], [5, 1], [6, 3]] }, out: [[0, 4], [5, 2], [4, 1], [2, 0], [6, 5], [2, 4], [1, 3], [5, 1], [3, 6]], why: 'Seven of them make a round trip: 0, 4, 1, 3, 6, 5, 2 and back to 0. It passes all wards, so the two others may lead any way.' },
    { in: { wards: 7, corridors: [[1, 0], [0, 2], [2, 1], [2, 5], [5, 3], [3, 6], [6, 4], [4, 5]] }, out: [], why: 'Between 2 and 5 there is one corridor only. Whichever way it leads, nobody comes back.' },
    { in: { wards: 3, corridors: [[1, 0], [0, 1], [1, 2], [2, 1]] }, out: [[1, 0], [0, 1], [1, 2], [2, 1]], why: 'There are always two corridors side by side, so one can lead there and the other one back.' },
  ],
  hidden: [
    { name: 'A single corridor', in: { wards: 2, corridors: [[0, 1]] }, breaks: 'Returning directions without a check. From one of the two wards nobody gets away.', catches: ['Never says that it is impossible'] },
    { name: 'A dead end at a ring', in: { wards: 5, corridors: [[3, 0], [0, 2], [2, 3], [4, 1], [1, 2], [2, 4], [1, 4]].slice(0, 5) }, breaks: 'Returning directions although ward 4 has only one corridor.', catches: ['Never says that it is impossible'] },
    { name: 'Two rings, no corridor between', in: { wards: 6, corridors: [[0, 3], [3, 5], [5, 0], [1, 2], [2, 4], [4, 1]] }, breaks: 'Looking only at the part of ward 0. Wards 1, 2 and 4 cannot be reached at all.', catches: ['Forgets wards in another part'] },
    { name: 'A ward without corridors', in: { wards: 4, corridors: [[2, 1], [1, 3], [3, 2]] }, breaks: 'Code that begins at ward 0 and takes at least one corridor there for granted. Here 0 is cut off from the ring of the others.', catches: ['Forgets wards in another part'] },
    { name: 'Two rings, one corridor between', in: { wards: 8, corridors: [[1, 6], [6, 0], [0, 7], [7, 1], [7, 2], [2, 5], [5, 3], [3, 4], [4, 2]] }, breaks: 'Looking only for wards with a single corridor. Each ward has at least two here, and yet it cannot be done.', catches: ['Looks only for dead ends', 'Never says that it is impossible'] },
    { name: 'Two rings that share a ward', in: { wards: 7, corridors: [[0, 1], [1, 4], [4, 6], [6, 0], [4, 2], [2, 3], [3, 5], [5, 4]] }, breaks: 'Saying no because all ways go through ward 4. Only a corridor can be too few, a ward can be passed in both directions.', catches: ['Says no when a ward holds two parts together'] },
    { name: 'Three corridors side by side', in: { wards: 4, corridors: [[2, 1], [1, 2], [2, 1], [0, 3], [3, 0], [1, 0], [0, 1]] }, breaks: 'Taking a second corridor to the same ward for the one you came by. It is the way back here.', catches: ['Takes corridors side by side for one'] },
    { name: 'Side by side, but apart', in: { wards: 4, corridors: [[0, 2], [2, 0], [1, 3], [3, 1]] }, breaks: 'Checking each corridor for a second way, and nothing else. Each one has a neighbour, but 0 and 1 never get to each other.', catches: ['Forgets wards in another part'] },
    { name: 'One ring of five', in: { wards: 5, corridors: [[0, 2], [4, 2], [4, 1], [3, 1], [0, 3]] }, breaks: 'Giving directions by a walk in rings around ward 0. Both sides of the ring then lead away from it.', catches: ['Gives directions by a walk in rings'] },
    { name: 'Middle size, by chance', size: 1000, make: (r, n) => ringAndMore(r, n, Math.floor(n * 1.2)), breaks: 'Trying all directions. With 1,200 corridors there are far too many.', catches: ['all-directions', 'Gives directions by a walk in rings'] },
    { name: 'Largest size, one ring', size: 100000, make: (r, n) => ringAndMore(r, n, n), breaks: 'A walk through the whole ring for each corridor. And a walk that calls itself, 100,000 calls deep.', catches: ['all-directions', 'one-corridor-after-the-other'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ringAndMore(r, n, Math.floor(n * 1.2)), breaks: 'Searching a way back for each corridor. It leads through thousands of wards almost every time.', catches: ['all-directions', 'one-corridor-after-the-other', 'Gives directions by a walk in rings'] },
    { name: 'Largest size, one weak corridor', size: 100000, make: (r, n) => twoRings(r, n), want: () => [], breaks: 'Two rings of 50,000 wards with one corridor between them. Every ward has two corridors or more, and yet it cannot be done.', catches: ['all-directions', 'one-corridor-after-the-other', 'Looks only for dead ends'] },
  ],
  random(r, n) {
    if (n) return ringAndMore(r, n, Math.floor(n * 1.2))
    const wards = r.int(2, 6), corridors = []
    for (let i = 1; i < wards; i++) if (!r.chance(0.1)) corridors.push([i, r.int(Math.max(0, i - 2), i - 1)])
    for (let k = r.int(0, 4); k > 0; k--) { const a = r.int(0, wards - 1), b = r.int(0, wards - 2); corridors.push([a, b < a ? b : b + 1]) }
    return { wards, corridors: corridors.length ? r.shuffle(corridors) : [[0, 1]] }
  },
  worst: (n) => ({ wards: n, corridors: upTo(n).map((i) => (i % 3 ? [i, (i + 1) % n] : [(i + 1) % n, i])) }),
  approaches: [{ code: { js: `
function oneWays(wards, corridors) {
  const near = Array.from({ length: wards }, () => []);
  corridors.forEach(([a, b], i) => {
    near[a].push([b, i]);
    near[b].push([a, i]);
  });
  const num = Array(wards).fill(-1), low = Array(wards).fill(0);
  const place = Array(wards).fill(0);
  const ways = Array(corridors.length).fill(null), stack = [0];
  let count = 1;
  num[0] = 0;                                     //@ begin
  while (stack.length > 0) {
    const x = stack[stack.length - 1];
    if (place[x] === near[x].length) {
      stack.pop();
      if (stack.length === 0) break;
      const up = stack[stack.length - 1];
      if (low[x] > num[up]) return [];            //@ back
      low[up] = Math.min(low[up], low[x]);        //@ back
      continue;
    }
    const [y, i] = near[x][place[x]++];
    if (ways[i] !== null) continue;
    ways[i] = [x, y];                             //@ direct
    if (num[y] < 0) {
      num[y] = low[y] = count++;                  //@ down
      stack.push(y);                              //@ down
    } else {
      low[x] = Math.min(low[x], num[y]);          //@ up
    }
  }
  return count === wards ? ways : [];             //@ end
}
` } }],
}
