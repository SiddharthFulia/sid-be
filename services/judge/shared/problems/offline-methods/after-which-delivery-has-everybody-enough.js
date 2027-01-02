// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['binary-search', 'range-queries'],
  call: {
    name: 'enoughAfter',
    takes: {
      shops: { type: 'int[]', label: 'Shop of each shelf', min: 0, max: 99999, least: 1, upTo: 100000, most: 7 },
      wishes: { type: 'int[]', label: 'Wish of each shop', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 4 },
      deliveries: { type: 'int[][]', label: 'Deliveries: first, last, amount', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ shops, wishes, deliveries }) {
      if (shops.some((k) => k >= wishes.length)) return `Shops: there are only ${wishes.length} wishes, so the last shop has the number ${wishes.length - 1}.`
      for (const d of deliveries) {
        if (d.length !== 3) return 'Deliveries: each one needs three numbers, first, last and amount.'
        if (d[0] > d[1]) return `Deliveries: ${d[0]} to ${d[1]} ends before it begins.`
        if (d[1] >= shops.length) return `Deliveries: there is no shelf ${d[1]}. The last one is ${shops.length - 1}.`
        if (d[2] < 1) return 'Deliveries: the amount has to be at least 1.'
      }
    },
  },
  examples: [
    { in: { shops: [0, 1, 0, 2, 1, 0], wishes: [9, 7, 6], deliveries: [[1, 4, 2], [0, 2, 3], [3, 5, 1], [2, 5, 2]] }, out: [3, 2, -1], why: 'Shop 0 owns shelves 0, 2 and 5. It gets 2 crates, then 3 + 3, then 1, and that makes 9. Shop 1 has 4 after the first delivery and 7 after the second. Shop 2 owns only shelf 3 and ends with 5 crates, one too few.' },
    { in: { shops: [1, 1], wishes: [1, 6], deliveries: [[0, 1, 3]] }, out: [-1, 1], why: 'Shop 0 has no shelf, so nothing ever reaches it. Shop 1 gets 3 crates on each of its two shelves, exactly the 6 it wishes.' },
  ],
  time: 2000,
  hidden: [
    { name: 'One shelf, one delivery', in: { shops: [0], wishes: [5], deliveries: [[0, 0, 5]] }, breaks: 'Waiting for more than the wish. Five crates are exactly enough here, with the first delivery.', catches: ['Waits for more than the wish'] },
    { name: 'Three shelves at once', in: { shops: [0, 1, 0, 0], wishes: [6, 9], deliveries: [[0, 3, 2], [0, 3, 2]] }, breaks: 'Counting a delivery once for each shop. Shop 0 owns three shelves, so one delivery brings it three times the amount.', catches: ['Counts a delivery once for each shop'] },
    { name: 'At the last shelf of a stretch', in: { shops: [1, 1, 0], wishes: [4, 9], deliveries: [[0, 2, 4], [2, 2, 1]] }, breaks: 'Stopping one shelf too early. The only shelf of shop 0 is the last one of the stretch.', catches: ['Leaves out the last shelf'] },
    { name: 'A bit from each half', in: { shops: [0], wishes: [10], deliveries: [[0, 0, 4], [0, 0, 1], [0, 0, 5], [0, 0, 3]] }, breaks: 'Going on with the later half and forgetting what the first one has brought. The 5 crates from before are needed.', catches: ['Forgets the first half'] },
    { name: 'One crate short', in: { shops: [0, 1], wishes: [7, 3], deliveries: [[0, 1, 3], [0, 0, 3]] }, breaks: 'Answering with the last delivery when it never is enough. Shop 0 ends with 6 of 7.', catches: ['Names the last delivery instead of −1'] },
    { name: 'Billions in one night', in: { shops: [0, 0, 0], wishes: [1000000000], deliveries: [[0, 2, 1000000000], [0, 2, 1000000000]] }, breaks: 'Adding up in 32 bits. 3 billion crates turn into a negative number, and the shop seems to have nothing.', catches: ['Adds up in 32 bits'] },
    { name: 'A shop without a shelf', in: { shops: [2, 0], wishes: [1, 1, 1], deliveries: [[0, 0, 1], [1, 1, 1]] }, breaks: 'Code that expects every shop to have a shelf. Shop 1 has none and must be −1.', catches: ['Names the last delivery instead of −1'] },
    { name: 'Largest size, a shop for each shelf', size: 100000, make: (r, n) => ({ shops: r.shuffle(range(0, n)), wishes: range(0, n).map(() => r.int(1, n + (n >> 2))), deliveries: range(0, n).map(() => [0, n - 1, 1]) }), want: ({ wishes, deliveries }) => wishes.map((w) => (w <= deliveries.length ? w : -1)), breaks: 'Putting every crate on its shelf, and also following each shop by itself. Every night all 100,000 shelves get one.', catches: ['shelf-by-shelf', 'shop-by-shop', 'Names the last delivery instead of −1'] },
    { name: 'Largest size, a single large shop', size: 100000, make: (r, n) => ({ shops: range(0, n).map((i) => +(i === n - 1)), wishes: [1000000000, 1], deliveries: range(0, n).map(() => [0, n - 2, 1000000000]) }), want: () => [1, -1], breaks: 'Adding up all that ever arrives. Nearly 10 to the power of 19 crates come to one shop, too many for 64 bits. And the other shop makes you wait for the last night.', catches: ['shelf-by-shelf', 'Names the last delivery instead of −1'] },
    { name: 'Largest size, short stretches', size: 100000, make: (r, n) => ({ shops: r.shuffle(range(0, n)), wishes: r.ints(n, 1, 400), deliveries: range(0, n).map(() => { const a = r.int(0, n - 1); return [a, Math.min(n - 1, a + r.int(0, 9)), r.int(1, 100)] }) }), breaks: 'A walk over all deliveries for every shop. Most of them never come near its only shelf.', catches: ['shop-by-shop', 'Forgets the first half'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Giving each shop a halving of its own. That makes 17 guesses for each of 30,000 shops, and every guess needs a walk over the deliveries.', catches: ['shelf-by-shelf', 'shop-by-shop', 'Forgets the first half'] },
  ],
  random(r, n = r.int(1, 7)) {
    const big = n > 8, count = big ? Math.max(1, Math.floor(n * 0.3)) : r.int(1, 4), nights = big ? n : r.int(1, 6), top = big ? 1000 : 4
    const deliveries = r.list(nights, () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b), r.int(1, top)] })
    const most = Math.max(2, Math.floor((top * nights * n) / count / 4))
    return { shops: r.ints(n, 0, count - 1), wishes: r.ints(count, 1, Math.min(1000000000, most)), deliveries }
  },
  worst: (n) => ({ shops: range(0, n), wishes: range(0, n).map((i) => 1 + ((i * 7919) % (n + 3))), deliveries: range(0, n).map(() => [0, n - 1, 1]) }),
  approaches: [{ code: { js: `
function enoughAfter(shops, wishes, deliveries) {
  const answers = new Array(wishes.length).fill(-1);               //@ begin
  const had = new Array(wishes.length).fill(0), got = [...had];    //@ begin

  const halve = (low, high, group, cuts) => {
    if (!group.length) return;
    if (low + 1 === high) {                                        //@ alone
      if (high <= deliveries.length) {                             //@ alone
        for (const shop of group) answers[shop] = high;            //@ answer
      }
      return;
    }
    const mid = (low + high) >> 1;                                 //@ middle
    const change = new Array(group.length + 1).fill(0);            //@ pour
    for (const [number, start, stop, amount] of cuts) {            //@ pour
      if (number > mid) continue;
      change[start] += amount;                                     //@ pour
      change[stop] -= amount;                                      //@ pour
    }
    for (const shop of group) got[shop] = had[shop];               //@ add
    for (let i = 0, water = 0; i < group.length; i++) {            //@ add
      water += change[i];                                          //@ add
      got[group[i]] += water;                                      //@ add
    }
    const early = [], late = [], before = [0];
    for (const shop of group) {
      if (got[shop] >= wishes[shop]) early.push(shop);             //@ early
      else {
        late.push(shop);                                           //@ late
        had[shop] = got[shop];                                     //@ late
      }
      before.push(early.length);
    }
    const earlyCuts = [], lateCuts = [];
    for (const [number, start, stop, amount] of cuts) {
      const a = before[start], b = before[stop];
      if (number <= mid) {
        if (a < b) earlyCuts.push([number, a, b, amount]);
      } else if (start - a < stop - b) {
        lateCuts.push([number, start - a, stop - b, amount]);
      }
    }
    halve(low, mid, early, earlyCuts);
    halve(mid, high, late, lateCuts);
  };

  const cuts = deliveries.map(([first, last, amount], d) => {
    return [d + 1, first, last + 1, amount];
  });
  halve(0, deliveries.length + 1, shops, cuts);
  return answers;                                                  //@ end
}
` } }],
}
