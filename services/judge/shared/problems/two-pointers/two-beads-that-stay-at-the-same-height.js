// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const teeth = (n) => {
  const m = Math.floor(n / 4) - 1, k = Math.floor((n - 2 - 2 * m) / 2), left = range(0, k).flatMap((i) => [10000 - 2 * (k - i), 2 * (i + 1)]), right = range(0, m).flatMap((i) => [5030 + 30 * i, 2000 + 30 * i])
  return [0, ...left.slice(0, -1), 10000, ...right.reverse(), ...Array(n - 2 * k - 2 * m - 1).fill(0)]
}
export default {
  level: 'very hard',
  sections: ['graph-search'],
  call: {
    name: 'travelToMeet',
    takes: { heights: { type: 'int[]', label: 'Heights from left to right', min: 0, max: 10000, least: 2, upTo: 300, most: 9 } },
    gives: 'int',
    valid: ({ heights }) => (heights[0] || heights[heights.length - 1] ? 'The wire begins and ends at height 0.' : undefined),
  },
  examples: [
    { in: { heights: [0, 5, 3, 5, 1, 5, 0, 2, 0] }, out: 17, why: 'Up 2 and down 2, because the right one has to cross the small bump. Then up 5, down 2, up 2, and down 4 into the dip at height 1, where they meet.' },
    { in: { heights: [0, 3, 1, 4, 0] }, out: 8, why: 'Up 3, down 2 and up 3. The left one crosses its dip, the right one slides back and forth on its slope. They meet at the top.' },
    { in: { heights: [0, 2, 2, 0] }, out: 2, why: 'Both go up 2. The top is level, so they can slide towards each other without going up or down.' },
  ],
  hidden: [
    { name: 'A wire flat on the floor', in: { heights: [0, 0] }, breaks: 'Waiting for the first way up. There is none here, and on a level wire they meet without a single millimetre up or down.', catches: ['Stops where the wire is level'] },
    { name: 'Two tops of the same height', in: { heights: [0, 6, 2, 6, 0] }, breaks: 'Meeting only on the highest point. After 6 millimetres each is on a top, and the dip between them is 4 millimetres away.', catches: ['Meets only at the highest point', 'The longer way decides'] },
    { name: 'A level shoulder on one side', in: { heights: [0, 2, 2, 5, 0] }, breaks: 'Treating a level piece as an end. The left one slides along it while the right one waits at height 2.', catches: ['Stops where the wire is level'] },
    { name: 'Small bumps on both sides', in: { heights: [0, 2, 0, 6, 0, 3, 0] }, breaks: 'Never going back. At height 2 the left one is on its bump, and the right one has to go back down to the floor with it.', catches: ['Never goes back', 'The longer way decides'] },
    { name: 'More pieces, fewer millimetres', in: { heights: [0, 6, 2, 4, 0, 3, 6, 0] }, breaks: 'Counting the pieces of the way in place of its millimetres. The best way with 6 pieces takes 22 millimetres, one with 7 pieces only 16.', catches: ['Takes the way with the fewest pieces'] },
    { name: 'Dips of different depth', in: { heights: [0, 5, 3, 0, 4, 1, 5, 0] }, breaks: 'Counting pieces again. This time 6 pieces take 21 millimetres, and 7 pieces take 16.', catches: ['Takes the way with the fewest pieces'] },
    { name: 'One plain slope', in: { heights: [0, 3, 1, 5, 2, 7, 0] }, breaks: 'Looking only at pairs of corners. The right one has no corner before the top, it is always somewhere on its slope.', catches: ['Knows only pairs of corners'] },
    { name: 'Corners without a turn', in: { heights: [0, 1, 4, 6, 3, 2, 5, 0] }, breaks: 'Turning at every corner. At heights 1, 4 and 3 the wire goes on in the same direction, and no bead has to turn there.' },
    { name: 'Largest size, teeth on both sides', size: 300, make: 'worst', breaks: 'Going millimetre by millimetre. The shortest way has more than 68 million of them, because the left one needs the whole right side again for each of its teeth.', catches: ['one-millimetre-at-a-time', 'The longer way decides', 'Never goes back'] },
    { name: 'Largest size, the full height each time', size: 300, make: (r, n) => ({ heights: range(0, n).map((i) => (i % 2 && i < n - 1 ? 10000 : 0)) }), want: ({ heights }) => Math.floor((heights.length - 1) / 2) * 10000, breaks: 'Going millimetre by millimetre between height 0 and 10,000. At every height there are 298 places, and more than a hundred million pairs come before the meeting.', catches: ['one-millimetre-at-a-time'] },
    { name: 'Largest size, eleven different heights', size: 300, make: (r, n) => ({ heights: range(0, n).map((i) => (i === 0 || i === n - 1 ? 0 : 1000 * r.int(0, 10))) }), breaks: 'Going on from the oldest waiting pair. With so many equal heights there are many ways to a meeting, and the one with the fewest pieces is not the shortest here.', catches: ['one-millimetre-at-a-time', 'Takes the way with the fewest pieces', 'Stops where the wire is level'] },
    { name: 'Largest size, low bumps by chance', size: 300, make: 'random', breaks: 'Going only towards each other. With 300 heights by chance one bead has to turn back for the other again and again.', catches: ['Never goes back', 'Knows only pairs of corners'] },
  ],
  random: (r, n = r.int(2, 9)) => ({ heights: [0, ...r.ints(n - 2, 0, n > 9 ? 100 : 6), 0] }),
  worst: (n) => ({ heights: teeth(n) }),
  approaches: [{ code: { js: `
function travelToMeet(heights) {
  const h = heights.filter((x, i) => i === 0 || x !== heights[i - 1]);  //@ begin
  const width = 2 * h.length, least = Array(width * width).fill(Infinity);  //@ begin
  const waiting = [[0, 0, width - 2]];                      //@ begin
  least[width - 2] = 0;                                     //@ begin
  while (true) {
    const [travel, a, b] = take(waiting);                   //@ take
    if (a === b) return travel;                             //@ end
    if (travel > least[a * width + b]) continue;
    const now = a % 2 ? h[b / 2] : h[a / 2];                //@ look
    for (const c of ends(h, a)) {                           //@ look
      for (const d of ends(h, b)) {                         //@ look
        if (h[c] > now !== h[d] > now) continue;            //@ look
        const move = Math.min(Math.abs(h[c] - now), Math.abs(h[d] - now));  //@ look
        const goal = h[c] > now ? now + move : now - move;  //@ look
        const p = place(h, a, c, goal), q = place(h, b, d, goal);  //@ look
        if (travel + move < least[p * width + q]) {         //@ look
          least[p * width + q] = travel + move;             //@ wait
          add(waiting, [travel + move, p, q]);              //@ wait
        }
      }
    }
  }
}

function ends(h, p) {
  const i = p >> 1;
  if (p % 2) return [i, i + 1];
  return [i - 1, i + 1].filter((c) => c >= 0 && c < h.length);
}

function place(h, p, c, goal) {
  if (h[c] === goal) return 2 * c;
  return p % 2 ? p : (p >> 1) + c;
}

function add(heap, item) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1][0] > item[0]) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = item;
}

function take(heap) {
  const first = heap[0], item = heap.pop();
  if (heap.length === 0) return first;
  let i = 0;
  for (let c = 1; c < heap.length; c = 2 * i + 1) {
    if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
    if (heap[c][0] >= item[0]) break;
    heap[i] = heap[c];
    i = c;
  }
  heap[i] = item;
  return first;
}
` } }],
}
