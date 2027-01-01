// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'PetrolPrices',
    takes: {
      prices: { type: 'int[]', label: 'Price at each station', min: 1, max: 999, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 49999, least: 1, upTo: 20000, most: 8 },
    },
    does: { set: { takes: { i: 'int', price: 'int' } }, cheapest: { takes: { first: 'int', last: 'int' }, gives: 'int[]' } },
    valid({ prices, calls }) {
      for (const [verb, a, b] of calls) {
        if (a >= prices.length || (verb === 'cheapest' && b >= prices.length)) return `Calls: the stations go from 0 to ${prices.length - 1}.`
        if (verb === 'cheapest' && a > b) return `Calls: cheapest ${a} ${b} ends before it begins.`
        if (verb === 'set' && (b < 1 || b > 999)) return 'Calls: a price goes from 1 to 999.'
      }
      return undefined
    },
  },
  examples: [
    { in: { prices: [5, 3, 7, 3, 6, 4, 3, 8], calls: [['cheapest', 1, 6], ['set', 3, 9], ['cheapest', 0, 5], ['set', 5, 6], ['cheapest', 2, 5]] }, out: [[3, 3], null, [3, 1], null, [6, 2]], why: 'Stations 1, 3 and 6 have the 3. Then station 3 gets dearer, and in the first six only station 1 is left. At last the prices 7, 9, 6, 6 are asked for: the lowest is 6, twice.' },
    { in: { prices: [4, 4, 4, 4, 4], calls: [['cheapest', 0, 4], ['cheapest', 1, 3], ['set', 2, 1], ['cheapest', 0, 4]] }, out: [[4, 5], [4, 3], null, [1, 1]], why: 'If all are equal, each of them counts, but each one only once. A single lower price makes all others unimportant.' },
    { in: { prices: [150, 149, 152], calls: [['cheapest', 0, 0], ['cheapest', 1, 2]] }, out: [[150, 1], [149, 1]], why: 'A range can be one station. The 149 is outside of the first one.' },
  ],
  cases: [
    { name: 'One station', in: { prices: [7], calls: [['cheapest', 0, 0], ['set', 0, 999], ['cheapest', 0, 0]] } },
    { name: 'The same price in both halves', in: { prices: [2, 5, 5, 2], calls: [['cheapest', 0, 3], ['cheapest', 1, 2], ['cheapest', 0, 2], ['cheapest', 1, 3]] } },
    { name: 'A lower price at the very end', in: { prices: [6, 6, 6, 6, 6, 6, 1], calls: [['cheapest', 0, 6], ['cheapest', 0, 5], ['cheapest', 2, 4]] } },
    { name: 'The lowest price goes, one by one', in: { prices: [1, 8, 1, 8, 1, 8, 8, 1], calls: [['cheapest', 0, 7], ['set', 4, 8], ['cheapest', 0, 7], ['set', 0, 8], ['cheapest', 0, 7], ['cheapest', 3, 6]] } },
    { name: 'A price that joins the lowest one', in: { prices: [3, 4, 5, 6], calls: [['set', 2, 3], ['cheapest', 0, 3], ['set', 3, 3], ['cheapest', 0, 3], ['set', 3, 3], ['cheapest', 1, 3]] } },
    { name: 'All ranges of six stations', in: { prices: [2, 1, 2, 2, 1, 2], calls: range(0, 6).flatMap((a) => range(a, 6).map((b) => ['cheapest', a, b])) } },
    { name: 'Lowest and highest price', in: { prices: [999, 1, 999, 999], calls: [['cheapest', 2, 3], ['cheapest', 0, 3], ['set', 1, 999], ['cheapest', 0, 3]] } },
    { name: 'A single station', in: { prices: [5], calls: [['cheapest', 0, 0]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    const large = n > 8, top = large ? 30 : r.int(2, 5)
    return {
      prices: r.ints(n, 1, large ? 999 : top).map((x) => (large && r.chance(0.5) ? 1 + (x % top) : x)),
      calls: r.list(large ? Math.min(n, 20000) : r.int(1, 7), () => { const a = r.int(0, n - 1); return r.chance(0.4) ? ['set', a, r.int(1, top)] : ['cheapest', a, r.int(a, n - 1)] }),
    }
  },
  worst: (n) => ({ prices: range(0, n).map(() => 7), calls: range(0, Math.min(n, 20000)).map((i) => (i % 2 ? ['set', (i * 7) % n, 7] : ['cheapest', Math.min(1, n - 1), n - 1])) }),
  approaches: [{ code: { js: `
class PetrolPrices {
  constructor(prices) {
    this.size = 1;
    while (this.size < prices.length) this.size *= 2;
    this.low = Array(2 * this.size).fill(Infinity);
    this.times = Array(2 * this.size).fill(0);
    prices.forEach((x, i) => {
      this.low[this.size + i] = x;            //@ base
      this.times[this.size + i] = 1;          //@ base
    });
    for (let i = this.size - 1; i > 0; i--) this.join(i);   //@ build
  }
  join(i) {
    const { low, times } = this, left = low[2 * i], right = low[2 * i + 1];
    low[i] = Math.min(left, right);
    times[i] = (left <= right ? times[2 * i] : 0)       //@ up
      + (right <= left ? times[2 * i + 1] : 0);         //@ up
  }
  set(i, price) {
    i += this.size;
    this.low[i] = price;                      //@ set
    while (i > 1) {
      i >>= 1;
      this.join(i);
    }
  }
  cheapest(first, last) {
    let low = Infinity, count = 0;
    const ask = (i, lo, hi) => {
      if (last < lo || hi < first) return;
      if (first <= lo && hi <= last) {        //@ cover
        if (this.low[i] < low) {
          low = this.low[i];                  //@ lower
          count = this.times[i];              //@ lower
        } else if (this.low[i] === low) {     //@ higher
          count += this.times[i];             //@ equal
        }
        return;
      }
      const middle = (lo + hi) >> 1;
      ask(2 * i, lo, middle);
      ask(2 * i + 1, middle + 1, hi);
    };
    ask(1, 0, this.size - 1);
    return [low, count];                      //@ answer
  }
}
` } }],
}
