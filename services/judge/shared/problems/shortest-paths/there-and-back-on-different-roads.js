// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 2], [2, 1, 1], [2, 6, 2], [0, 3, 3], [3, 2, 3], [1, 4, 4], [6, 4, 2], [5, 0, 7], [6, 5, 7]]
function strip(r, m, most) {
  const n = Math.min(40000, (m + 3) >> 1), roads = [...range(1, n).map((v) => [v - 1, v, r.int(0, most)]), ...range(2, n).map((v) => [v, v - 2, r.int(0, most)])]
  while (roads.length < m) { const a = r.int(0, n - 2); roads.push([a, a + 1, r.int(0, most)]) }
  return { n, roads: r.shuffle(roads) }
}
function doubled(r, m, most) {
  const n = Math.max(2, Math.min(40000, (m >> 1) + 1))
  return { n, roads: range(0, 2 * (n - 1)).map((i) => { const v = n - 2 - (i >> 1); return [v, v + 1, r.int(1, most)] }) }
}
export default {
  level: 'very hard',
  sections: ['advanced-graphs', 'greedy'],
  call: {
    name: 'shortestRound',
    takes: {
      n: { type: 'int', label: 'Places', min: 2, max: 40000, most: 7 },
      roads: { type: 'int[][]', label: 'Streets (two places, length)', min: 0, max: 1000000, least: 0, upTo: 80000, most: 10 },
    },
    gives: 'long',
    valid({ n, roads }) {
      for (const road of roads) {
        if (road.length !== 3) return 'Each street needs two places and a length, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no place ${Math.max(road[0], road[1])}. With ${n} places the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A street leads from place ${road[0]} to itself.`
      }
    },
  },
  examples: [
    { in: { n: 7, roads: FIRST }, out: 16, why: 'There over 0, 1, 4, 6 and back over 6, 2, 3, 0, each 8 long. The shortest way of all, 0, 1, 2, 6, has length 5. But with it only 6, 5, 0 with 14 is left for the way back, and that makes 19.' },
    { in: { n: 4, roads: [[1, 0, 2], [1, 2, 4], [2, 1, 1], [2, 3, 3], [3, 2, 0], [0, 1, 6]] }, out: 16, why: 'Both ways go over the places 1 and 2. That is allowed, as there are two streets each time. All six streets are needed: 2 + 4 + 1 + 3 + 0 + 6.' },
    { in: { n: 4, roads: [[0, 1, 3], [1, 2, 1], [2, 0, 2], [3, 1, 4]] }, out: -1, why: 'Only one street leads to the lake. It would have to be used there and back.' },
  ],
  hidden: [
    { name: 'Two streets, nothing else', in: { n: 2, roads: [[0, 1, 3], [1, 0, 5]] }, breaks: 'Closing all streets between two places after the first way. The second street is still free.', catches: ['Closes all streets between two places'] },
    { name: 'A single street', in: { n: 2, roads: [[1, 0, 4]] }, breaks: 'Going back through the same street. That is not allowed, so there is no round.', catches: ['Goes back the same way if nothing else is left'] },
    { name: 'No street at all', in: { n: 2, roads: [] }, breaks: 'Going wrong when the list is empty. Nobody gets to the lake.' },
    { name: 'The lake cannot be reached', in: { n: 5, roads: [[0, 1, 2], [1, 2, 3], [2, 0, 1], [3, 4, 2], [4, 3, 1]] }, breaks: 'Forgetting that there may be no way at all. The village has two parts here.' },
    { name: 'The first way blocks all others', in: { n: 6, roads: [[0, 1, 1], [1, 2, 1], [2, 5, 1], [0, 2, 4], [1, 5, 5]] }, breaks: 'Keeping the shortest way at any price. Then there is no second way, although a round of 11 exists.', catches: ['Keeps the shortest way and searches on the rest'] },
    { name: 'One street that everybody needs', in: { n: 6, roads: [[0, 1, 2], [1, 2, 3], [0, 2, 4], [2, 3, 1], [3, 4, 2], [4, 5, 2], [3, 5, 6]] }, breaks: 'Using the street from 2 to 3 twice. All ways go through it, so there is no round.', catches: ['Goes back the same way if nothing else is left'] },
    { name: 'Both ways meet at one place', in: { n: 5, roads: [[0, 1, 2], [1, 2, 2], [0, 2, 5], [2, 3, 1], [3, 4, 3], [4, 2, 2]] }, breaks: 'Forbidding places to be visited twice. Only the streets count, and both ways go over place 2.', catches: ['Visits no place twice'] },
    { name: 'Streets of length 0', in: { n: 5, roads: [[0, 1, 0], [1, 2, 0], [2, 4, 0], [0, 2, 3], [1, 3, 0], [3, 4, 2], [4, 0, 9]] }, breaks: 'Taking a length of 0 for “no street”. Here the best way there costs nothing.', catches: ['Keeps the shortest way and searches on the rest'] },
    { name: 'Two stretches are taken back', in: { n: 8, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 7, 1], [0, 2, 5], [1, 5, 2], [5, 4, 4], [3, 7, 6]] }, breaks: 'Forgetting that a street which is taken back gives its length back. Here this happens with two streets, in two places.', catches: ['Takes a street back for nothing', 'Keeps the shortest way and searches on the rest'] },
    { name: 'Middle size, by chance', size: 120, make: (r, m) => strip(r, m, 1000), breaks: 'Trying every way there. With 60 places there are already more than a billion of them.', catches: ['every-way-there', 'Keeps the shortest way and searches on the rest', 'Walks a street once in each direction'] },
    { name: 'Largest size, by chance', size: 80000, make: (r, m) => strip(r, m, 1000000), breaks: 'Adding up in 32 bits, or searching in rounds over all streets. The best way has more than 20,000 streets here.', catches: ['every-way-there', 'take-back-in-rounds', 'Adds up in 32 bits', 'Keeps the shortest way and searches on the rest', 'Takes a street back for nothing'] },
    { name: 'Largest size, one long line', size: 79998, make: (r, m) => doubled(r, m, 1000000), want: ({ roads }) => roads.reduce((sum, x) => sum + x[2], 0), breaks: 'Searching in rounds over all streets. The list begins at the lake, so each round gets only one place further.', catches: ['every-way-there', 'take-back-in-rounds', 'Adds up in 32 bits', 'Closes all streets between two places'] },
    { name: 'Largest size, the last street is alone', size: 79997, make: (r, m) => { const { n, roads } = doubled(r, m - 1, 1000); return n < 40000 ? { n: n + 1, roads: [[n, n - 1, 5], ...roads] } : { n, roads: roads.slice(1) } }, want: () => -1, breaks: 'Searching in rounds, and noticing only at the very end that there is no round. One single street leads to the lake.', catches: ['every-way-there', 'take-back-in-rounds', 'Goes back the same way if nothing else is left'] },
    { name: 'Largest size, all through the middle', size: 80000, make: (r, m) => { const n = Math.min(40000, (m >> 1) + 2); return { n, roads: r.shuffle([...range(1, n - 1).map((v) => [0, v, r.int(1, 1000000)]), ...range(1, n - 1).map((v) => [v, n - 1, r.int(1, 1000000)]), ...range(0, m - 2 * (n - 2)).map(() => [r.int(1, n - 2), 0, r.int(1, 1000000)])]) } }, breaks: 'Trying every way there. Nearly 40,000 ways lead over one place in between, and each of them needs a search of its own.', catches: ['every-way-there'] },
    { name: 'Longest round', size: 79998, make: (r, m) => { const { n, roads } = doubled(r, m, 1); return { n, roads: roads.map(([a, b]) => [b, a, 1000000]) } }, want: ({ roads }) => 1000000 * roads.length, breaks: 'Too small a number for infinity, or a sum in 32 bits. The round is 79,998,000,000 long.', catches: ['every-way-there', 'take-back-in-rounds', 'Adds up in 32 bits'] },
  ],
  random(r, n) {
    if (n) return strip(r, n, 1000000)
    const few = r.int(3, 6), pairs = range(0, few).flatMap((a) => range(0, few).flatMap((b) => (a === b ? [] : [[a, b]])))
    return { n: few, roads: r.shuffle(pairs).slice(0, r.int(few, 10)).map(([a, b]) => [a, b, r.int(0, 9)]) }
  },
  worst: (m) => ({ n: (m >> 1) + 1, roads: range(0, 2 * (m >> 1)).map((i) => { const v = (m >> 1) - 1 - (i >> 1); return [v, v + 1, 1 + (i * 7919) % 1000] }) }),
  approaches: [{ code: { js: `
// A small heap of pairs, the shortest length on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeShortest(heap) {
  const top = heap[0], last = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let kid; (kid = 2 * i + 1) < size; i = kid) {
    if (kid + 1 < size && heap[kid + 1][0] < heap[kid][0]) kid++;
    if (heap[kid][0] >= last[0]) break;
    heap[i] = heap[kid];
  }
  heap[i] = last;
  return top;
}

function search(n, out, to, lengths, height) {
  const far = Array(n).fill(Infinity), by = Array(n).fill(-1), heap = [[0, 0]];
  far[0] = 0;
  while (heap.length) {
    const [detour, a] = takeShortest(heap);
    if (detour > far[a]) continue;
    for (const j of out[a]) {
      if (lengths[j] === Infinity) continue;
      const b = to[j];
      const ahead = detour + height[a] + lengths[j] - height[b];   //@ detour
      if (ahead >= far[b]) continue;
      far[b] = ahead;
      by[b] = j;
      add(heap, [ahead, b]);
    }
  }
  return [far, by];
}

function shortestRound(n, roads) {
  const out = Array.from({ length: n }, () => []), to = [], lengths = [], goal = n - 1;
  for (const [a, b, length] of roads) {
    out[a].push(to.length);
    out[b].push(to.length + 1);
    to.push(b, a);
    lengths.push(length, length);
  }

  const [first, by] = search(n, out, to, lengths, Array(n).fill(0));   //@ first
  if (first[goal] === Infinity) return -1;           //@ none
  for (let v = goal; v !== 0; v = to[by[v] ^ 1]) {
    const j = by[v];
    lengths[j ^ 1] = -lengths[j];                    //@ turn
    lengths[j] = Infinity;                           //@ turn
  }
  const [more] = search(n, out, to, lengths, first);   //@ second
  if (more[goal] === Infinity) return -1;            //@ no
  return 2 * first[goal] + more[goal];               //@ end
}
` } }],
}
