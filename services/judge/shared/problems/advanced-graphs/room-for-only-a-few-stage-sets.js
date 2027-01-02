// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function programme(r, n, kinds, k) {
  return { plays: r.ints(n, 0, kinds - 1), prices: r.ints(kinds, 1, 1000000), k }
}
function nested(r, n) {
  const dear = Math.max(1, Math.min(150, n >> 3)), cheap = Math.max(2, Math.min(60, n >> 3))
  return { plays: upTo(n).map((i) => (i % 3 ? dear + r.int(0, cheap - 1) : Math.floor(i / 3) % dear)), prices: [...r.ints(dear, 500000, 1000000), ...r.ints(cheap, 200000, 600000)], k: Math.max(2, Math.min(40, n >> 4)) }
}
export default {
  level: 'very hard',
  sections: ['greedy', 'design'],
  call: {
    name: 'lowestPrice',
    takes: {
      plays: { type: 'int[]', label: 'Play of each evening', min: 0, max: 999, least: 1, upTo: 1000, most: 10 },
      prices: { type: 'int[]', label: 'Price of each set', min: 0, max: 1000000, least: 1, upTo: 1000, most: 6 },
      k: { type: 'int', label: 'Room for sets', min: 1, max: 100, most: 5 },
    },
    gives: 'int',
    valid({ plays, prices }) {
      const far = plays.find((p) => p >= prices.length)
      if (far !== undefined) return `Play ${far} has no price. With ${prices.length} ${prices.length === 1 ? 'price' : 'prices'} the last play is ${prices.length - 1}.`
    },
  },
  examples: [
    { in: { plays: [3, 2, 0, 2, 1, 3, 4, 0, 4, 2], prices: [3, 3, 6, 7, 9], k: 3 }, out: 31, why: 'Every evening with a new set would cost 59. Set 2 stays from evening 1 to the end, set 3 from 0 to 5 and set 4 from 6 to 8. That saves 6 + 6 + 7 + 9. Set 0 is built twice.' },
    { in: { plays: [1, 1, 0, 1], prices: [4, 5], k: 1 }, out: 14, why: 'On evening 1 the set is still on the stage. Then it has to make way for set 0 and is built again: 5 + 4 + 5.' },
    { in: { plays: [0, 2, 1, 0, 2], prices: [2, 6, 3], k: 3 }, out: 11, why: 'There is room for all three sets, so each one is built once.' },
  ],
  hidden: [
    { name: 'A single evening', in: { plays: [0], prices: [7], k: 1 }, breaks: 'Code that expects a second evening to compare with.' },
    { name: 'The same play every evening', in: { plays: [1, 1, 1, 1], prices: [3, 8], k: 1 }, breaks: 'Asking for a free place from one evening to the next. The set just stays on the stage, even if there is room for only one.', catches: ['Needs a place from one evening to the next'] },
    { name: 'Room for the stage only', in: { plays: [0, 1, 0, 0, 1], prices: [4, 6], k: 1 }, breaks: 'Forgetting that the set on the stage takes a place. With k = 1 nothing else can stay.', catches: ['Forgets the set on the stage'] },
    { name: 'The dear one comes back last', in: { plays: [0, 1, 2, 0, 1], prices: [2, 9, 4], k: 2 }, breaks: 'Throwing out what is needed again last. That is right when all prices are equal, but here it is the dear set.', catches: ['Throws out what is needed again last'] },
    { name: 'The cheapest one comes back first', in: { plays: [1, 2, 0, 1, 2, 0], prices: [9, 4, 7], k: 2 }, breaks: 'Throwing out the cheapest set each time. Then the dear ones are in the way, and in the end neither of them was worth it.', catches: ['Throws out the set with the lowest price'] },
    { name: 'The dear one blocks two others', in: { plays: [0, 1, 2, 1, 2, 0], prices: [5, 4, 4], k: 2 }, breaks: 'Keeping the dearest set. It would take up the only other place for four evenings, and the two cheaper ones save more together.', catches: ['Keeps the sets with the highest price first'] },
    { name: 'The second place changes the first', in: { plays: [0, 1, 2, 0, 3, 1, 2, 3], prices: [6, 2, 3, 8], k: 3 }, breaks: 'Filling the places one after the other for good. The second place would need a bar that the first one has taken.', catches: ['Fills one place after the other'] },
    { name: 'A new play every evening', in: { plays: [2, 0, 3, 1], prices: [5, 1, 8, 2], k: 2 }, breaks: 'Code that always finds something to keep. No play comes twice here.' },
    { name: 'Sets that cost nothing', in: { plays: [0, 2, 1, 0, 2, 1, 0], prices: [0, 7, 0], k: 2 }, breaks: 'Taking a price of 0 for “not built yet”, or dividing by a price.' },
    { name: 'A thousand evenings, six plays', size: 1000, make: (r, n) => programme(r, n, 6, 4), breaks: 'Any rule that looks at one price or one date alone. Over a long time each of them pays too much.', catches: ['Throws out what is needed again last', 'Throws out the set with the lowest price', 'Keeps the sets with the highest price first'] },
    { name: 'Largest size, by chance', size: 1000, make: (r, n) => programme(r, n, 200, 100), breaks: 'A table with all possible contents of the house. With 100 places and 200 plays it grows without end.', catches: ['every-content-of-the-house', 'Throws out what is needed again last'] },
    { name: 'Largest size, plays in turn', size: 1000, make: (r, n) => ({ ...programme(r, n, 150, 100), plays: upTo(n).map((i) => i % 150) }), breaks: 'A table with all contents. All 150 plays come back in the same order, so every bar is equally long and only the prices decide.', catches: ['every-content-of-the-house', 'Throws out what is needed again last'] },
    { name: 'Largest size, short and long bars', size: 1000, make: (r, n) => nested(r, n), breaks: 'Keeping the dearest sets first, or a table with all contents. The dear plays come back after a long time and block many others.', catches: ['every-content-of-the-house', 'Keeps the sets with the highest price first'] },
    { name: 'Largest size, all different', size: 1000, make: (r, n) => ({ plays: r.shuffle(upTo(n)), prices: Array(n).fill(1000000), k: 100 }), want: ({ plays }) => 1000000 * plays.length, breaks: 'A table with all contents, although nothing ever comes back. And a start value for “very dear” that is below a billion.', catches: ['every-content-of-the-house'] },
  ],
  random(r, n) {
    if (n) return programme(r, n, Math.max(2, Math.min(200, n >> 2)), Math.max(1, Math.min(100, n >> 3)))
    const kinds = r.int(1, 5)
    return { plays: r.ints(r.int(1, 10), 0, kinds - 1), prices: r.ints(kinds, 0, 9), k: r.int(1, 4) }
  },
  approaches: [{ code: { js: `
function lowestPrice(plays, prices, k) {
  const n = plays.length, goal = n - 1, last = Array(prices.length).fill(-1);
  const before = Array(n).fill(-1), after = Array(n).fill(-1);
  let total = 0;
  plays.forEach((play, i) => {
    const earlier = last[play];
    last[play] = i;
    if (earlier >= 0 && earlier === i - 1) return;
    total += prices[play];                         //@ total
    if (earlier < 0) return;
    before[i] = earlier + 1;                       //@ bar
    after[earlier + 1] = i;                        //@ bar
  });
  const save = plays.map((play) => prices[play]);
  const idle = Array(n).fill(0), kept = Array(n).fill(false), height = Array(n).fill(0);
  for (let t = 1; t < n; t++) {
    height[t] = height[t - 1];
    if (before[t] >= 0) height[t] = Math.min(height[t], height[before[t]] - save[t]);
  }

  for (let place = 1; place < k; place++) {
    const far = Array(n).fill(Infinity), came = Array(n).fill(-1);
    const bar = Array(n).fill(false), done = Array(n).fill(false);
    far[0] = 0;
    for (let round = 0; round < n; round++) {
      let u = -1;
      for (let t = 0; t < n; t++) if (!done[t] && (u < 0 || far[t] < far[u])) u = t;
      done[u] = true;
      const moves = [];
      if (u < goal) moves.push([u + 1, 0, false]);
      if (u > 0 && idle[u - 1] > 0) moves.push([u - 1, 0, false]);
      if (after[u] >= 0 && !kept[after[u]]) moves.push([after[u], -save[after[u]], true]);
      if (before[u] >= 0 && kept[u]) moves.push([before[u], save[u], true]);
      for (const [t, price, byBar] of moves) {
        const ahead = far[u] + price + height[u] - height[t];
        if (ahead >= far[t]) continue;
        far[t] = ahead;                            //@ find
        came[t] = u;                               //@ find
        bar[t] = byBar;                            //@ find
      }
    }
    for (let t = 0; t < n; t++) height[t] += far[t];
    if (height[goal] === 0) break;                 //@ enough
    total += height[goal];                         //@ keep
    for (let t = goal; t > 0; t = came[t]) {
      const u = came[t];
      if (bar[t]) kept[Math.max(u, t)] = u < t;    //@ keep
      else if (u < t) idle[u]++;
      else idle[t]--;
    }
  }
  return total;                                    //@ end
}
` } }],
}
