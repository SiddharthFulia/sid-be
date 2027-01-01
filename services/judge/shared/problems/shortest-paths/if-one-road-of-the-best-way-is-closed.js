// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[1, 2, 2], [0, 3, 4], [2, 5, 4], [0, 1, 3], [3, 2, 5], [4, 1, 6], [4, 5, 3], [3, 4, 9]]
function valley(r, n, m, most) {
  const roads = range(1, n).map((v) => [v, Math.max(0, v - r.int(1, 3)), r.int(1, most)])
  while (roads.length < m) { const a = r.int(0, n - 2); roads.push([a, Math.min(n - 1, a + r.int(1, 4)), r.int(1, most)]) }
  return r.shuffle(roads)
}
export default {
  level: 'very hard',
  sections: ['heaps', 'offline-methods'],
  call: {
    name: 'lengthsWhenClosed',
    takes: {
      n: { type: 'int', label: 'Places', min: 1, max: 30000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (two places, length)', min: 0, max: 29999, least: 0, upTo: 60000, most: 9 },
      start: { type: 'int', label: 'Start', min: 0, max: 29999, most: 6 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 29999, most: 6 },
    },
    gives: 'int[]',
    valid({ n, roads, start, goal }) {
      if (start >= n || goal >= n) return `There is no place ${Math.max(start, goal)}. With ${n} places the last one is ${n - 1}.`
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two places and a length, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no place ${Math.max(road[0], road[1])}. With ${n} places the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from place ${road[0]} to itself.`
        if (road[2] < 1 || road[2] > 10000) return 'A road is 1 to 10,000 long.'
      }
    },
  },
  examples: [
    { in: { n: 6, roads: FIRST, start: 0, goal: 5 }, out: [12, 9, 12, 13, 9, 9, 9, 9], why: 'The best way is 0, 1, 2, 5 with 9. Without the road 0-1 it is 0, 3, 2, 5 with 13. Without 1-2 or 2-5 it is 0, 1, 4, 5 with 12. All other roads are not needed for the best way, so it stays 9.' },
    { in: { n: 4, roads: [[0, 1, 2], [1, 2, 5], [1, 2, 8], [2, 3, 1]], start: 3, goal: 0 }, out: [-1, 11, 8, -1], why: 'Two roads lead from 1 to 2. Without the shorter one the longer one serves: 1 + 8 + 2 = 11. Without the first or the last road there is no way.' },
    { in: { n: 4, roads: [[0, 1, 2], [1, 3, 2], [0, 2, 3], [2, 3, 1]], start: 0, goal: 3 }, out: [4, 4, 4, 4], why: 'Two ways are 4 long, and they share no road. Whatever is closed, one of them stays.' },
  ],
  hidden: [
    { name: 'A single place', in: { n: 1, roads: [], start: 0, goal: 0 }, breaks: 'Going wrong without any road. The list is empty.' },
    { name: 'The rest of the way', in: { n: 4, roads: [[0, 1, 3], [1, 2, 4], [2, 3, 5], [0, 1, 6], [3, 1, 11]], start: 0, goal: 3 }, breaks: 'Stopping at the end of the road that leads round. From there it is still some way to the goal.', catches: ['Forgets what is left behind the road'] },
    { name: 'Already there', in: { n: 3, roads: [[0, 1, 4], [1, 2, 3]], start: 1, goal: 1 }, breaks: 'Giving -1 although the truck need not move. Every entry is 0.' },
    { name: 'No way from the beginning', in: { n: 4, roads: [[0, 1, 2], [2, 3, 1]], start: 0, goal: 3 }, breaks: 'Forgetting that there may be no way even with all roads open.' },
    { name: 'Two roads between the same places', in: { n: 3, roads: [[0, 1, 2], [1, 0, 6], [1, 2, 1], [1, 2, 1]], start: 0, goal: 2 }, breaks: 'Closing all roads between two places. Only one entry of the list is closed.', catches: ['Closes all roads between two places'] },
    { name: 'Closed roads off the way', in: { n: 4, roads: [[2, 3, 1], [0, 2, 3], [3, 2, 1], [1, 0, 2], [0, 1, 5]], start: 1, goal: 3 }, breaks: 'Closing both roads between 2 and 3. One of them is not needed, and the other can take its place.', catches: ['Closes all roads between two places'] },
    { name: 'The way round lies apart', in: { n: 6, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 4, 3], [4, 5, 2], [5, 3, 3]], start: 0, goal: 3 }, breaks: 'Looking only at roads that join two places of the best way. The way round shares just its two ends with it.', catches: ['Skips roads that lie apart'] },
    { name: 'Two ways round, one after the other', in: { n: 5, roads: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 4, 2], [0, 2, 5], [2, 4, 9]], start: 0, goal: 4 }, breaks: 'Keeping the first way round for the whole line. It is back at place 2, and after that it is of no use.', catches: ['Never throws an old road away'] },
    { name: 'Back just before the gap', in: { n: 4, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 2, 4]], start: 0, goal: 3 }, breaks: 'Counting one piece too many. The road from 0 to 2 does not help if the last road is closed.', catches: ['Covers one piece too many'] },
    { name: 'Side places on both sides', in: { n: 7, roads: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [1, 4, 1], [2, 5, 1], [4, 5, 3], [0, 6, 4], [6, 4, 2]], start: 0, goal: 3 }, breaks: 'Reading the stretch off the lengths. What counts is where the shortest way to a side place leaves the line.', catches: ['Skips roads that lie apart'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Searching anew for each road. The best way has thousands of them.', catches: ['each-closed', 'Never throws an old road away'] },
    { name: 'Largest size, every road doubled', size: 60000, make: (r, m) => { const n = Math.min(30000, Math.max(3, Math.floor(m / 2))); return { n, roads: r.shuffle(range(0, m).map((i) => { const a = i % (n - 1), x = 1 + ((a * 37) % 5000); return i < n - 1 ? [a, a + 1, x] : [a + 1, a, x + r.int(0, 5000)] })), start: n - 1, goal: 0 } }, breaks: 'Closing both roads between two places. Then there would be no way at all.', catches: ['each-closed', 'Never throws an old road away'] },
    { name: 'Largest size, often no way round', size: 60000, make: (r, m) => { const n = Math.min(30000, Math.max(4, Math.floor(m / 2))), half = Math.floor(n / 2); return { n, roads: [...range(1, n).map((v) => [v - 1, v, r.int(1, 100)]), ...range(0, m - n + 1).map(() => { const a = r.int(0, half - 1); return [a, Math.min(half, a + r.int(1, 9)), r.int(500, 10000)] })].reverse(), start: 0, goal: n - 1 } }, breaks: 'Forgetting -1. In the second half of the line each road is the only one.', catches: ['each-closed', 'Says 0 if no way is left'] },
    { name: 'Largest size, over one place', size: 60000, make: (r, m) => { const n = Math.min(30000, Math.max(3, Math.floor(m / 2))); return { n, roads: range(0, m).map((i) => { const v = 1 + (Math.floor(i / 2) % (n - 2)); return i % 2 ? [v, n - 1, r.int(1, 10000)] : [0, v, r.int(1, 10000)] }), start: 0, goal: n - 1 } }, breaks: 'Losing the best offer among very many. Nearly all places lie between start and goal, and the best way has two roads.' },
    { name: 'Longest way round', size: 30000, make: (r, n) => ({ n, roads: range(0, n).map((v) => [v, (v + 1) % n, 10000]), start: n - 2, goal: n - 1 }), want: ({ n }) => range(0, n).map((v) => (v === n - 2 ? (n - 1) * 10000 : 10000)), breaks: 'Too small a number for infinity. On a ring the way round has 29,999 roads and is 299,990,000 long.' },
  ],
  random(r, n) {
    if (n) { const size = Math.min(30000, Math.max(3, Math.floor(n / 2))); return { n: size, roads: valley(r, size, n, 10000), start: 0, goal: size - 1 } }
    const few = r.int(4, 6), all = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(few, 8)), start = r.int(0, few - 1)
    return { n: few, roads: all.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)])), start, goal: (start + r.int(1, few - 1)) % few }
  },
  worst: (n) => ({ n, roads: [...range(1, n).map((v) => [v - 1, v, 1]), ...range(2, n).map((v) => [v - 2, v, 4 + (v % 3)])], start: 0, goal: n - 1 }),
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

function search(near, start) {
  const best = near.map(() => Infinity), by = near.map(() => -1);
  const order = [], heap = [[0, start]];
  best[start] = 0;
  while (heap.length) {
    const [length, a] = takeShortest(heap);
    if (length > best[a]) continue;
    order.push(a);
    for (const [b, more, i] of near[a]) {
      if (length + more >= best[b]) continue;
      best[b] = length + more;
      by[b] = i;
      add(heap, [best[b], b]);
    }
  }
  return [best, by, order];
}

function lengthsWhenClosed(n, roads, start, goal) {
  const near = Array.from({ length: n }, () => []);
  roads.forEach(([a, b, length], i) => {
    near[a].push([b, length, i]);
    near[b].push([a, length, i]);
  });
  const [ahead, by, order] = search(near, start);    //@ measure
  const [back] = search(near, goal);                 //@ measure
  if (ahead[goal] === Infinity) return roads.map(() => -1);    //@ none

  const across = (i, v) => roads[i][0] + roads[i][1] - v;      // the other end of road i
  const way = [], onWay = roads.map(() => false);    //@ marks
  for (let v = goal; v !== start; v = across(by[v], v)) {      //@ marks
    way.push(by[v]);
    onWay[by[v]] = true;
  }
  way.reverse();                                     //@ marks
  const leave = Array(n).fill(-1);                   //@ marks
  leave[start] = 0;                                  //@ marks
  let place = start;                                 //@ marks
  for (let at = 0; at < way.length; at++) {          //@ marks
    place = across(way[at], place);
    leave[place] = at + 1;
  }
  for (const v of order) {                           //@ marks
    if (leave[v] < 0) leave[v] = leave[across(by[v], v)];
  }

  const offers = way.map(() => []);
  roads.forEach(([x, y, length], i) => {
    const [a, b] = leave[x] < leave[y] ? [x, y] : [y, x];
    if (onWay[i] || leave[a] === leave[b]) return;
    offers[leave[a]].push([ahead[a] + length + back[b], leave[b]]);      //@ offer
  });

  const answer = roads.map(() => ahead[goal]), heap = [];
  way.forEach((i, at) => {
    for (const offer of offers[at]) add(heap, offer);          //@ walk
    while (heap.length && heap[0][1] <= at) {        //@ walk
      takeShortest(heap);                            //@ over
    }
    answer[i] = heap.length ? heap[0][0] : -1;       //@ lowest
  });
  return answer;                                     //@ end
}
` } }],
}
