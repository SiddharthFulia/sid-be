// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function crowded(r, n) {
  const needs = r.list(n, () => upTo(n).filter(() => r.int(0, 1)))
  return { pay: needs.map(() => r.int(1, 1000000)), needs, prices: r.list(n, () => r.int(1, 950000)) }
}
function row(n) {
  const half = Math.max(1, n >> 1), rest = n - half
  return { pay: [...upTo(half).map(() => 1000), ...upTo(rest).map(() => 2)], needs: [...upTo(half).map((i) => (i < half - 1 ? [i, i + 1] : [i])), ...upTo(rest).map(() => [0])], prices: upTo(half).map((t) => (t < half - 1 ? 1000 : 1000 + rest)) }
}
export default {
  level: 'hard',
  sections: ['greedy'],
  call: {
    name: 'largestGain',
    takes: {
      pay: { type: 'int[]', label: 'What each order brings', min: 1, max: 1000000, least: 1, upTo: 200, most: 5 },
      needs: { type: 'int[][]', label: 'Tins each order needs', min: 0, max: 199, least: 1, upTo: 200, most: 5 },
      prices: { type: 'int[]', label: 'Price of each tin', min: 1, max: 1000000, least: 1, upTo: 200, most: 5 },
    },
    gives: 'int',
    valid({ pay, needs, prices }) {
      if (needs.length !== pay.length) return `There are ${pay.length} orders, so ${pay.length} lists of tins are needed.`
      for (const [o, tins] of needs.entries()) {
        if (tins.some((t) => t >= prices.length)) return `Order ${o} needs a tin that does not exist. The last one is ${prices.length - 1}.`
        if (new Set(tins).size < tins.length) return `Order ${o} names a tin twice.`
      }
    },
  },
  examples: [
    { in: { pay: [10, 9, 8, 5], needs: [[0, 1], [0, 2, 3], [0, 1], [3]], prices: [12, 5, 10, 2] }, out: 4, why: 'Accept orders 0, 2 and 3. They bring 10 + 8 + 5 = 23, and tins 0, 1 and 3 cost 12 + 5 + 2 = 19.' },
    { in: { pay: [3, 6], needs: [[0], [1, 0]], prices: [7, 4] }, out: 0, why: 'Not even both orders together pay for the tins. So the bakery accepts none and gains nothing.' },
    { in: { pay: [4, 11, 2], needs: [[1], [1], []], prices: [20, 9] }, out: 8, why: 'All three are worth it: 17 in all, and only tin 1 is bought. Order 2 needs no tin.' },
  ],
  hidden: [
    { name: 'A single order that pays', in: { pay: [9], needs: [[1]], prices: [50, 3] }, breaks: 'Buying every tin there is. Nobody needs the dear one.', catches: ['Accepts every order and buys every tin'] },
    { name: 'Nothing is worth it', in: { pay: [3, 4], needs: [[0], [1]], prices: [5, 9] }, breaks: 'Giving back a loss. Nobody has to accept anything, so the gain is never below 0.', catches: ['Accepts every order and buys every tin'] },
    { name: 'Only together', in: { pay: [6, 6, 6], needs: [[0], [0], [0]], prices: [15] }, breaks: 'Looking at the orders one by one. None of them pays for the tin, not even two do, but three leave something over.', catches: ['Buys the tins for each order again', 'Goes through the orders once', 'Goes on until no single order pays'] },
    { name: 'One carries the other', in: { pay: [4, 20], needs: [[0], [0]], prices: [10] }, breaks: 'Deciding in the order of the list. Order 0 becomes worth it only after order 1 has paid for the tin.', catches: ['Goes through the orders once', 'Buys the tins for each order again'] },
    { name: 'A payment has to move', in: { pay: [5, 5], needs: [[0, 1], [0]], prices: [5, 5] }, breaks: 'Leaving payments where they are. Order 0 pays for tin 0, then order 1 finds it paid for and seems to gain 5.', catches: ['Never moves a payment'] },
    { name: 'A payment moves twice', in: { pay: [4, 4, 7], needs: [[0, 1], [1, 2], [0]], prices: [4, 4, 6] }, breaks: 'Moving a payment only if its order has another open tin itself. Here order 2 pushes order 0, and order 0 pushes order 1.', catches: ['Never moves a payment', 'Moves a payment only once'] },
    { name: 'Exactly as much as it costs', in: { pay: [4, 3, 1], needs: [[0], [0], []], prices: [7] }, breaks: 'Losing the order that needs no tin. The other two bring just what their tin costs.', catches: ['Never looks at orders without tins'] },
    { name: 'One dear tin for two groups', in: { pay: [8, 3, 9, 2], needs: [[0, 1], [1], [0, 2], [2, 3]], prices: [10, 4, 3, 9] }, breaks: 'Accepting everything as soon as the whole is worth it. Without the last order more is left.', catches: ['Accepts every order and buys every tin', 'Goes through the orders once'] },
    { name: 'The largest and the smallest amounts', in: { pay: [1000000, 1], needs: [[0], [1]], prices: [1, 1000000] }, breaks: 'Paying coin by coin, or putting good and bad orders into one pot. Only the first one is worth it.', catches: ['Accepts every order and buys every tin'] },
    { name: 'Middle size, by chance', size: 60, make: 'random', breaks: 'Trying every choice. 60 orders already have more than a quintillion of them.', catches: ['try-every-choice'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Trying every choice, or deciding order by order. Many orders are worth it only with others.', catches: ['try-every-choice', 'Never moves a payment', 'Moves a payment only once'] },
    { name: 'Largest size, everybody needs a lot', size: 200, make: (r, n) => crowded(r, n), breaks: 'Trying every choice. Each order needs about half of all tins, so there are 20,000 links.', catches: ['try-every-choice', 'Buys the tins for each order again'] },
    { name: 'Largest size, one long row', size: 200, make: (r, n) => row(n), want: ({ pay }) => pay.length - Math.max(1, pay.length >> 1), breaks: 'Moving a payment only to a tin beside it. Here it has to go through a row of 100 tins until one is open.', catches: ['try-every-choice', 'Never moves a payment', 'Moves a payment only once'] },
  ],
  random(r, n) {
    const m = n ?? r.int(1, 5), k = n ?? r.int(1, 4), top = n ? 1000000 : 12, most = n ? 5 : 3
    const needs = r.list(m, () => r.shuffle(upTo(k)).slice(0, r.int(n ? 1 : 0, Math.min(k, most)))), prices = r.list(k, () => r.int(1, top))
    return { pay: needs.map(() => r.int(1, top)), needs, prices }
  },
  worst: (n) => row(n),
  approaches: [{ code: { js: `
function largestGain(pay, needs, prices) {
  const left = [...pay], still = [...prices];
  const paid = prices.map(() => pay.map(() => 0));   // paid[tin][order]

  function find(start) {
    const came = prices.map(() => -1), via = pay.map(() => -2);
    via[start] = -1;
    const queue = [start];
    for (const order of queue) {
      for (const tin of needs[order]) {
        if (came[tin] >= 0) continue;
        came[tin] = order;
        if (still[tin] > 0) return { goal: tin, came, via };
        for (let other = 0; other < pay.length; other++) {
          if (paid[tin][other] === 0 || via[other] !== -2) continue;
          via[other] = tin;                    // may take its money back from here
          queue.push(other);
        }
      }
    }
    return { goal: -1, came, via };
  }

  for (let start = 0; start < pay.length; start++) {   //@ begin
    while (left[start] > 0) {
      const { goal, came, via } = find(start);
      if (goal < 0) break;                     //@ stuck
      let amount = Math.min(left[start], still[goal]);
      for (let tin = goal; via[came[tin]] >= 0; tin = via[came[tin]]) {
        amount = Math.min(amount, paid[via[came[tin]]][came[tin]]);
      }
      left[start] -= amount;                   //@ pay
      still[goal] -= amount;                   //@ pay
      for (let tin = goal; tin >= 0; ) {
        const order = came[tin];
        paid[tin][order] += amount;            //@ pay
        tin = via[order];
        if (tin >= 0) paid[tin][order] -= amount;   //@ move
      }
    }
  }
  return left.reduce((a, b) => a + b, 0);      //@ end
}
` } }],
}
