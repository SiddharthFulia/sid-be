// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting', 'arrays'],
  call: {
    name: 'bestStops',
    takes: {
      points: { type: 'int[]', label: 'Points along the route', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 },
      k: { type: 'int', label: 'Number of stops', min: 1, max: 200000, most: 8 },
    },
    gives: 'int[]',
    valid: ({ points, k }) => (k > points.length ? `There are only ${points.length} sights on the route.` : undefined),
  },
  examples: [
    { in: { points: [3, 8, -2, 8, 5, 3, 9], k: 5 }, out: [3, 8, 8, 5, 9], why: 'The best are 9, 8, 8 and 5. For the last stop there are two sights with 3 points, and the first one on the route is taken. The bus comes to it before all others.' },
    { in: { points: [5, 12, 5], k: 2 }, out: [5, 12], why: 'The 12 and one of the two 5s. It is the first 5, so it stands in front of the 12.' },
    { in: { points: [-4, 6, -1], k: 2 }, out: [6, -1], why: 'There have to be two stops, so one with negative points is among them. The -1 costs less than the -4.' },
  ],
  hidden: [
    { name: 'One sight', in: { points: [-7], k: 1 }, breaks: 'Leaving out a sight because its points are negative. There has to be one stop.', catches: ['Leaves out negative points'] },
    { name: 'Every sight', in: { points: [2, 9, -4, 7], k: 4 }, breaks: 'Sorting by points. All four are stops, and the route stays as it is.', catches: ['Returns them sorted by points', 'Leaves out negative points'] },
    { name: 'The best one comes last', in: { points: [4, 4, 9], k: 2 }, breaks: 'Walking along and stopping wherever there are at least 4 points. Then both stops are used up before the 9.', catches: ['Stops at the first k that reach the limit'] },
    { name: 'Three equal ones for one place', in: { points: [10, 6, 6, 6], k: 2 }, breaks: 'Taking everything that has as many points as the last one. That would be four stops.', catches: ['Takes all that have as many points as the last one'] },
    { name: 'Equal points before and behind', in: { points: [1, 20, 1, 30, 1], k: 3 }, breaks: 'Taking the last of equal sights. The first 1 counts, so it stands in front.', catches: ['Takes the later one of equal sights'] },
    { name: 'The same points in two places', in: { points: [5, 7, 5], k: 3 }, breaks: 'Looking up the place of a number in the list. For both 5s that finds the first one.', catches: ['Finds equal sights at the same place'] },
    { name: 'Good ones far apart', in: { points: [50, 1, 2, 1, 60], k: 2 }, breaks: 'Believing that the stops have to lie next to each other.', catches: ['Takes k neighbours'] },
    { name: 'Nothing but disappointments', in: { points: [-3, -9, -1, -9, -5], k: 3 }, breaks: 'Comparing the amounts without the minus. The best three are -1, -3 and -5.', catches: ['Leaves out negative points', 'Returns them sorted by points'] },
    { name: 'Most and fewest points', in: { points: [-10000, 10000, 0, -10000], k: 3 }, breaks: 'A start value that is not small enough. One of the two sights with -10,000 points has to be taken.', catches: ['Takes the later one of equal sights', 'Takes all that have as many points as the last one'] },
    { name: 'Largest size, half of them', size: 200000, make: (r, n) => ({ points: r.ints(n, -10000, 10000), k: Math.max(1, n >> 1) }), breaks: 'Going through the whole route for each stop. That makes 20 billion looks.', catches: ['search-k-times', 'Returns them sorted by points'] },
    { name: 'Largest size, all equally good', size: 200000, make: (r, n) => ({ points: range(0, n).map((i) => (i < n - 10 ? 0 : 1)), k: n - Math.min(20, n >> 1) }), want: ({ points, k }) => [...Array(k - 10).fill(0), ...Array(10).fill(1)], breaks: 'Equal points treated in a wrong way. Nearly all have 0 points, and the only better ones are at the very end.', catches: ['search-k-times', 'Takes all that have as many points as the last one', 'Stops at the first k that reach the limit'] },
    { name: 'Largest size, only ten stops', size: 200000, make: (r, n) => ({ points: r.ints(n, -10000, 10000), k: Math.min(10, n) }), breaks: 'Keeping the wrong ten. The one that is thrown out has to be the worst, not the best.', catches: ['Throws out the best in place of the worst', 'Takes k neighbours'] },
    { name: 'Largest size, better and better', size: 200000, make: (r, n) => ({ points: range(0, n).map((i) => Math.floor((i * 20000) / (n - 1)) - 10000), k: Math.max(1, n >> 1) }), want: ({ points, k }) => points.slice(points.length - k), breaks: 'Searching for each stop anew. Each sight is at least as good as all before it, so every one has to come in.', catches: ['search-k-times', 'Throws out the best in place of the worst'] },
  ],
  random(r, n) {
    if (n) return { points: r.ints(n, -10000, 10000), k: Math.max(1, n >> 1) }
    const many = r.int(1, 8), high = r.pick([3, 9, 40])
    return { points: r.ints(many, -high, high), k: r.int(1, many) }
  },
  worst: (n) => ({ points: range(0, n).map((i) => Math.floor((i * 20000) / n) - 10000), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function bestStops(points, k) {
  const heap = [];                                       //@ first
  for (let i = 0; i < k; i++) heap.push(i);              //@ first
  for (let i = (k >> 1) - 1; i >= 0; i--) sink(i);       //@ first
  for (let i = k; i < points.length; i++) {
    if (points[i] > points[heap[0]]) {                   //@ look
      heap[0] = i;                                       //@ swap
      sink(0);                                           //@ swap
    }
  }
  heap.sort((a, b) => a - b);                            //@ back
  return heap.map((i) => points[i]);                     //@ back

  function worse(a, b) {
    return points[a] < points[b] || (points[a] === points[b] && a > b);
  }
  function sink(i) {
    const place = heap[i];
    while (2 * i + 1 < k) {
      let child = 2 * i + 1;
      if (child + 1 < k && worse(heap[child + 1], heap[child])) child++;
      if (worse(place, heap[child])) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = place;
  }
}
` } }],
}
