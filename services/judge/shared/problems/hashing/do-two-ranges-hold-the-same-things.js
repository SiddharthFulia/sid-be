// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['range-queries'],
  call: {
    name: 'sameTins',
    takes: {
      shelf: { type: 'int[]', label: 'Shelf', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      orders: { type: 'int[][]', label: 'Orders', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'bool[]',
    valid: ({ shelf, orders }) => {
      const n = shelf.length
      for (const o of orders) {
        if (o.length !== 2 && o.length !== 4) return 'An order has two numbers, place and kind, or four, the ends of two ranges.'
        if (o.length === 2 ? o[0] >= n : o.some((x) => x >= n)) return `The places go from 0 to ${n - 1}.`
        if (o.length === 2 ? o[1] < 1 : o[0] > o[1] || o[2] > o[3]) return o.length === 2 ? 'The kinds begin with 1.' : 'A range begins at its smaller end.'
      }
    },
  },
  examples: [
    { in: { shelf: [5, 2, 5, 3, 4, 2, 5, 5], orders: [[0, 2, 5, 7], [0, 1, 3, 4], [4, 5], [1, 3, 3, 5]] }, out: [true, false, true], why: '5, 2, 5 and 2, 5, 5 are the same tins. 5, 2 and 3, 4 are not. After the exchange the fifth tin is a 5, and 2, 5, 3 meets 3, 5, 2.' },
    { in: { shelf: [1, 1, 2, 2], orders: [[0, 1, 2, 3], [0, 3, 0, 3], [0, 0, 0, 1]] }, out: [false, true, false], why: 'Two tins of kind 1 are not two of kind 2. A range always equals itself. And one tin is not the same as two.' },
  ],
  hidden: [
    { name: 'One tin', in: { shelf: [6], orders: [[0, 0, 0, 0]] }, breaks: 'A range of one place, where the first place is the last one as well. Code that stops before the end sees no tin at all.' },
    { name: 'Equal sums', in: { shelf: [1, 4, 2, 3], orders: [[0, 1, 2, 3], [0, 0, 1, 1]] }, breaks: 'Adding the kinds themselves: 1 + 4 is as much as 2 + 3.', catches: ['Adds the kinds themselves'] },
    { name: 'Equal squares too', in: { shelf: [1, 6, 8, 2, 4, 9], orders: [[0, 2, 3, 5], [0, 9], [1, 4], [2, 2], [0, 2, 3, 5]] }, breaks: 'Adding up the squares of the kinds as well. 1, 6, 8 and 2, 4, 9 both make 15, and their squares both make 101.', catches: ['Adds the kinds and their squares', 'Adds the kinds themselves', 'Forgets the exchanges'] },
    { name: 'Two pairs', in: { shelf: [7, 7, 9, 9], orders: [[0, 1, 2, 3], [0, 0, 2, 2]] }, breaks: 'Joining random numbers with XOR. Two equal ones cancel out, so a pair of 7 looks like a pair of 9.', catches: ['Joins the random numbers with XOR'] },
    { name: 'The same kinds, not equally often', in: { shelf: [3, 3, 8, 8, 8, 3], orders: [[0, 2, 3, 5], [0, 1, 2, 3]] }, breaks: 'Comparing only which kinds there are. 3, 3, 8 and 8, 8, 3 have the same two kinds in other numbers.', catches: ['Compares which kinds there are, not how many', 'Joins the random numbers with XOR'] },
    { name: 'Exchanged and asked again', in: { shelf: [5, 6, 5, 6], orders: [[0, 1, 2, 3], [2, 4], [3, 7], [0, 1, 2, 3], [0, 7], [1, 4], [0, 1, 2, 3]] }, breaks: 'Forgetting an exchange. The same question comes three times, and its answer changes twice. In between 5 and 6 meet 4 and 7, which even have the same sum.', catches: ['Forgets the exchanges', 'Adds the kinds themselves'] },
    { name: 'Exchanged for the same kind', in: { shelf: [4, 4, 4], orders: [[1, 4], [0, 0, 1, 1], [1, 2, 0, 1]] }, breaks: 'Adding the new number without taking the old one away. The second tin then counts twice.', catches: ['Leaves the old tin in the sum'] },
    { name: 'A new kind comes late', in: { shelf: [1000000000, 1], orders: [[1, 999999999], [0, 1, 0, 1], [0, 999999999], [0, 0, 1, 1], [1, 1, 0, 1]] }, breaks: 'Rolling numbers only for the kinds that stand on the shelf at the start. 999,999,999 arrives with an order.', catches: ['Forgets the exchanges'] },
    { name: 'Backwards', in: { shelf: [1, 2, 3, 3, 2, 1], orders: [[0, 2, 3, 5], [0, 4, 1, 5], [0, 5, 0, 2]] }, breaks: 'Comparing the tins place by place. 1, 2, 3 and 3, 2, 1 are the same tins.', catches: ['Compares place by place'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sorting both ranges for each question: 50,000 questions with up to 200,000 tins each.', catches: ['totals-anew: js, python', 'sort-both'], near: ['totals-anew: java, cpp'] },
    { name: 'Largest size, two halves like a mirror', size: 100000, make: (r, n) => {
      const h = Math.floor(n / 2), half = r.ints(h, 1, 500000000), orders = []
      for (let k = 0; orders.length + 4 <= n; k++) { const p = r.int(0, h - 1), a = r.int(0, p), b = r.int(p, h - 1), ask = [a, b, 2 * h - 1 - b, 2 * h - 1 - a]; orders.push([p, 1000000000 - k], ask, [2 * h - 1 - p, 1000000000 - k], ask) }
      return { shelf: [...half, ...[...half].reverse()], orders }
    }, want: ({ orders }) => orders.filter((o) => o.length === 4).map((_, i) => i % 2 === 1), breaks: 'Working all totals out anew after each exchange. There are 50,000 exchanges, and each one is asked about at once.', catches: ['totals-anew: js, python', 'sort-both', 'Compares place by place'], near: ['totals-anew: java, cpp'] },
    { name: 'Largest size, all exchanges at the front', size: 100000, make: (r, n) => {
      const shelf = r.ints(n, 1, 500000000), m = Math.max(1, Math.min(10, n >> 1)), end = shelf.slice(n - m), orders = []
      for (let k = 0; orders.length + m < n; k++) orders.push(...range(0, m).map((j) => [j, k % 2 && !j ? 1000000000 - k : end[(j + k) % m]]), [0, m - 1, n - m, n - 1])
      return { shelf, orders }
    }, want: ({ orders }) => orders.filter((o) => o.length === 4).map((_, i) => i % 2 === 0), breaks: 'Working all totals out anew after each exchange. More than 90,000 exchanges lie in the first ten places, so nearly all totals change every time.', catches: ['totals-anew', 'Compares place by place'] },
    { name: 'Largest size, one kind only', size: 100000, make: (r, n) => ({ shelf: Array(n).fill(1000000000), orders: r.list(n, () => { const long = r.int(1, n), a = r.int(0, n - long), c = r.int(0, n - long); return [a, a + long - 1, c, c + long - (c && r.chance(0.5) ? 0 : 1)].map((x) => Math.min(x, n - 1)) }) }), want: ({ orders }) => orders.map(([a, b, c, d]) => b - a === d - c), breaks: 'XOR once more: 1,000 equal tins cancel out just like 2 do, and only the length tells these ranges apart.', catches: ['sort-both'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), kinds = n ? 1000000000 : r.int(1, 4), shelf = r.ints(size, 1, kinds)
    const ask = () => { const long = r.int(1, size), a = r.int(0, size - long), c = r.chance(0.3) ? a : r.int(0, size - long); return n || r.chance(0.8) ? [a, a + long - 1, c, c + long - 1] : [a, a + long - 1, r.int(0, c), c] }
    return { shelf, orders: r.list(n || r.int(1, 4), () => (r.chance(n ? 0.5 : 0.3) ? [r.int(0, size - 1), r.int(1, kinds)] : ask())) }
  },
  approaches: [{ code: { js: `
function sameTins(shelf, orders) {
  const n = shelf.length, number = new Map(), answers = [];      //@ begin
  const tree = new Array(n + 1).fill(0);           //@ begin
  const numberOf = (kind) => {
    if (!number.has(kind)) number.set(kind, Math.floor(Math.random() * 2 ** 36));
    return number.get(kind);
  };
  const add = (place, change) => {
    for (let i = place + 1; i <= n; i += i & -i) tree[i] += change;
  };
  const sumOf = (count) => {
    let total = 0;
    for (let i = count; i > 0; i -= i & -i) total += tree[i];
    return total;
  };
  const now = [...shelf];
  for (let i = 0; i < n; i++) add(i, numberOf(now[i]));          //@ build
  for (const order of orders) {
    if (order.length === 2) {
      const [place, kind] = order;
      add(place, numberOf(kind) - numberOf(now[place]));         //@ change
      now[place] = kind;                           //@ change
    } else {
      const [a, b, c, d] = order;
      const left = sumOf(b + 1) - sumOf(a);        //@ first
      const right = sumOf(d + 1) - sumOf(c);       //@ second
      answers.push(left === right);                //@ compare
    }
  }
  return answers;                                  //@ end
}
` } }],
}
