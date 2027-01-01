// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
export default {
  level: 'very hard',
  sections: ['range-queries'],
  call: {
    name: 'kthCheapest',
    takes: {
      prices: { type: 'int[]', label: 'Prices, place by place', min: 1, max: 1000000000, least: 1, upTo: 20000, most: 8 },
      customers: { type: 'int[][]', label: 'Customers: [first, last, k]', min: 0, max: 20000, least: 1, upTo: 20000, most: 4 },
    },
    gives: 'int[]',
    valid({ prices, customers }) {
      for (const c of customers) {
        if (c.length !== 3) return 'Customers: each one needs three numbers, the first place, the last place and k.'
        const [first, last, k] = c
        if (first > last) return `Customers: ${first} to ${last} ends before it begins.`
        if (last >= prices.length) return `Customers: there is no place ${last}. The last one is ${prices.length - 1}.`
        if (k < 1 || k > last - first + 1) return `Customers: from ${first} to ${last} there ${last === first ? 'is 1 present' : `are ${last - first + 1} presents`}, so k = ${k} is not possible.`
      }
    },
  },
  examples: [
    { in: { prices: [60, 20, 70, 30, 50, 10, 80, 40], customers: [[1, 5, 2], [2, 6, 4], [5, 7, 2]] }, out: [20, 70, 40], why: 'Places 1 to 5 hold 20, 70, 30, 50 and 10. The cheapest costs 10, the second cheapest 20. Places 2 to 6 sorted are 10, 30, 50, 70, 80, and the fourth is 70.' },
    { in: { prices: [15, 15, 42, 15, 25], customers: [[0, 4, 2], [1, 3, 3], [2, 4, 2], [2, 2, 1]] }, out: [15, 42, 25, 42], why: 'Three presents cost 15, and each of them counts. So the second cheapest of all costs 15 as well.' },
  ],
  cases: [
    { name: 'One present', in: { prices: [9], customers: [[0, 0, 1]] } },
    { name: 'All prices equal', in: { prices: [5, 5, 5, 5], customers: [[0, 3, 1], [0, 3, 4], [1, 2, 2]] } },
    { name: 'From cheap to dear', in: { prices: [11, 12, 13, 14, 15, 16], customers: [[0, 5, 1], [0, 5, 6], [2, 4, 2], [1, 5, 4]] } },
    { name: 'From dear to cheap', in: { prices: [16, 15, 14, 13, 12, 11], customers: [[0, 5, 1], [0, 5, 6], [2, 4, 2], [1, 5, 4]] } },
    { name: 'Cheapest and dearest of a stretch', in: { prices: [40, 90, 10, 70, 60, 30], customers: [[0, 1, 1], [0, 1, 2], [3, 5, 1], [3, 5, 3]] } },
    { name: 'Two prices only', in: { prices: [8, 3, 8, 3, 3, 8, 8], customers: [[0, 6, 3], [0, 6, 4], [1, 4, 3], [2, 5, 3]] } },
    { name: 'Prices with one, two and three digits', in: { prices: [100, 9, 25, 7, 110], customers: [[0, 4, 1], [0, 4, 2], [0, 4, 3], [0, 4, 4]] } },
    { name: 'The same stretch for everybody', in: { prices: [31, 77, 12, 58, 23, 90, 44], customers: [[1, 5, 1], [1, 5, 2], [1, 5, 3], [1, 5, 5]] } },
    { name: 'The largest price', in: { prices: [1000000000, 1, 999999999], customers: [[0, 2, 3], [0, 2, 2], [0, 1, 1]] } },
    { name: 'The same price twice at the end', in: { prices: [4, 2, 2], customers: [[0, 2, 2]] } },
  ],
  large: [1000, 20000],
  random(r, size) {
    const n = size ?? r.int(1, 8), top = size === undefined ? r.pick([4, 9, 60]) : r.pick([300, 1000000000])
    return {
      prices: r.list(n, () => r.int(1, top)),
      customers: r.list(size ?? r.int(1, 4), () => { const a = r.int(0, n - 1), b = r.int(0, n - 1), first = Math.min(a, b), last = Math.max(a, b); return [first, last, r.int(1, last - first + 1)] }),
    }
  },
  worst: (n) => ({ prices: range(0, n).map((i) => 1 + ((i * 7919) % 20011) * 40000), customers: range(0, n).map((q) => { const first = q % Math.max(1, Math.floor(n / 9)), last = n - 1 - (q % Math.max(1, Math.floor(n / 11))); return [first, last, last - first + 1 - (q % Math.max(1, Math.floor(n / 7)))] }) }),
  approaches: [{ code: { js: `
function kthCheapest(prices, customers) {
  const values = [...new Set(prices)].sort((a, b) => a - b);   //@ values

  function deal(pile, lo, hi) {
    if (hi - lo === 1) return null;
    const mid = (lo + hi) >> 1, cheap = [], dear = [], before = [0];
    for (const price of pile) {
      (price < values[mid] ? cheap : dear).push(price);   //@ deal
      before.push(cheap.length);                 //@ before
    }
    return { before, cheap: deal(cheap, lo, mid), dear: deal(dear, mid, hi) };
  }

  const top = deal(prices, 0, values.length);
  return customers.map(([first, last, k]) => {   //@ end
    let pile = top, lo = 0, hi = values.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      const a = pile.before[first], b = pile.before[last + 1];   //@ count
      if (k <= b - a) {
        [first, last, pile, hi] = [a, b - 1, pile.cheap, mid];   //@ left
      } else {
        [first, last, k] = [first - a, last - b, k - (b - a)];   //@ right
        [pile, lo] = [pile.dear, mid];           //@ right
      }
    }
    return values[lo];                           //@ save
  });
}
` } }],
}
