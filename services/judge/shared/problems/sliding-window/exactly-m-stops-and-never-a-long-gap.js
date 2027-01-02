// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['dp-sequences', 'binary-search'],
  call: {
    name: 'cheapestTrip',
    takes: {
      fees: { type: 'int[]', label: 'Fee of each harbour', min: 0, max: 1000000, least: 1, upTo: 80000, most: 9 },
      nights: { type: 'int', label: 'Nights', min: 1, max: 80000, most: 9 },
      skip: { type: 'int', label: 'Harbours passed in a row at most', min: 0, max: 80000, most: 9 },
    },
    gives: 'long',
  },
  examples: [
    { in: { fees: [2, 1, 7, 8, 6, 2, 5, 1], nights: 4, skip: 2 }, out: 10, why: 'Stop in the harbours 2, 5, 6 and 8, counted from 1. That makes 1 + 6 + 2 + 1 = 10. The four cheapest ones, 1, 2, 6 and 8, cost only 6, but between 2 and 6 you would pass three harbours in a row.' },
    { in: { fees: [2, 1, 8, 3, 1], nights: 1, skip: 2 }, out: 8, why: 'With one stop only the harbour in the middle is near enough to both ends, so you have to pay its 8.' },
    { in: { fees: [3, 9, 4, 2, 5, 7, 1], nights: 1, skip: 2 }, out: -1, why: 'One stop cuts the seven harbours into two parts. With six others, one part always has three or more.' },
  ],
  hidden: [
    { name: 'A single harbour', in: { fees: [5], nights: 1, skip: 0 }, breaks: 'Code that needs a stop before this one. Here the only stop comes right behind the start.', catches: ['Takes the gap for the distance'] },
    { name: 'More nights than harbours', in: { fees: [3, 1], nights: 3, skip: 2 }, breaks: 'Returning the sum of all fees. Two harbours cannot fill three nights, so there is no trip.', catches: ['Takes the cheapest harbours'] },
    { name: 'Too few nights', in: { fees: [4, 1, 2, 1, 3, 5], nights: 1, skip: 2 }, breaks: 'Adding up fees without a look at the gaps. One stop cannot serve six harbours when only two may be passed.', catches: ['Takes the cheapest harbours', 'Forgets the way home'] },
    { name: 'A cheap beginning', in: { fees: [1, 2, 9, 8, 7, 9], nights: 2, skip: 3 }, breaks: 'Forgetting the way home. The two cheapest stops lie at the start, and then four harbours would be left to pass.', catches: ['Takes the cheapest harbours', 'Forgets the way home', 'Takes the gap for the distance'] },
    { name: 'All fees equal', in: { fees: [4, 4, 4, 4, 4, 4, 4], nights: 4, skip: 3 }, breaks: 'Waiting for an extra price that gives exactly 4 nights. At −4 all trips cost the same, below it 7 nights are best, above it 1 or 2.', catches: ['Waits for a price that hits the number', 'Tries extra prices only from 0 on'] },
    { name: 'The dear harbours are the only ones', in: { fees: [0, 9, 1, 8, 0], nights: 2, skip: 1 }, breaks: 'Ending the search at the dearest fee. A third night would save all 17, so the extra price has to go up to 17.', catches: ['Takes the cheapest harbours', 'Ends the dial at the dearest fee', 'Forgets the way home', 'Takes the gap for the distance'] },
    { name: 'More nights than you would like', in: { fees: [7, 3, 8, 1, 3, 2, 4, 8], nights: 5, skip: 1 }, breaks: 'Trying extra prices from 0 on. The cheapest trip of all has four nights, and without a discount nobody wants a fifth.', catches: ['Tries extra prices only from 0 on'] },
    { name: 'Gaps of full length', in: { fees: [1, 1, 9, 2, 1, 8, 1, 2], nights: 2, skip: 2 }, breaks: 'Reading the number of passed harbours as the distance to the next stop. The stops 3 and 6 are three apart, with two harbours between them.', catches: ['Takes the cheapest harbours', 'Ends the dial at the dearest fee', 'Forgets the way home', 'Takes the gap for the distance'] },
    { name: 'Free harbours', in: { fees: [0, 0, 0, 0, 0, 0], nights: 3, skip: 2 }, breaks: 'Taking 0 for "no trip found". The trip exists and costs nothing.', catches: ['Waits for a price that hits the number'] },
    { name: 'A stop in every harbour', in: { fees: [6, 0, 3, 9], nights: 4, skip: 0 }, breaks: 'Passing at least one harbour between two stops. Here every one has to be taken.', catches: ['Takes the gap for the distance'] },
    { name: 'Largest size, by chance', size: 80000, make: (r, n) => ({ fees: r.ints(n, 1, 1000000), nights: Math.ceil(n * 0.8), skip: Math.min(20, n) }), breaks: 'A table with a row for each night. 64,000 rows hold three billion cells.', catches: ['Tries extra prices only from 0 on', 'Adds up in 32 bits', 'a-row-for-each-night'] },
    { name: 'Largest size, every second one', size: 80000, make: (r, n) => ({ fees: range(0, n - 1 + (n % 2)).map((i) => (i % 2 ? 1000000 : 0)), nights: (n - 1) >> 1, skip: 1 }), want: ({ nights }) => nights * 1000000, breaks: 'Ending the search for the extra price too early. The dear harbours are forced, and one night more would save 40 billion at once.', catches: ['Takes the cheapest harbours', 'Waits for a price that hits the number', 'Ends the dial at the dearest fee', 'Takes the gap for the distance', 'Adds up in 32 bits', 'a-row-for-each-night'] },
    { name: 'Largest size, a night in each', size: 80000, make: (r, n) => ({ fees: Array(n).fill(1000000), nights: n, skip: 0 }), want: ({ nights }) => nights * 1000000, breaks: 'Adding up in 32 bits. This is the largest sum there can be, 80 billion.', catches: ['Takes the gap for the distance', 'Adds up in 32 bits', 'a-row-for-each-night'] },
    { name: 'Largest size, all fees equal', size: 80000, make: (r, n) => ({ fees: Array(n).fill(999983), nights: Math.ceil(n * 0.7), skip: 5 }), want: ({ nights }) => nights * 999983, breaks: 'Looking for the one extra price with the right number of nights. At −999,983 every trip costs the same, and no other price comes near.', catches: ['Waits for a price that hits the number', 'Tries extra prices only from 0 on', 'Adds up in 32 bits', 'a-row-for-each-night'] },
    { name: 'Largest size, dearer and dearer', size: 80000, make: (r, n) => ({ fees: range(0, n).map((i) => 12 * i), nights: Math.ceil(n * 0.8), skip: n }), want: ({ nights }) => 6 * nights * (nights - 1), breaks: 'A window that never lets anything go. All harbours stay in reach, so looking through it for the cheapest one takes too long.', catches: ['Tries extra prices only from 0 on', 'Adds up in 32 bits', 'a-row-for-each-night'] },
  ],
  random(r, n) {
    if (n) return { fees: r.ints(n, 0, 1000000), nights: Math.ceil(n / 2), skip: 3 }
    const few = r.int(1, 8)
    const skip = r.int(0, 4), least = Math.max(1, Math.floor(few / (skip + 1)))
    return { fees: r.ints(few, 0, r.pick([2, 9, 30])), nights: r.int(0, 2) ? r.int(1, few) : least, skip }
  },
  worst: (n) => ({ fees: range(0, n).map((i) => (i * 7919) % 1000), nights: Math.max(1, n >> 1), skip: n }),
  approaches: [{ code: { js: `
function cheapestTrip(fees, nights, skip) {
  const n = fees.length;
  if (nights > n || nights < Math.floor(n / (skip + 1))) return -1;   //@ never
  let dearest = 0;
  for (const fee of fees) dearest = Math.max(dearest, fee);
  const total = new Float64Array(n + 1), stays = new Int32Array(n + 1);
  const queue = new Int32Array(n + 1);
  let low = -dearest, high = dearest * nights, best = 0;   //@ begin
  while (low <= high) {
    const extra = Math.floor((low + high) / 2);  //@ turn
    let head = 0, tail = 1;                      //@ turn
    queue[0] = 0;                                //@ turn
    for (let i = 1; i <= n; i++) {
      if (queue[head] < i - skip - 1) head++;    //@ leave
      const j = queue[head];
      total[i] = total[j] + fees[i - 1] + extra;   //@ stay
      stays[i] = stays[j] + 1;                   //@ stay
      while (tail > head && total[queue[tail - 1]] >= total[i]) tail--;   //@ enter
      queue[tail++] = i;                         //@ enter
    }
    if (queue[head] < n - skip) head++;          //@ home
    const last = queue[head];                    //@ home
    best = Math.max(best, total[last] - extra * nights);   //@ back
    if (stays[last] > nights) low = extra + 1;   //@ up
    else high = extra - 1;                       //@ down
  }
  return best;                                   //@ end
}
` } }],
}
