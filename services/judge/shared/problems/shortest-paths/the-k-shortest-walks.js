// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 2], [1, 2, 3], [0, 2, 6], [2, 4, 1], [1, 4, 5], [2, 1, 2], [4, 3, 2], [3, 4, 4]]
const anyTracks = (r, n, m, most) => range(0, m).map(() => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, most)] })
export default {
  level: 'very hard',
  sections: ['heaps', 'tree-techniques'],
  call: {
    name: 'shortestTrips',
    takes: {
      n: { type: 'int', label: 'Places', min: 2, max: 20000, most: 6 },
      tracks: { type: 'int[][]', label: 'Tracks (from, to, length)', min: 0, max: 1000000, least: 0, upTo: 100000, most: 9 },
      start: { type: 'int', label: 'Start', min: 0, max: 19999, most: 5 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 19999, most: 5 },
      k: { type: 'int', label: 'Trips wanted (k)', min: 1, max: 50000, most: 8 },
    },
    gives: 'long[]',
    valid({ n, tracks, start, goal }) {
      if (start >= n || goal >= n) return `There is no place ${Math.max(start, goal)}. With ${n} places the last one is ${n - 1}.`
      if (start === goal) return 'Start and goal are two different places.'
      for (const track of tracks) {
        if (track.length !== 3) return 'Each track needs two places and a length, such as [0, 2, 15].'
        if (track[0] >= n || track[1] >= n) return `There is no place ${Math.max(track[0], track[1])}. With ${n} places the last one is ${n - 1}.`
        if (track[0] === track[1]) return 'A track leads to another place, not back to its own.'
        if (track[2] < 1) return 'A track has a length of at least 1.'
      }
    },
  },
  examples: [
    { in: { n: 5, tracks: FIRST, start: 0, goal: 4, k: 7 }, out: [6, 7, 7, 11, 12, 12, 12], why: 'The shortest trip is 0, 1, 2, 4 with 6. Then come 0, 2, 4 and 0, 1, 4 with 7 each. With 11 the train goes 0, 1, 2, 1, 2, 4. One of the trips with 12 runs through the goal: 0, 1, 2, 4, 3, 4.' },
    { in: { n: 4, tracks: [[0, 1, 3], [0, 1, 5], [1, 3, 2], [0, 2, 1], [2, 3, 9]], start: 0, goal: 3, k: 6 }, out: [5, 7, 10], why: 'Two tracks lead from 0 to 1, so there are two trips over 1 and one over 2. No loop makes more of them.' },
    { in: { n: 3, tracks: [[0, 1, 2], [1, 0, 3], [2, 1, 4]], start: 0, goal: 2, k: 3 }, out: [], why: 'No track leads to place 2.' },
  ],
  hidden: [
    { name: 'No track at all', in: { n: 2, tracks: [], start: 1, goal: 0, k: 1 }, breaks: 'Giving back a length although the train cannot leave place 1. The list is empty.' },
    { name: 'To and fro', in: { n: 2, tracks: [[0, 1, 4], [1, 0, 3]], start: 0, goal: 1, k: 4 }, breaks: 'Coming to each place only once. Every further trip runs the loop once more.', catches: ['Ends at the goal at once'] },
    { name: 'Two tracks of the same length', in: { n: 3, tracks: [[0, 1, 3], [0, 1, 3], [1, 2, 1]], start: 0, goal: 2, k: 5 }, breaks: 'Comparing trips by their places. The two tracks look alike, but they make two trips.', catches: ['Keeps one track between two places', 'Counts equal lengths once'] },
    { name: 'The goal in the middle', in: { n: 3, tracks: [[0, 1, 2], [1, 2, 3], [2, 1, 4]], start: 0, goal: 1, k: 3 }, breaks: 'Ending each trip where it meets the goal for the first time. It may go on to place 2 and return.', catches: ['Ends at the goal at once'] },
    { name: 'Two detours in one trip', in: { n: 3, tracks: [[0, 1, 1], [0, 1, 4], [1, 2, 1], [1, 2, 6]], start: 0, goal: 2, k: 4 }, breaks: 'Leaving the shortest way only once. The fourth trip takes the longer track both times.', catches: ['Takes one detour at most'] },
    { name: 'Only a single trip', in: { n: 3, tracks: [[0, 1, 5], [2, 0, 1]], start: 0, goal: 1, k: 8 }, breaks: 'Filling up the list to k numbers. There is one trip, so the list has one number.', catches: ['Fills the list up with -1'] },
    { name: 'A loop without a way out', in: { n: 5, tracks: [[0, 1, 2], [0, 2, 1], [1, 3, 2], [2, 4, 1], [4, 2, 1]], start: 0, goal: 3, k: 4 }, breaks: 'Turning off to where no way leads to the goal. From 2 and 4 the train never arrives.' },
    { name: 'The same detour from two places', in: { n: 4, tracks: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 3, 9], [1, 3, 4], [3, 2, 2]], start: 1, goal: 3, k: 6 }, breaks: 'Changing a heap that other places use as well. Place 1 then knows a detour that starts at place 0.', catches: ['Changes shared heaps'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Taking each place up to k times. A few dozen trips are found while hundreds of thousands of visits go by.', catches: ['k-times', 'Changes shared heaps'] },
    { name: 'Largest size, all in a row', size: 100000, make: (r, m) => { const n = Math.min(20000, Math.max(3, Math.floor(m / 5))); return { n, tracks: [...range(0, n - 1).map((a) => [a, a + 1, r.int(1, 1000000)]), ...range(0, m - n + 1).map(() => { const a = r.int(0, n - 2); return [a, Math.min(n - 1, a + r.int(1, 3)), r.int(1, 1000000)] })].reverse(), start: 0, goal: n - 1, k: Math.min(50000, m) } }, breaks: 'Copying a whole heap for each place. A detour near the goal belongs to the heaps of almost all places.', catches: ['k-times', 'Takes one detour at most'] },
    { name: 'Largest size, side by side', size: 100000, make: (r, m) => ({ n: 2, tracks: r.list(m, () => [0, 1, r.int(1, 1000000)]), start: 0, goal: 1, k: Math.min(50000, Math.max(1, Math.floor(m / 2))) }), want: ({ tracks, k }) => tracks.map((x) => x[2]).sort((a, b) => a - b).slice(0, k), breaks: 'Keeping one track between two places. All tracks join the same two, and each one is a trip.', catches: ['Keeps one track between two places'] },
    { name: 'Largest size, the goal is cut off', size: 100000, make: (r, m) => { const n = Math.min(20000, Math.max(4, Math.floor(m / 5))); return { n, tracks: anyTracks(r, n - 1, m, 1000000), start: 0, goal: n - 1, k: Math.min(50000, m) } }, want: () => [], breaks: 'Searching on for trips that do not exist. No track leads to the goal, but there are loops without end.', catches: ['k-times'] },
    { name: 'Longest trips', size: 20000, make: (r, n) => ({ n, tracks: range(0, n).map((a) => [a, (a + 1) % n, 1000000]), start: n - 1, goal: n - 2, k: Math.min(50000, 3 * n) }), want: ({ n, k }) => range(0, k).map((i) => (n - 1 + i * n) * 1000000), breaks: 'Sums in 32 bits. Each further trip goes round a ring of 20,000,000,000 once more.', catches: ['k-times', 'Counts in 32 bits'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(20000, Math.max(3, Math.floor(n / 5))), start = r.int(0, size - 1); return { n: size, tracks: anyTracks(r, size, n, 1000000), start, goal: (start + r.int(1, size - 1)) % size, k: Math.min(50000, n) } }
    const few = r.int(3, 5), start = r.int(0, few - 1), goal = (start + r.int(1, few - 1)) % few, count = new Map(), tracks = [[start, goal, r.int(3, 9)], ...anyTracks(r, few, r.int(4, 8), 6)].filter(([a, b]) => { const key = Math.min(a, b) * few + Math.max(a, b); count.set(key, (count.get(key) ?? 0) + 1); return count.get(key) < 3 })
    return { n: few, tracks: r.shuffle(tracks), start, goal, k: r.int(3, 8) }
  },
  worst: (n) => ({ n: n + 1, tracks: range(0, n).flatMap((a) => [[a, a + 1, 2 + (a % 3)], [a + 1, a, 3 + (a % 2)]]), start: 0, goal: n, k: n }),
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

// One heap out of two, and the old ones stay as they are
function join(a, b) {
  if (!a || !b) return a || b;
  if (b.more < a.more) [a, b] = [b, a];
  let left = a.left, right = join(a.right, b);
  if (!left || left.depth < right.depth) [left, right] = [right, left];
  return { more: a.more, to: a.to, left, right, depth: right ? right.depth + 1 : 1 };
}

function shortestTrips(n, tracks, start, goal, k) {
  const out = Array.from({ length: n }, () => []);
  const into = Array.from({ length: n }, () => []);
  tracks.forEach(([a, b], i) => { out[a].push(i); into[b].push(i); });

  const rest = Array(n).fill(Infinity), first = Array(n).fill(-1);       //@ measure
  const order = [], heap = [[0, goal]];              //@ measure
  rest[goal] = 0;                                    //@ measure
  while (heap.length) {                              //@ measure
    const [left, b] = takeShortest(heap);
    if (left > rest[b]) continue;
    order.push(b);
    for (const i of into[b]) {
      const [a, , length] = tracks[i];
      if (left + length >= rest[a]) continue;
      rest[a] = left + length;
      first[a] = i;
      add(heap, [rest[a], a]);
    }
  }
  if (rest[start] === Infinity) return [];           //@ none

  const detours = Array(n).fill(null);
  for (const v of order) {
    if (v !== goal) detours[v] = detours[tracks[first[v]][1]];           //@ inherit
    for (const i of out[v]) {                        //@ look
      const [, to, length] = tracks[i];
      if (i === first[v] || rest[to] === Infinity) continue;
      const more = length + rest[to] - rest[v];      //@ own
      detours[v] = join(detours[v], { more, to, left: null, right: null, depth: 1 });        //@ own
    }
  }

  const answer = [rest[start]], waiting = [];        //@ first
  const wait = (length, node) => {
    if (node) add(waiting, [length + node.more, node]);
  };
  wait(rest[start], detours[start]);                 //@ first
  while (waiting.length && answer.length < k) {
    const [length, node] = takeShortest(waiting);    //@ take
    answer.push(length);                             //@ take
    wait(length - node.more, node.left);             //@ take
    wait(length - node.more, node.right);            //@ take
    wait(length, detours[node.to]);                  //@ take
  }
  return answer;                                     //@ end
}
` } }],
}
