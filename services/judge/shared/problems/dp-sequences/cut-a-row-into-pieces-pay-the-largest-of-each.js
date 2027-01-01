// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['sliding-window', 'heaps'],
  call: {
    name: 'cheapestRides',
    takes: {
      weights: { type: 'int[]', label: 'Weights of the crates', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 },
      limit: { type: 'long', label: 'Most that one ride can carry', min: 1, max: 100000000000 },
    },
    gives: 'long',
  },
  examples: [
    { in: { weights: [4, 8, 7, 1, 6, 4, 5], limit: 15 }, out: 19, why: 'Four rides: 4 alone, then 8 and 7, then 1 alone, then 6, 4, 5. They cost 4 + 8 + 1 + 6. Three rides would do, but the cheapest plan with three costs 20.' },
    { in: { weights: [2, 9, 4, 1], limit: 20 }, out: 9, why: 'All four weigh 16 together, so one ride is enough. It costs as much as the 9.' },
    { in: { weights: [6, 8, 3], limit: 7 }, out: -1, why: 'The crate of 8 never gets up.' },
  ],
  hidden: [
    { name: 'One crate', in: { weights: [5], limit: 5 }, breaks: 'Asking for less than the limit. A crate that weighs exactly as much may go up.', catches: ['Stays below the limit'] },
    { name: 'One is too heavy', in: { weights: [4, 9, 2], limit: 8 }, breaks: 'Leaving out the crate that does not fit and adding up the rest. If one stays down, the answer is -1.', catches: ['Skips a crate that is too heavy'] },
    { name: 'Only the light one fits', in: { weights: [1, 2], limit: 1 }, breaks: 'Returning the price of the crates that got up. One of them stays down, so there is no price at all.', catches: ['Skips a crate that is too heavy'] },
    { name: 'Full to the kilogram', in: { weights: [7, 9], limit: 16 }, breaks: 'A comparison that is one too strict. 7 + 9 = 16 is allowed, and one ride for 9 is enough.', catches: ['Stays below the limit'] },
    { name: 'The third one waits', in: { weights: [5, 3, 7, 8], limit: 22 }, breaks: 'Filling up the rides from the front. The 7 would fit into the first one and make it dearer, and the ride with the 8 is paid anyway.', catches: ['Fills up each ride'] },
    { name: 'The same from behind', in: { weights: [8, 7, 3, 5], limit: 22 }, breaks: 'Making the last ride as long as possible. With the 7 in it costs 7, without it 5.', catches: ['Makes the last ride as long as possible'] },
    { name: 'A heavier one comes', in: { weights: [3, 1, 8, 7], limit: 22 }, breaks: 'Keeping the offer of a crate that a later one outweighs. The 1 is the heaviest of no ride that goes on to the 8.', catches: ['Keeps the offers of outweighed crates'] },
    { name: 'The ride gets too heavy', in: { weights: [7, 8, 7, 5], limit: 11 }, breaks: 'Keeping offers that begin too early. No two of these crates fit into one ride, so the price is 27.', catches: ['Keeps offers that begin too early'] },
    { name: 'All alike', in: { weights: [6, 6, 6, 6, 6, 6, 6], limit: 13 }, breaks: 'Code that gets mixed up by equal weights. Two fit into a ride, so there are four rides for 6 each.' },
    { name: 'Forty crates', make: (r) => ({ weights: r.ints(40, 1, 20), limit: 30 }), breaks: 'Small mistakes that need a longer row, such as an offer that is thrown out one crate too late.', catches: ['Fills up each ride', 'Keeps offers that begin too early'] },
    { name: 'Two or three per ride', size: 100000, make: (r, n) => ({ weights: r.ints(n, 400000, 1000000), limit: 2500000 }), breaks: 'Adding up in 32 bits. The price is beyond 20 billion here.', catches: ['Adds up in 32 bits', 'Fills up each ride'] },
    { name: 'Each one alone', size: 100000, make: (r, n) => ({ weights: range(0, n).map(() => 1000000), limit: 1000000 }), want: ({ weights }) => weights.length * 1000000, breaks: 'Adding up in 32 bits. This is the highest price of all, 100 billion.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, long rides', size: 100000, make: (r, n) => ({ weights: r.ints(n, 1, 1000000), limit: 150000 * n }), breaks: 'Looking at every place where a ride can begin. About 30,000 crates fit into each ride.', catches: ['every-beginning'] },
    { name: 'Largest size, lighter and lighter', size: 100000, make: (r, n) => ({ weights: range(0, n).map((i) => 1000000 - 9 * i), limit: 100000000000 }), want: ({ weights }) => weights[0], breaks: 'Going through the whole queue for each crate. No crate is ever outweighed here, so the queue keeps all of them.', catches: ['every-beginning'] },
    { name: 'Largest size, heavier and heavier', size: 100000, make: (r, n) => ({ weights: range(0, n).map((i) => 10 * i + 10), limit: 5 * n * n }), breaks: 'Long rides in which only the last crate counts. Each crate pushes out the one before, so the queue never holds more than one.', catches: ['every-beginning'] },
  ],
  random: (r, n = null) => (n ? { weights: r.ints(n, 1, 1000000), limit: 100000 * n + 1000000 } : { weights: r.ints(r.int(1, 8), 1, 9), limit: r.int(7, 22) }),
  worst: (n) => ({ weights: range(0, n).map((i) => 1000000 - 9 * i), limit: 100000000000 }),
  approaches: [{ code: { js: `
function push(heap, x) {
  let i = heap.push(x) - 1;
  while (i > 0 && heap[i][0] < heap[(i - 1) >> 1][0]) {
    const up = (i - 1) >> 1;
    [heap[i], heap[up]] = [heap[up], heap[i]];
    i = up;
  }
}

function pop(heap) {
  const last = heap.pop();
  if (!heap.length) return;
  heap[0] = last;
  let i = 0;
  while (true) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (child >= heap.length || heap[child][0] >= heap[i][0]) return;
    [heap[i], heap[child]] = [heap[child], heap[i]];
    i = child;
  }
}

function cheapestRides(weights, limit) {
  for (const weight of weights) if (weight > limit) return -1;  //@ never
  const price = [0];                                   //@ start
  const queue = [];            // can be the heaviest, from heavy to light
  const gone = new Array(weights.length).fill(false);
  const offers = [];           // [price, crate before the ride, heaviest crate]
  let head = 0, start = 0, total = 0;  // the ride may begin at start
  for (let i = 0; i < weights.length; i++) {
    total += weights[i];
    while (total > limit) total -= weights[start++];   //@ window
    while (queue.length > head && weights[queue[queue.length - 1]] <= weights[i]) {
      gone[queue.pop()] = true;                        //@ drop
    }
    if (queue.length > head) {
      const before = queue[queue.length - 1];          //@ offer
      push(offers, [price[before + 1] + weights[i], before, i]);  //@ offer
    }
    queue.push(i);
    while (queue[head] < start) head++;                //@ leave
    while (offers.length && (offers[0][1] < start || gone[offers[0][2]])) {
      pop(offers);                                     //@ void
    }
    let best = price[start] + weights[queue[head]];    //@ full
    if (offers.length) best = Math.min(best, offers[0][0]);  //@ best
    price.push(best);
  }
  return price[weights.length];                        //@ end
}
` } }],
}
