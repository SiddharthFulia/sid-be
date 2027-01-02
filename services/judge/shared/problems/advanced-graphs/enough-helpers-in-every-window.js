// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function season(n) {
  const k = Math.max(1, Math.min(100, n >> 2)), most = Math.max(1, k >> 1)
  return { k, least: most >> 1, most }
}
function cheapWeeks(r, n) {
  const { k, most } = season(n), long = Math.max(1, Math.ceil(k * 0.7))
  return { prices: upTo(n).map((d) => (Math.floor(d / long) % 2 ? r.int(1, 1000) : r.int(500000, 1000000))), k, least: most, most }
}
export default {
  level: 'very hard',
  sections: ['sliding-window', 'dp-advanced'],
  call: {
    name: 'cheapestWatering',
    takes: {
      prices: { type: 'int[]', label: 'Price of each day', min: 1, max: 1000000, least: 1, upTo: 1000, most: 7 },
      k: { type: 'int', label: 'Days in a stretch', min: 1, max: 100, most: 5 },
      least: { type: 'int', label: 'At least', min: 0, max: 50 },
      most: { type: 'int', label: 'At most', min: 1, max: 50 },
    },
    gives: 'int',
    valid({ prices, k, least, most }) {
      if (k > prices.length) return `A stretch of ${k} days does not fit into ${prices.length}.`
      if (most > k) return 'The garden is watered once a day at most, so `most` cannot be above `k`.'
      if (least > most) return '`least` cannot be above `most`.'
    },
  },
  examples: [
    { in: { prices: [1, 9, 5, 8, 2, 6], k: 3, least: 1, most: 2 }, out: 7, why: 'Water on days 2 and 4, for 5 + 2. Every three days in a row contain at least one of them. Day 0 is cheap, but then another day would be needed for the days 1 to 3.' },
    { in: { prices: [5, 1, 2, 7], k: 2, least: 1, most: 1 }, out: 7, why: 'Exactly one of every two neighbouring days, so it is every other day: 5 + 2 or 1 + 7. Days 1 and 2 for 3 would be twice in a row.' },
    { in: { prices: [4, 3, 6], k: 2, least: 0, most: 1 }, out: 0, why: 'It rains often enough. Nobody has to come.' },
  ],
  hidden: [
    { name: 'A single day', in: { prices: [6], k: 1, least: 1, most: 1 }, breaks: 'Code that takes it for granted that there is a second day to compare with.' },
    { name: 'Every day', in: { prices: [3, 8, 2, 5], k: 1, least: 1, most: 1 }, breaks: 'Any choice at all. With stretches of one day nothing is left to choose.', catches: ['Looks only at stretches side by side'] },
    { name: 'The last day is the cheap one', in: { prices: [9, 8, 7, 1], k: 2, least: 1, most: 2 }, breaks: 'Leaving out days whose boat would only come back after the end. Day 3 is needed here.', catches: ['Leaves out the last days'] },
    { name: 'Cheap days side by side', in: { prices: [9, 8, 1, 1, 7, 9], k: 3, least: 1, most: 1 }, breaks: 'Forgetting that too much water does harm too. Two cheap days lie next to each other, but only one of them is allowed.', catches: ['Forgets the upper limit'] },
    { name: 'Nothing for the first days', in: { prices: [9, 9, 2, 9, 9, 3], k: 3, least: 1, most: 2 }, breaks: 'Asking for water before the first stretch is complete. Day 2 is early enough.', catches: ['Asks for water before k days are over'] },
    { name: 'As late as possible is dear', in: { prices: [2, 3, 9, 2, 4, 8], k: 3, least: 1, most: 1 }, breaks: 'Waiting until the last day on which it still works, whatever it costs.', catches: ['Waits as long as possible'] },
    { name: 'The stretch is the whole time', in: { prices: [5, 3, 8, 1, 7], k: 5, least: 3, most: 4 }, breaks: 'Bounds that are off by one. There is only one stretch, so the three cheapest days are enough.', catches: ['Asks for water before k days are over', 'Waits as long as possible'] },
    { name: 'Middle size, by chance', size: 300, make: 'random', breaks: 'A table with all patterns of the last days. For stretches of 75 days there are far too many.', catches: ['table-of-the-last-days', 'Takes the cheapest day whenever one is missing'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'A table with all patterns of the last days, or a choice stretch by stretch.', catches: ['table-of-the-last-days', 'Takes the cheapest day whenever one is missing', 'Waits as long as possible'] },
    { name: 'Largest size, cheap weeks', size: 1000, make: (r, n) => cheapWeeks(r, n), breaks: 'Forgetting the upper limit. Long cheap weeks tempt you to water every day, and that is too much.', catches: ['table-of-the-last-days', 'Forgets the upper limit'] },
    { name: 'Largest size, an exact number', size: 1000, make: (r, n) => ({ ...season(n), least: season(n).most, prices: r.ints(n, 1, 1000000) }), breaks: 'Choosing stretch by stretch. Exactly 50 of every 100 days means that the first 100 days decide about all the others.', catches: ['table-of-the-last-days', 'Forgets the upper limit'] },
    { name: 'Largest size, every day at the top price', size: 1000, make: (r, n) => ({ prices: Array(n).fill(1000000), k: Math.min(50, n), least: Math.min(50, n), most: Math.min(50, n) }), want: ({ prices }) => 1000000 * prices.length, breaks: 'A start value for “very dear” that is too small. The total is a whole billion.', catches: ['table-of-the-last-days', 'Leaves out the last days'] },
  ],
  random(r, n) {
    if (n) return { ...season(n), prices: r.ints(n, 1, 1000000) }
    const days = r.int(1, 7), k = r.int(1, Math.min(4, days)), most = r.int(1, k)
    return { prices: r.ints(days, 1, 9), k, least: r.int(0, most), most }
  },
  worst: (n) => ({ ...season(n), prices: upTo(n).map((i) => ((i * 7919) % 99991) + 1) }),
  approaches: [{ code: { js: `
function cheapestWatering(prices, k, least, most) {
  const n = prices.length, out = Array.from({ length: n + 1 }, () => []);
  const to = [], room = [], cost = [];         // arrow e ^ 1 is arrow e backwards

  function link(a, b, boats, price) {
    out[a].push(to.length);
    out[b].push(to.length + 1);
    to.push(b, a);
    room.push(boats, 0);
    cost.push(price, -price);
  }
  for (let day = 0; day < n; day++) {
    link(day, day + 1, day < k - 1 ? most : most - least, 0);   //@ river
    link(day, Math.min(day + k, n), 1, prices[day]);   //@ jump
  }

  let total = 0, boats = most;
  const height = Array(n + 1).fill(0);
  while (boats > 0) {
    const far = Array(n + 1).fill(Infinity), came = Array(n + 1).fill(-1);
    const done = Array(n + 1).fill(false);
    far[0] = 0;
    for (let round = 0; round <= n; round++) {
      let p = -1;
      for (let x = 0; x <= n; x++) if (!done[x] && (p < 0 || far[x] < far[p])) p = x;
      if (far[p] === Infinity) break;
      done[p] = true;
      for (const e of out[p]) {
        const ahead = far[p] + cost[e] + height[p] - height[to[e]];
        if (room[e] === 0 || ahead >= far[to[e]]) continue;   //@ find
        far[to[e]] = ahead;                    //@ find
        came[to[e]] = e;                       //@ find
      }
    }
    for (let p = 0; p <= n; p++) height[p] += Math.min(far[p], far[n]);

    const way = [];
    for (let p = n; p !== 0; p = to[came[p] ^ 1]) way.push(came[p]);
    const amount = Math.min(boats, ...way.map((e) => room[e]));
    boats -= amount;                           //@ send
    total += amount * height[n];               //@ send
    for (const e of way) {
      room[e] -= amount;                       //@ send
      room[e ^ 1] += amount;                   //@ send
    }
  }
  return total;                                //@ end
}
` } }],
}
