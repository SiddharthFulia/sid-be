// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'PriceCalendar',
    takes: {
      prices: { type: 'int[]', label: 'Price of each night', min: 0, max: 1000, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 49999, least: 1, upTo: 50000, most: 8 },
    },
    does: { fill: { takes: { first: 'int', last: 'int', price: 'int' } }, sum: { takes: { first: 'int', last: 'int' }, gives: 'int' } },
    valid({ prices, calls }) {
      for (const [verb, a, b, v] of calls) {
        if (a >= prices.length || b >= prices.length) return `Calls: the nights go from 0 to ${prices.length - 1}.`
        if (a > b) return `Calls: ${verb} ${a} ${b} ends before it begins.`
        if (verb === 'fill' && v > 1000) return 'Calls: a price goes from 0 to 1000.'
      }
      return undefined
    },
  },
  examples: [
    { in: { prices: [3, 8, 2, 6, 5, 4, 9, 7], calls: [['fill', 0, 3, 5], ['fill', 2, 3, 1], ['fill', 0, 3, 4], ['sum', 1, 2], ['sum', 3, 7]] }, out: [null, null, null, 8, 29], why: 'The third order covers the first two completely, so nights 0 to 3 cost 4 each. Nights 1 and 2 make 8. Nights 3 to 7 make 4 + 5 + 4 + 9 + 7 = 29.' },
    { in: { prices: [6, 4, 7, 9], calls: [['fill', 0, 3, 0], ['sum', 2, 3], ['fill', 1, 1, 5], ['sum', 0, 2]] }, out: [null, 0, null, 5], why: 'All nights are a present, so nights 2 and 3 cost 0. Then night 1 gets a price of 5 again.' },
    { in: { prices: [1, 2, 3, 4, 5, 6], calls: [['fill', 1, 4, 9], ['fill', 3, 5, 2], ['sum', 0, 3], ['sum', 4, 4]] }, out: [null, null, 21, 2], why: 'The two orders share nights 3 and 4, and there the later one counts: 1, 9, 9, 2, 2, 2.' },
  ],
  cases: [
    { name: 'One night', in: { prices: [12], calls: [['sum', 0, 0], ['fill', 0, 0, 7], ['sum', 0, 0], ['fill', 0, 0, 0], ['sum', 0, 0]] } },
    { name: 'A small order, then a large one over it', in: { prices: [1, 1, 1, 1, 1, 1, 1, 1], calls: [['fill', 2, 2, 9], ['fill', 0, 7, 3], ['sum', 2, 2], ['sum', 0, 3], ['sum', 2, 5]] } },
    { name: 'A large order, then a small one inside', in: { prices: [1, 1, 1, 1, 1, 1, 1, 1], calls: [['fill', 0, 7, 3], ['fill', 5, 5, 9], ['sum', 4, 7], ['sum', 4, 4], ['sum', 0, 7]] } },
    { name: 'Two orders wait below, a third above', in: { prices: [9, 9, 9, 9, 9, 9, 9, 9], calls: [['fill', 0, 1, 2], ['fill', 2, 3, 6], ['fill', 0, 7, 1], ['sum', 1, 2], ['sum', 0, 0], ['sum', 3, 4]] } },
    { name: 'Free nights over an older order', in: { prices: [5, 6, 7, 8], calls: [['fill', 0, 3, 9], ['fill', 0, 3, 0], ['sum', 1, 2], ['fill', 0, 0, 2], ['sum', 0, 1]] } },
    { name: 'The whole season twice', in: { prices: [4, 8, 1, 3, 7], calls: [['fill', 0, 4, 10], ['fill', 0, 4, 6], ['sum', 0, 4], ['sum', 3, 4]] } },
    { name: 'All ranges after three orders', in: { prices: [3, 1, 4, 1, 5], calls: [['fill', 1, 3, 10], ['fill', 0, 1, 7], ['fill', 3, 4, 2], ...range(0, 5).flatMap((a) => range(a, 5).map((b) => ['sum', a, b]))] } },
    { name: 'The highest price everywhere', in: { prices: range(0, 60).map(() => 1000), calls: [['sum', 0, 59], ['fill', 7, 48, 999], ['sum', 0, 59], ['fill', 0, 59, 1000], ['sum', 1, 58]] } },
    { name: 'One question and nothing filled', in: { prices: [6], calls: [['sum', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const large = n > 8, price = () => (r.chance(0.15) ? 0 : r.int(1, large ? 1000 : 9))
    return {
      prices: r.list(n, price),
      calls: r.list(large ? n : r.int(2, 7), () => { const a = r.int(0, n - 1), b = r.int(a, n - 1); return r.chance(0.55) ? ['fill', a, b, price()] : ['sum', a, b] }),
    }
  },
  worst: (n) => ({ prices: range(0, n).map((i) => 1 + (i % 900)), calls: range(0, n).map((i) => (i % 2 ? ['fill', (i * 7) % n, (i * 7) % n, i % 1000] : ['sum', 0, n - 1])) }),
  approaches: [{ code: { js: `
class PriceCalendar {
  constructor(prices) {
    this.size = 1;
    while (this.size < prices.length) this.size *= 2;
    this.sums = Array(2 * this.size).fill(0);
    this.orders = Array(2 * this.size).fill(null);
    prices.forEach((x, i) => { this.sums[this.size + i] = x; });
    for (let i = this.size - 1; i > 0; i--) {
      this.sums[i] = this.sums[2 * i] + this.sums[2 * i + 1];   //@ build
    }
  }
  put(i, nights, price) {
    this.sums[i] = nights * price;                      //@ whole
    this.orders[i] = price;                             //@ whole
  }
  handOn(i, nights) {
    if (this.orders[i] === null) return;
    this.put(2 * i, nights / 2, this.orders[i]);        //@ hand
    this.put(2 * i + 1, nights / 2, this.orders[i]);    //@ hand
    this.orders[i] = null;                              //@ hand
  }
  fill(first, last, price) {
    const visit = (i, lo, hi) => {
      if (first <= lo && hi <= last) return this.put(i, hi - lo + 1, price);
      this.handOn(i, hi - lo + 1);
      const middle = (lo + hi) >> 1;                    //@ cut
      if (first <= middle) visit(2 * i, lo, middle);    //@ cut
      if (last > middle) visit(2 * i + 1, middle + 1, hi);      //@ cut
      this.sums[i] = this.sums[2 * i] + this.sums[2 * i + 1];   //@ join
    };
    visit(1, 0, this.size - 1);
  }
  sum(first, last) {
    const ask = (i, lo, hi) => {
      if (first <= lo && hi <= last) return this.sums[i];       //@ take
      this.handOn(i, hi - lo + 1);
      const middle = (lo + hi) >> 1;                    //@ cut-ask
      return (first <= middle ? ask(2 * i, lo, middle) : 0)     //@ cut-ask
        + (last > middle ? ask(2 * i + 1, middle + 1, hi) : 0); //@ cut-ask
    };
    return ask(1, 0, this.size - 1);                    //@ answer
  }
}
` } }],
}
