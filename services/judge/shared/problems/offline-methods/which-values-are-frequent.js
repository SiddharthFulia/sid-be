// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const least = (n) => { let c = 1; while (c * c < n) c++; return c }
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'favourites',
    takes: { orders: { type: 'int[]', label: 'Orders', min: 1, max: 1000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { orders: [4, 12, 7, 4, 12, 4, 12, 7] }, out: [1, 4, 12], why: 'There are 8 orders, so a favourite needs 3 of them. Flavours 4 and 12 were ordered 3 times each. Flavour 7 was ordered twice, which is not enough, and it is the only other one.' },
    { in: { orders: [5, 8, 6, 5] }, out: [2, 5], why: 'The root of 4 is 2, and flavour 5 was ordered exactly twice. The two others are 8 and 6.' },
  ],
  hidden: [
    { name: 'A single order', in: { orders: [1000000] }, breaks: 'Asking for more than the root. The root of 1 is 1, so one order makes a favourite here.', catches: ['Asks for more than the root'] },
    { name: 'All different', in: { orders: [3, 1, 2] }, breaks: 'Rounding the root down. The root of 3 is 1.7, so one order is not enough, and there is no favourite at all.', catches: ['Rounds the root down'] },
    { name: 'Exactly the root', in: { orders: [2, 2, 2, 9, 9, 9, 6, 6, 6] }, breaks: 'Asking for more than the root. Each of the three flavours has exactly 3 of 9 orders.', catches: ['Asks for more than the root'] },
    { name: 'One flavour, often but not enough', in: { orders: [1, 1, 1, 1, 8, 8] }, breaks: 'Counting orders for the first entry. Flavour 8 was ordered twice, but it is only one flavour.', catches: ['Counts orders instead of flavours'] },
    { name: 'Numbers with more digits', in: { orders: [100, 20, 3, 100, 20, 3, 100, 20, 3] }, breaks: 'Sorting the numbers like words. Then 100 comes before 20, and 20 before 3.', catches: ['Sorts numbers like words'] },
    { name: 'Largest size, every flavour once', size: 100000, make: (r, n) => ({ orders: r.shuffle(range(1, n + 1)) }), want: ({ orders }) => (orders.length === 1 ? [0, orders[0]] : [orders.length]), breaks: 'Walking over all orders for each flavour. There are 100,000 flavours, and none is a favourite.', catches: ['count-each-by-itself'] },
    { name: 'Largest size, as many as possible', size: 100000, make: (r, n) => { const b = Math.floor(Math.sqrt(n)); return { orders: r.shuffle(range(0, b * b).map((i) => 1 + (i % b) * 7)) } }, breaks: 'Asking for more than the root. There are 316 flavours with 316 orders each, so all of them just make it.', catches: ['Asks for more than the root', 'Sorts numbers like words'] },
    { name: 'Largest size, one flavour leads', size: 100000, make: (r, n) => { const lead = Math.floor(n * 0.6); return { orders: r.shuffle([...Array(lead).fill(77), ...range(0, n - lead).map((i) => 1000 + i)]) } }, breaks: 'Multiplying in 32 bits. 60,000 times 60,000 is 3.6 billion, which turns into a negative number there.', catches: ['count-each-by-itself: python', 'Multiplies in 32 bits'], near: ['count-each-by-itself: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Rounding the root down. Many flavours have about 316 orders, and the root is 316.2, so 316 are one too few.', catches: ['count-each-by-itself: python', 'Rounds the root down', 'Counts orders instead of flavours'], near: ['count-each-by-itself: js, java, cpp'] },
  ],
  random(r, size) {
    if (!size) return { orders: r.list(r.int(1, 8), () => r.pick([3, 9, 10, 25])) }
    return { orders: r.list(size, () => (r.int(1, 3) === 1 ? r.int(1, 105) : r.int(1000, 60000))) }
  },
  worst: (n) => ({ orders: range(1, n + 1) }),
  approaches: [{ code: { js: `
function favourites(orders) {
  const n = orders.length, counts = new Map(), good = [];  //@ begin
  let others = 0;                                     //@ begin
  for (const flavour of orders) {
    counts.set(flavour, (counts.get(flavour) || 0) + 1);  //@ count
  }
  for (const [flavour, count] of counts) {
    if (count * count >= n) good.push(flavour);       //@ good
    else others++;                                    //@ other
  }
  return [others, ...good.sort((a, b) => a - b)];     //@ end
}
` } }],
}
