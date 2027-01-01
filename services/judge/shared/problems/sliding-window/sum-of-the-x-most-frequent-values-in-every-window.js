// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['heaps', 'hashing'],
  call: {
    name: 'bestSellers',
    takes: {
      prices: { type: 'int[]', label: 'Price of each sale', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 10 },
      k: { type: 'int', label: 'Sales in a window, k', min: 1, max: 50000, most: 10 },
      x: { type: 'int', label: 'Best sellers, x', min: 1, max: 50000, most: 10 },
    },
    gives: 'long[]',
    valid: ({ prices, k, x }) => (k > prices.length ? `Sales in a window, k: there are only ${prices.length} sales, so k can be ${prices.length} at most.` : x > k ? `Best sellers, x: a window has ${k} sales, so x can be ${k} at most.` : undefined),
  },
  examples: [
    { in: { prices: [4, 2, 4, 7, 2, 7, 7, 3, 3], k: 5, x: 2 }, out: [12, 18, 23, 23, 20], why: 'The first five sales hold two 2, two 4 and one 7, so 4 + 8 stay. In the third window 7 comes three times, 2 and 4 once. The lower one of these goes first: 21 + 2.' },
    { in: { prices: [5, 5, 8], k: 2, x: 2 }, out: [10, 13], why: 'The first window has only one price. Both of its sales count.' },
    { in: { prices: [6, 9, 9, 6], k: 4, x: 1 }, out: [12], why: 'Both prices come twice. The lower one is the best seller, although 9 would bring in more.' },
  ],
  hidden: [
    { name: 'One sale', in: { prices: [3], k: 1, x: 1 }, breaks: 'Waiting for a second window before a sum is written down.' },
    { name: 'Each price once', in: { prices: [9, 1, 5, 7], k: 4, x: 2 }, breaks: 'Taking the higher price among equals. 1 and 5 stay here, not 9 and 7.', catches: ['Puts the higher price first', 'Keeps what brought in most'] },
    { name: 'Cheap, but often', in: { prices: [2, 2, 2, 8, 9], k: 5, x: 1 }, breaks: 'Going by money. The 2 brought in only 6, but it was sold most often.', catches: ['Keeps what brought in most', 'Counts each price once'] },
    { name: 'Fewer prices than x', in: { prices: [4, 4, 4, 6, 4], k: 3, x: 3 }, breaks: 'Insisting on three prices. There are one or two in each window, and all of them count.', catches: ['Wants x different prices', 'Counts each price once'] },
    { name: 'Best without a new sale', in: { prices: [3, 3, 8, 8, 5], k: 4, x: 1 }, breaks: 'Moving a price up only when it is sold. In the second window 8 is the best seller, because a 3 has gone out.', catches: ['Moves prices up only when they are sold'] },
    { name: 'The last sale of a price goes out', in: { prices: [1, 7, 7, 9, 7, 2], k: 4, x: 2 }, breaks: 'Keeping a price that is no longer in the window. The place of the 1 is free, and the 9 that waited takes it.', catches: ['Forgets to take old sales out', 'Moves prices up only when they are sold'] },
    { name: 'More than 32 bits', in: { prices: [1000000000, 1000000000, 1000000000, 7], k: 3, x: 1 }, breaks: 'A sum in 32 bits. The first window brings in 3,000,000,000.', catches: ['Counts in 32 bits'] },
    { name: 'Two prices take turns', in: { prices: [1, 2, 1, 2, 1, 2, 1], k: 3, x: 1 }, breaks: 'A price that is in both groups for a moment. At each step the two change places, and the sum has to follow.', catches: ['Forgets to take old sales out'] },
    { name: 'Largest size, two prices', size: 50000, make: (r, n) => ({ prices: range(0, n).map((i) => (i % 2 ? 1000000000 : 1)), k: 2 * (n >> 2) + 1, x: 1 }), breaks: 'Too much work when two prices change places in every step, over 25,001 sales.', catches: ['sort-every-window'] },
    { name: 'Largest size, more than there are', size: 50000, make: (r, n) => ({ prices: r.list(n, () => r.int(1, 40) * 25000000), k: n >> 1, x: n >> 1 }), breaks: 'Filling up a group that can never be full. There are 40 prices, and all of them are kept.', catches: ['sort-every-window'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Counting and sorting each of 25,001 windows anew. About 1,000 prices occur, many of them equally often.', catches: ['sort-every-window'] },
    { name: 'Largest size, all different', size: 50000, make: (r, n) => ({ prices: r.shuffle(range(0, n).map((i) => 1000000000 - i * 3)), k: n >> 1, x: Math.max(1, n >> 2) }), breaks: 'Going through the kept prices to find the weakest. 12,500 are kept all the time, and each one occurs once.', catches: ['sort-every-window'] },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n > 12) return { prices: r.list(n, () => r.int(1, Math.ceil(n / 50)) * 900000), k: n >> 1, x: Math.max(1, Math.floor(n / 250)) }
    const k = r.int(1, n)
    return { prices: r.ints(n, 1, r.pick([3, 5, 9])), k, x: r.int(1, Math.min(k, 3)) }
  },
  worst: (n) => ({ prices: range(0, n).map((i) => 1 + ((i * i) % 97) * 1000 + (i % 5)), k: Math.max(1, n >> 1), x: Math.max(1, n >> 4) }),
  approaches: [{ code: { js: `
class Heap {
  constructor(before) {
    this.before = before;
    this.list = [];
  }
  push(card) {
    const list = this.list;
    let i = list.push(card) - 1;
    while (i > 0 && this.before(card, list[(i - 1) >> 1])) {
      list[i] = list[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    list[i] = card;
  }
  pop() {
    const list = this.list, top = list[0], card = list.pop();
    if (!list.length) return top;
    let i = 0;
    while (2 * i + 1 < list.length) {
      let child = 2 * i + 1;
      if (child + 1 < list.length && this.before(list[child + 1], list[child])) child++;
      if (!this.before(list[child], card)) break;
      list[i] = list[child];
      i = child;
    }
    list[i] = card;
    return top;
  }
}

function bestSellers(prices, k, x) {
  const better = (a, b) => (a[1] !== b[1] ? a[1] > b[1] : a[0] < b[0]);
  const kept = new Heap((a, b) => better(b, a)), waiting = new Heap(better);  //@ begin
  const counts = new Map(), chosen = new Set(), result = [];  //@ begin
  let sum = 0;                                       //@ begin

  const change = (price, by) => {
    const old = counts.get(price) || 0, now = old + by;  //@ change
    if (chosen.delete(price)) sum -= old * price;    //@ change
    counts.set(price, now);                          //@ change
    if (now > 0) {                                   //@ change
      chosen.add(price);                             //@ join
      sum += now * price;                            //@ join
      kept.push([price, now]);                       //@ join
      let card = kept.pop();                         //@ join
      // Skip cards that are no longer true
      while (!chosen.has(card[0]) || counts.get(card[0]) !== card[1]) card = kept.pop();  //@ join
      chosen.delete(card[0]);                        //@ join
      sum -= card[0] * card[1];                      //@ join
      waiting.push(card);                            //@ join
    }
    while (chosen.size < x && waiting.list.length) {
      const card = waiting.pop();
      if (chosen.has(card[0]) || counts.get(card[0]) !== card[1]) continue;
      chosen.add(card[0]);                           //@ fill
      sum += card[0] * card[1];                      //@ fill
      kept.push(card);                               //@ fill
    }
  };

  for (let i = 0; i < prices.length; i++) {
    if (i >= k) change(prices[i - k], -1);           //@ go
    change(prices[i], 1);
    if (i >= k - 1) result.push(sum);                //@ note
  }
  return result;                                     //@ end
}
` } }],
}
