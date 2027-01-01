// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const total = (list, places) => places.reduce((s, i) => s + list[i], 0)
export default {
  level: 'hard',
  sections: ['greedy', 'sorting'],
  call: {
    name: 'bestRate',
    takes: {
      gains: { type: 'int[]', label: 'Gain of each order', min: 1, max: 1000000, least: 1, upTo: 50000, most: 7 },
      minutes: { type: 'int[]', label: 'Minutes of each order', min: 1, max: 1000000, least: 1, upTo: 50000, most: 7 },
      k: { type: 'int', label: 'Orders to accept, k', min: 1, max: 50000, most: 7 },
    },
    gives: 'double',
    valid: ({ gains, minutes, k }) => (gains.length !== minutes.length ? 'Each order needs a gain and its minutes, so both lists must be equally long.' : k > gains.length ? 'There are fewer orders than should be accepted.' : undefined),
  },
  examples: [
    { in: { gains: [40, 4, 60, 18, 2], minutes: [8, 1, 10, 6, 1], k: 3 }, out: 5.5, why: 'Orders 1, 2 and 4, counted from 0, bring 66 euros in 12 minutes. Order 0 alone has a better rate than order 1 or 4, but with its 8 minutes it pulls the whole down to 104 / 19.' },
    { in: { gains: [9, 1], minutes: [1, 9], k: 2 }, out: 1, why: 'Both have to be taken: 10 euros in 10 minutes. The average of the single rates, 9 and 0.11, has nothing to do with it.' },
    { in: { gains: [30, 20, 50], minutes: [6, 5, 8], k: 1 }, out: 6.25, why: 'With a single order the best rate wins, 50 / 8.' },
  ],
  hidden: [
    { name: 'A single order', in: { gains: [1], minutes: [3], k: 1 }, breaks: 'Halving too few times. The answer 0.333333… has to be right to six decimals.', catches: ['Halves only 30 times'] },
    { name: 'All orders must be taken', in: { gains: [50, 3, 20], minutes: [5, 9, 10], k: 3 }, breaks: 'Leaving out the order that spoils the rate. It says exactly k, so all three count: 73 / 24.', catches: ['Leaves out orders that lower the rate', 'Averages the k best rates'] },
    { name: 'A long order with a large gain', in: { gains: [90, 12, 10], minutes: [60, 2, 2], k: 2 }, breaks: 'Going by the gain alone. 90 euros look good, but they take an hour.', catches: ['Takes the k largest gains'] },
    { name: 'The best pair is a trap', in: { gains: [26, 22, 3, 17, 29], minutes: [2, 5, 2, 4, 6], k: 3 }, breaks: 'Building the group one order at a time. The best pair is 26 and 3, but no third order brings it up to 6 a minute.', catches: ['Adds the next best order each time', 'Takes the k best single rates'] },
    { name: 'A small order looks good', in: { gains: [28, 7, 24, 28, 5], minutes: [1, 8, 7, 8, 4], k: 3 }, breaks: 'Keeping what was chosen first. 5 euros in 4 minutes go well with the best order, and still do not belong to the best three.', catches: ['Adds the next best order each time'] },
    { name: 'One euro in two minutes', in: { gains: [27, 23, 1, 21, 1, 24], minutes: [6, 9, 4, 5, 2, 1], k: 3 }, breaks: 'Giving a place to an order of 1 euro, because it is the best second one. The best three are 24, 27 and 21.', catches: ['Adds the next best order each time'] },
    { name: 'Two corrections are needed', in: { gains: [8, 13, 20], minutes: [2, 5, 14], k: 1 }, breaks: 'Stopping after the second group. The guess climbs from 1.43 to 2.6, and only then to 4.', catches: ['Corrects the guess only once'] },
    { name: 'Lowest and highest rate', in: { gains: [1, 1000000], minutes: [1000000, 1], k: 1 }, breaks: 'A search that begins with an upper end that is too small. One order pays a million a minute.' },
    { name: 'Equal orders', in: { gains: [7, 7, 7, 7], minutes: [2, 2, 2, 2], k: 3 }, breaks: 'A loop that waits for a better group and never ends. All groups have the same rate, 3.5.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Going through all groups of k orders. There are more of them than anybody could count.', catches: ['all-groups', 'Takes the k best single rates'] },
    { name: 'Largest size, every second order', size: 50000, make: 'worst', breaks: 'A group that grows one order at a time. Each time all 50,000 are looked at again.', catches: ['all-groups'] },
    { name: 'Largest size, all with a million', size: 50000, make: (r, n) => ({ gains: Array(n).fill(1000000), minutes: r.ints(n, 999990, 1000000), k: n }), want: ({ minutes, k }) => (k * 1000000) / total([...minutes].sort((a, b) => a - b), range(0, k)), breaks: 'Sums in 32 bits. Gains and minutes each add up to about 50 billion.', catches: ['all-groups: python, js'] },
    { name: 'Largest size, three orders', size: 50000, make: (r, n) => ({ gains: r.ints(n, 1, 1000000), minutes: r.ints(n, 1, 1000000), k: 3 }), breaks: 'Going through the groups when k is small. Even three out of 50,000 can be chosen in more than 20 million million ways.', catches: ['all-groups'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { gains: r.ints(n, 1, 1000000), minutes: r.ints(n, 1, 1000000), k: r.int(Math.floor(n / 4), Math.floor(n / 2)) }
    const long = r.pick([3, 10, 20])
    return { gains: r.ints(n, 1, 40), minutes: r.ints(n, 1, long), k: r.int(1, n) }
  },
  worst(n) { return { gains: range(0, n).map((i) => 1 + ((i * 7919 + 13) % 1000003) % 1000000), minutes: range(0, n).map((i) => 1 + ((i * 104729 + 7) % 999983)), k: Math.ceil(n / 2) } },
  approaches: [{ code: { js: `
function bestRate(gains, minutes, k) {
  const n = gains.length, order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  let rate = 0;                                              //@ begin
  while (true) {
    const surplus = gains.map((gain, i) => gain - rate * minutes[i]);   //@ surplus
    order.sort((a, b) => surplus[b] - surplus[a]);           //@ choose
    let gain = 0, time = 0;
    for (let i = 0; i < k; i++) {
      gain += gains[order[i]];
      time += minutes[order[i]];
    }
    const nextRate = gain / time;                            //@ next
    if (nextRate <= rate) return rate;                       //@ done
    rate = nextRate;                                         //@ up
  }
}
` } }],
}
