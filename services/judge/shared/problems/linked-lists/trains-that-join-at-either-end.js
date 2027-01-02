// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['graph-search', 'design'],
  call: {
    name: 'longestTrain',
    takes: {
      n: { type: 'int', label: 'Wagons', min: 1, max: 200000, most: 8 },
      moves: { type: 'int[][]', label: 'Moves (a, x, b, y)', min: 0, max: 199999, least: 0, upTo: 200000, most: 10 },
    },
    gives: 'int[]',
    valid({ n, moves }) {
      if (moves.some((m) => m.length !== 4)) return 'Each move needs four numbers, such as [3, 0, 5, 1].'
      if (moves.some(([, x, , y]) => x > 1 || y > 1)) return 'The second and the fourth number of a move are 0 or 1.'
      const far = moves.flatMap(([a, , b]) => [a, b]).find((w) => w >= n)
      if (far !== undefined) return `There is no wagon ${far}. With ${n} wagons the last one is ${n - 1}.`
    },
  },
  examples: [
    { in: { n: 7, moves: [[3, 0, 5, 0], [1, 0, 6, 0], [5, 1, 6, 1], [0, 0, 4, 1], [5, 0, 2, 0], [6, 1, 1, 0]] }, out: [2, 1, 6, 5, 3], why: 'First come 3 5 and 1 6. Both are held at the larger end, which gives 1 6 5 3. Then 0 and 4 join. In the fifth move wagon 5 is in the middle of its train, and the smaller end of that train is 1, so 2 sticks there. The last move names two wagons of one train.' },
    { in: { n: 5, moves: [[4, 0, 1, 0], [3, 1, 0, 0]] }, out: [0, 3], why: 'Two trains have two wagons, 1 4 and 0 3. The second one begins with the smaller number.' },
    { in: { n: 3, moves: [] }, out: [0], why: 'Nothing is put together, so each train has one wagon.' },
  ],
  hidden: [
    { name: 'One wagon', in: { n: 1, moves: [] }, breaks: 'Asking for a neighbour that does not exist. The only wagon is the longest train.' },
    { name: 'Two wagons', in: { n: 2, moves: [[1, 0, 0, 1]] }, breaks: 'Returning the train from the wagon that was named first. It has to begin with the smaller end, 0.', catches: ['Keeps front and back instead of smaller and larger'] },
    { name: 'The same two again', in: { n: 3, moves: [[1, 0, 2, 0], [1, 0, 2, 1], [2, 1, 2, 1]] }, breaks: 'Joining a train with itself. That makes a ring without an end, or a train that seems twice as long.', catches: ['Joins a train with itself'] },
    { name: 'Front to front', in: { n: 4, moves: [[0, 0, 2, 0], [1, 0, 3, 0], [2, 0, 3, 0]] }, breaks: 'Hanging one train behind the other without looking at the ends. 0 and 1 meet, so the train is 2 0 1 3.', catches: ['Always puts the larger end to the smaller end'] },
    { name: 'A wagon from the middle', in: { n: 5, moves: [[2, 0, 3, 0], [3, 1, 4, 0], [0, 0, 3, 1]] }, breaks: 'Sticking to the wagon that was named. 3 is in the middle, and the larger end of its train is 4.', catches: ['Joins the wagons that are named'] },
    { name: 'The smallest number is not an end', in: { n: 4, moves: [[0, 0, 3, 0], [0, 0, 2, 0], [1, 0, 0, 0]] }, breaks: 'Keeping the smallest number of the train and not that of its ends. In 2 0 3 the smaller end is 2.', catches: ['Takes the smallest number of the train for its end'] },
    { name: 'Back to front after a turn', in: { n: 5, moves: [[3, 0, 4, 0], [1, 0, 2, 0], [3, 0, 2, 1], [0, 0, 3, 0]] }, breaks: 'Walking always to the neighbour that was noted last. In one half of this train that leads back again.', catches: ['Walks to the neighbour noted last'] },
    { name: 'Three trains of two', in: { n: 6, moves: [[5, 0, 1, 0], [4, 0, 0, 0], [3, 0, 2, 0]] }, breaks: 'Taking the last of several longest trains, or the one that was finished first. The one with the 0 is asked for.', catches: ['Takes the last of several longest trains', 'Keeps front and back instead of smaller and larger'] },
    { name: 'Largest size, turned at every move', size: 200000, make: 'worst', breaks: 'Copying the long train for each new wagon. And every move takes the other end of it, so it would have to be turned each time.', catches: ['join-the-copies', 'Takes the smallest number of the train for its end'] },
    { name: 'Largest size, halves that meet', size: 200000, make(r, n) {
      const moves = []
      for (let k = 1; k < n; k *= 2) for (let i = 0; i + k < n; i += 2 * k) moves.push([i + r.int(0, k - 1), r.int(0, 1), i + k + r.int(0, Math.min(k, n - i - k) - 1), r.int(0, 1)])
      return { n, moves }
    }, breaks: 'Any end that is mixed up, in 17 rounds in which trains of the same length meet with any of their ends.', catches: ['Joins the wagons that are named', 'Walks to the neighbour noted last'] },
    { name: 'Largest size, only pairs', size: 200000, make(r, n) {
      const order = r.shuffle(range(0, n))
      return { n, moves: range(0, n >> 1).map((i) => [order[2 * i], r.int(0, 1), order[2 * i + 1], r.int(0, 1)]) }
    }, want: ({ moves }) => moves.map(([a, , b]) => [a, b]).find((pair) => pair.includes(0))?.sort((a, b) => a - b), breaks: 'A tie that is decided by the order in which the trains came about. 100,000 trains have two wagons.', catches: ['Takes the last of several longest trains'] },
    { name: 'Largest size, two long rows of names', size: 200000, make(r, n) {
      const h = Math.floor(n * 0.33)
      return { n, moves: [...range(0, h).map((i) => [i, 1, i + 1, 0]), ...range(0, h).map((i) => [h + 2 + i, 0, h + 1 + i, 1]), ...range(2 * h, n).map(() => [0, 1, h + 1, 0])] }
    }, want: ({ moves }) => range(0, 2 * moves[moves.length - 1][2]), breaks: 'Going from name to name up to the top without ever shortening the way. It gets 66,000 names long, whichever top is hung below the other, and 68,000 moves walk along it.', catches: ['join-the-copies'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the ends of a train by walking, or copying it. Soon most wagons are in one single train, and half of the moves name two wagons of the same one.', catches: ['join-the-copies', 'Joins a train with itself'] },
  ],
  random(r, n = r.int(1, 8)) {
    const m = n > 8 ? n : r.int(0, n + 2)
    return { n, moves: r.list(m, () => [r.int(0, n - 1), r.int(0, 1), r.int(0, n - 1), r.int(0, 1)]) }
  },
  worst: (n) => ({ n, moves: range(1, n).map((w) => [w, 0, w - 1, 0]) }),
  approaches: [{ code: { js: `
function longestTrain(n, moves) {
  const parent = Array.from({ length: n }, (_, w) => w), size = Array(n).fill(1);   //@ begin
  const low = [...parent], high = [...parent];  //@ begin
  const near = Array(n).fill(-1), other = Array(n).fill(-1);   //@ begin
  function top(w) {
    while (parent[w] !== w) {
      parent[w] = parent[parent[w]];
      w = parent[w];
    }
    return w;
  }
  function note(w, neighbour) {
    if (near[w] === -1) near[w] = neighbour;
    else other[w] = neighbour;
  }
  for (const [a, x, b, y] of moves) {
    let p = top(a), q = top(b);                 //@ find
    if (p === q) continue;                      //@ same
    const [endA, freeA] = x ? [high[p], low[p]] : [low[p], high[p]];   //@ ends
    const [endB, freeB] = y ? [high[q], low[q]] : [low[q], high[q]];   //@ ends
    note(endA, endB);                           //@ note
    note(endB, endA);                           //@ note
    if (size[p] < size[q]) [p, q] = [q, p];
    parent[q] = p;                              //@ join
    size[p] += size[q];                         //@ join
    low[p] = Math.min(freeA, freeB);            //@ join
    high[p] = Math.max(freeA, freeB);           //@ join
  }

  let best = top(0);                            //@ pick
  for (let w = 0; w < n; w++) {
    if (parent[w] !== w || size[w] < size[best]) continue;
    if (size[w] > size[best] || low[w] < low[best]) best = w;
  }
  const train = [];                             //@ pick
  let before = -1, at = low[best];              //@ pick
  while (at !== -1) {
    train.push(at);                             //@ walk
    const after = near[at] !== before ? near[at] : other[at];   //@ walk
    before = at;                                //@ walk
    at = after;                                 //@ walk
  }
  return train;                                 //@ end
}
` } }],
}
