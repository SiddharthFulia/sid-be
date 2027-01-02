// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const lastOneWins = ({ events }) => { let near = -1; return events.flatMap(([kind, v]) => { if (kind) near = v; return kind ? [] : [near] }) }
const places = (r, n, on, events) => ({ road: range(0, n).map((i) => (i ? on(i) : -1)), events })
export default {
  level: 'very hard',
  sections: ['design', 'offline-methods'],
  call: {
    name: 'nearestBookcase',
    takes: {
      road: { type: 'int[]', label: 'Road to village', min: -1, max: 49998, least: 1, upTo: 50000, most: 9 },
      events: { type: 'int[][]', label: 'Events: 1 or 0, and the village', min: 0, max: 49999, least: 1, upTo: 50000, most: 7 },
    },
    gives: 'int[]',
    valid({ road, events }) {
      const n = road.length
      if (road[0] !== -1) return 'Village 0 has no road of its own, so its entry is -1.'
      const odd = road.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The road from village ${odd} has to lead to one with a smaller number, 0 to ${odd - 1}.`
      if (events.some((e) => e.length !== 2)) return 'Each event needs two numbers: 1 or 0, and the village.'
      if (events.some((e) => e[0] > 1)) return 'Events: 1 is a new bookcase, 0 is a question.'
      return events.some((e) => e[1] >= n) ? `Events: the last village is number ${n - 1}.` : undefined
    },
  },
  examples: [
    { in: { road: [-1, 0, 1, 2, 2, 0, 5, 5], events: [[0, 4], [1, 3], [0, 6], [1, 7], [0, 0], [0, 3]] }, out: [-1, 5, 2, 0], why: 'At the first question there is no bookcase yet. Then one stands in village 3, and from 6 it is 5 roads: over 5, 0, 1 and 2. After the one in village 7, it is only 2 roads from village 0. Village 3 still has its own.' },
    { in: { road: [-1, 0, 1, 2, 3], events: [[1, 4], [0, 1], [1, 0], [0, 1], [0, 2], [0, 3]] }, out: [3, 1, 2, 1], why: 'Five villages in a row. At first the only bookcase is at the end. With the second one in village 0 the two in front are nearer to that, village 2 has 2 roads to both, and village 3 stays with the old one.' },
  ],
  hidden: [
    { name: 'A single village', in: { road: [-1], events: [[0, 0], [1, 0], [0, 0]] }, breaks: 'Giving 0 when nothing has been put up. Without a bookcase the answer is -1, also for the only village.', catches: ['Says 0 as long as there is no bookcase'] },
    { name: 'Nothing but a question', in: { road: [-1, 0], events: [[0, 1]] }, breaks: 'Handing out the large number that stands for “none yet”. Without any bookcase the answer is -1.', catches: ['Says 0 as long as there is no bookcase'] },
    { name: 'The new one is farther away', in: { road: [-1, 0, 1, 2, 3, 4], events: [[1, 2], [1, 5], [0, 1], [0, 4]] }, breaks: 'Remembering only the last bookcase. From village 1 the older one is nearer.', catches: ['Asks only for the last bookcase'] },
    { name: 'The new one is nearer', in: { road: [-1, 0, 0, 2, 3], events: [[1, 1], [0, 4], [1, 2], [0, 4], [0, 1]] }, breaks: 'Keeping the first bookcase as the answer. After the second event village 4 has one nearer.', catches: ['Asks only for the first bookcase'] },
    { name: 'On another branch', in: { road: [-1, 0, 0, 0], events: [[1, 3], [0, 1], [0, 2]] }, breaks: 'Looking only on the way to village 0 and beyond the own village. The bookcase stands on a side branch.', catches: ['Looks only towards village 0 and beyond'] },
    { name: 'Same height, far apart', in: { road: [-1, 0, 0, 1, 2], events: [[1, 3], [0, 4], [0, 2]] }, breaks: 'Subtracting the distances to village 0. They are the same for 3 and 4, but 4 roads lie between them.', catches: ['Subtracts the distances to village 0'] },
    { name: 'Nine in a row', in: { road: [-1, 0, 1, 2, 3, 4, 5, 6, 7], events: [[1, 8], [0, 0], [0, 5], [1, 1], [0, 4]] }, breaks: 'Counting the steps in the tree of middles instead of the roads. One step there can be several roads.', catches: ['Counts steps from middle to middle'] },
    { name: 'Three hundred by chance', size: 300, make: (r, n) => places(r, n, (i) => r.int(Math.max(0, i - 4), i - 1), range(0, n).map(() => [r.chance(0.1) ? 1 : 0, r.int(0, n - 1)])), breaks: 'A distance that belongs to another middle, or a middle that is left out on the way up.', catches: ['Counts steps from middle to middle', 'Looks only towards village 0 and beyond', 'Asks only for the last bookcase'] },
    { name: 'Largest size, one long row', size: 50000, make: (r, n) => places(r, n, (i) => i - 1, range(0, n).map((i) => (i ? [0, r.int(n >> 1, n - 1)] : [1, 0]))), want: ({ events }) => events.slice(1).map(([, v]) => v), breaks: 'Searching village by village. The only bookcase stands at the beginning, and every question comes from the far half.', catches: ['ring-by-ring'] },
    { name: 'Largest size, a row with a bush', size: 50000, make: (r, n) => places(r, n, (i) => Math.min(i - 1, n >> 1), range(0, n).map((i) => (i ? [0, r.int((n >> 1) + 1, n - 1)] : [1, 0]))), want: ({ road, events }) => events.slice(1).map(([, v]) => road[v] + 1), breaks: 'Going through the whole bush for every question, and then down the long row as well.', catches: ['ring-by-ring'] },
    { name: 'Largest size, all around one', size: 50000, make: (r, n) => places(r, n, () => 0, range(0, n).map((i) => [i % 10 ? 0 : 1, r.int(1, n - 1)])), breaks: 'Looking at all villages around the one in the middle for each question. Or cutting at one that is not the middle: the parts stay large.', catches: ['ring-by-ring'] },
    { name: 'Largest size, nearer step by step', size: 50000, make: (r, n) => places(r, n, (i) => i - 1, range(0, n).map((i) => (i % 500 === 499 || i === n - 1 ? [0, 0] : [1, n - 1 - i]))), want: lastOneWins, breaks: 'Correcting the distance of every village after each new bookcase. Here each one is nearer for all villages before it.' },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => places(r, n, (i) => r.int(Math.max(0, i - 50), i - 1), range(0, n).map(() => [r.chance(0.5) ? 1 : 0, r.int(0, n - 1)])), breaks: 'Comparing each question with all bookcases that are there. In the end there are about 20,000.', catches: ['Counts steps from middle to middle'] },
  ],
  random(r, n = r.int(1, 9)) {
    const near = r.chance(0.5), share = r.pick([0.2, 0.5])
    return places(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), range(0, n > 9 ? n : r.int(2, 7)).map(() => [r.chance(share) ? 1 : 0, r.int(0, n - 1)]))
  },
  worst: (n) => ({ road: range(-1, n - 1), events: range(0, n).map((i) => (i ? [0, n - 1 - (i % 3)] : [1, 0])) }),
  approaches: [{ code: { js: `
function nearestBookcase(road, events) {
  const n = road.length, links = road.map(() => []);
  for (let v = 1; v < n; v++) {
    links[v].push(road[v]);
    links[road[v]].push(v);
  }
  const ladder = road.map(() => []), far = road.map(() => []);
  const gone = road.map(() => false), back = road.map(() => -1), size = road.map(() => 1);
  const parts = [0];
  while (parts.length > 0) {
    const start = parts.pop();
    back[start] = -1;
    const order = [start];
    for (const v of order) {
      size[v] = 1;
      for (const w of links[v]) {
        if (w === back[v] || gone[w]) continue;
        back[w] = v;
        order.push(w);
      }
    }
    let i = order.length - 1;
    while (2 * size[order[i]] < order.length) {
      size[back[order[i]]] += size[order[i]];
      i--;
    }
    const middle = order[i];                      //@ cut
    back[middle] = -1;
    let ring = [middle], steps = 0;
    while (ring.length > 0) {
      const further = [];
      for (const v of ring) {
        ladder[v].push(middle);
        far[v].push(steps);
        for (const w of links[v]) {
          if (w === back[v] || gone[w]) continue;
          back[w] = v;
          further.push(w);
        }
      }
      ring = further;
      steps++;
    }
    gone[middle] = true;                          //@ cut
    for (const w of links[middle]) {
      if (!gone[w]) parts.push(w);
    }
  }
  const nearest = road.map(() => n), answers = [];
  for (const [kind, v] of events) {
    if (kind === 1) {
      ladder[v].forEach((m, j) => {
        nearest[m] = Math.min(nearest[m], far[v][j]); //@ put
      });
    } else {
      let best = n;
      ladder[v].forEach((m, j) => {
        best = Math.min(best, far[v][j] + nearest[m]); //@ ask
      });
      answers.push(best < n ? best : -1);         //@ answer
    }
  }
  return answers;                                 //@ end
}
` } }],
}
