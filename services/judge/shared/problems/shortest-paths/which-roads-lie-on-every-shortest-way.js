// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[1, 2, 2], [4, 5, 2], [0, 3, 8], [3, 1, 4], [0, 1, 3], [2, 4, 5], [2, 5, 9], [3, 4, 3]]
function longTown(r, size, m) {
  const roads = range(1, size).map((v) => [Math.max(0, v - r.int(1, 4)), v, r.int(1, 5)])
  while (roads.length < m) { const a = r.int(0, size - 2); roads.push([a, Math.min(size - 1, a + r.int(1, 4)), r.int(1, 5)]) }
  return r.shuffle(roads)
}
export default {
  level: 'hard',
  sections: ['advanced-graphs'],
  call: {
    name: 'neededRoads',
    takes: {
      n: { type: 'int', label: 'Crossings', min: 1, max: 50000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (two crossings, length)', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 9 },
      start: { type: 'int', label: 'Start', min: 0, max: 49999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 49999 },
    },
    gives: 'int[]',
    valid({ n, roads, start, goal }) {
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two crossings and a length, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no crossing ${Math.max(road[0], road[1])}. With ${n} crossings the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from crossing ${road[0]} to itself.`
        if (road[2] < 1) return 'Each road is at least 1 long.'
      }
      if (start >= n || goal >= n) return `Start and goal are crossings, from 0 to ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 6, roads: FIRST, start: 0, goal: 5 }, out: [1, 4], why: 'The shortest ways are 0, 1, 2, 4, 5 and 0, 1, 3, 4, 5, both 12 long. They share the roads 0-1 and 4-5, which are at the places 4 and 1 of the list.' },
    { in: { n: 3, roads: [[0, 1, 4], [1, 2, 3], [1, 0, 4]], start: 2, goal: 0 }, out: [1], why: 'Two roads of the same length join 0 and 1, so either of them can be closed. The road between 1 and 2 is the only one there.' },
    { in: { n: 4, roads: [[0, 1, 2], [2, 3, 5]], start: 0, goal: 3 }, out: [], why: 'There is no way from 0 to 3, so closing a road makes nothing worse.' },
  ],
  hidden: [
    { name: 'Start and goal are the same', in: { n: 1, roads: [], start: 0, goal: 0 }, breaks: 'Taking it for granted that there is a road on the way. The drive is 0 long, and no closing changes that.' },
    { name: 'Two islands', in: { n: 5, roads: [[0, 1, 2], [1, 2, 2], [3, 4, 1]], start: 0, goal: 4 }, breaks: 'Comparing ∞ with ∞. There is no way, so the sums over all roads are endless, and they only seem to fit the best length.', catches: ['Compares endless with endless'] },
    { name: 'The same road twice', in: { n: 2, roads: [[0, 1, 5], [1, 0, 5]], start: 0, goal: 1 }, breaks: 'Looking at pairs of crossings instead of roads. Each way drives from 0 to 1, but no single road is needed.', catches: ['Takes double roads for one', 'Gives every road that lies on some shortest way'] },
    { name: 'The second road is longer', in: { n: 2, roads: [[0, 1, 6], [1, 0, 5]], start: 0, goal: 1 }, breaks: 'Believing that a double road is always a way out. Without the road at place 1 the drive is 6 long instead of 5.' },
    { name: 'One long road beside three short ones', in: { n: 4, roads: [[0, 1, 2], [0, 3, 6], [1, 2, 2], [2, 3, 2]], start: 0, goal: 3 }, breaks: 'Comparing each stretch with the one before it only. The long road covers all of them, also the last.', catches: ['Compares with the stretch before only'] },
    { name: 'A choice after the first road', in: { n: 5, roads: [[0, 1, 1], [1, 4, 5], [1, 2, 2], [2, 3, 1], [3, 4, 2]], start: 0, goal: 4 }, breaks: 'Forgetting the long road from 1 to 4 as soon as a shorter one has ended. Only the first road is needed.', catches: ['Compares with the stretch before only'] },
    { name: 'One after the other', in: { n: 4, roads: [[2, 3, 4], [1, 2, 1], [0, 1, 7]], start: 0, goal: 3 }, breaks: 'Counting stretches that only touch as overlapping. One road ends where the next begins, and all three are needed.', catches: ['Lets touching stretches overlap', 'Gives them in the order of the way'] },
    { name: 'Longer than 32 bits', in: { n: 4, roads: [[0, 1, 1000000000], [1, 2, 1000000000], [2, 3, 1000000000], [0, 3, 1000000000]], start: 0, goal: 3 }, breaks: 'Adding with 32 bits. The sum 3,000,000,000 turns into a negative number there and looks like the best way.', catches: ['Adds with 32 bits'] },
    { name: 'Three billion to the school', in: { n: 4, roads: [[2, 3, 1000000000], [0, 1, 1000000000], [1, 2, 1000000000]], start: 3, goal: 0 }, breaks: 'Adding with 32 bits. There is only one way, but its length does not fit in, so no road seems to belong to it.', catches: ['Adds with 32 bits'] },
    { name: 'A road is named the other way round', in: { n: 3, roads: [[1, 0, 2], [2, 1, 2], [0, 2, 9]], start: 0, goal: 2 }, breaks: 'Driving each road from its first crossing to its second only. Here the short way goes against both.', catches: ['Uses each road in one direction only'] },
    { name: 'Largest size, a short way', size: 100000, make: (r, m) => { const n = Math.min(50000, Math.max(4, m >> 1)); return { n, roads: [...range(1, n).map((v) => [v, 0, v === n - 1 ? 1000000 : r.int(1, 1000)]), ...range(0, m - n + 1).map(() => { const a = r.int(2, n - 1) % (n - 1); return [a, a ? a - 1 : 1, r.int(1, 1000)] })], start: 0, goal: n - 1 } }, want: ({ n }) => [n - 2], breaks: 'Driving each road from its first crossing to its second only. The one road to the goal is named from the far end.', catches: ['Uses each road in one direction only'] },
    { name: 'Largest size, the school is cut off', size: 100000, make: (r, m) => { const n = Math.min(50000, Math.max(4, m >> 1)); return { n, roads: longTown(r, n - 1, m), start: 0, goal: n - 1 } }, want: () => [], breaks: 'Comparing ∞ with ∞. No road leads to the last crossing, so all 100,000 roads would seem to fit.', catches: ['Compares endless with endless'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Closing each road of the way and searching again. The way has more than 10,000 roads.', catches: ['close-each', 'Lets touching stretches overlap'] },
    { name: 'Largest size, every second road doubled', size: 100000, make: (r, m) => { const n = Math.min(50000, (m >> 1) + 1); return { n, roads: range(0, m).map((i) => { const v = i < n - 1 ? n - 2 - i : 2 * ((i - n + 1) % (n >> 1)); return [v, v + 1, 1000000000] }), start: 0, goal: n - 1 } }, want: ({ n }) => range(0, n - 1).filter((i) => (n - 2 - i) % 2), breaks: 'Adding with 32 bits. The way has 49,999 roads of the largest length, and those with an even crossing at their beginning exist twice.', catches: ['close-each', 'Adds with 32 bits'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(50000, Math.max(3, n >> 1)); return { n: size, roads: longTown(r, size, n), start: 0, goal: size - 1 } }
    const few = r.int(3, 6), pairs = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(few - 1, 8)), start = r.int(0, few - 1)
    return { n: few, roads: pairs.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 4)] : [b, a, r.int(1, 4)])), start, goal: (start + r.int(1, few - 1)) % few }
  },
  worst: (n) => ({ n, roads: range(0, 2 * n).map((i) => (i < n - 1 ? [i, i + 1, 2] : [i % (n - 1), (i % (n - 1)) + 1, 3])), start: 0, goal: n - 1 }),
  approaches: [{ code: { js: `
// A small heap of pairs, the smallest first number on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeNearest(heap) {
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

function lengths(near, start) {
  const far = Array(near.length).fill(Infinity), heap = [[0, start]];
  far[start] = 0;
  while (heap.length) {
    const [d, a] = takeNearest(heap);
    if (d > far[a]) continue;
    for (const [b, length] of near[a]) {
      if (d + length >= far[b]) continue;
      far[b] = d + length;
      add(heap, [far[b], b]);
    }
  }
  return far;
}

function neededRoads(n, roads, start, goal) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, length] of roads) {
    near[a].push([b, length]);
    near[b].push([a, length]);
  }

  const there = lengths(near, start);                //@ there
  const best = there[goal];
  if (best === Infinity) return [];                  //@ none
  const back = lengths(near, goal);                  //@ back
  const spans = [];
  for (let [i, [a, b, length]] of roads.entries()) {
    if (there[a] > there[b]) [a, b] = [b, a];
    if (there[a] + length + back[b] === best) {      //@ test
      spans.push([there[a], there[b], i]);           //@ fits
    }
  }

  spans.sort((x, y) => x[0] - y[0]);                 //@ sort
  const needed = [];
  let reach = 0;
  for (const [k, [begin, end, i]] of spans.entries()) {
    const free = k + 1 === spans.length || spans[k + 1][0] >= end;     //@ sweep
    if (begin >= reach && free) needed.push(i);      //@ alone
    reach = Math.max(reach, end);                    //@ sweep
  }
  return needed.sort((x, y) => x - y);               //@ end
}
` } }],
}
