// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sum = (xs) => xs.reduce((a, b) => a + b, 0)
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'greedy'],
  call: {
    name: 'shares',
    takes: { tubes: { type: 'int[][]', label: 'Coins in each tube', min: 1, max: 1000000000, least: 1, upTo: 1000, most: 3 } },
    gives: 'long[]',
    valid: ({ tubes }) => (tubes.some((t) => !t.length) ? 'Each tube needs at least one coin.' : sum(tubes.map((t) => t.length)) > 100000 ? 'At most 100,000 coins in all tubes together.' : undefined),
  },
  examples: [
    { in: { tubes: [[4, 9, 3], [2, 6]] }, out: [13, 11], why: 'You take the 6, the other one the 2. Now you have to take the 3 or the 4, and that opens the 9. In the end you have 6 + 3 + 4.' },
    { in: { tubes: [[1, 10, 1, 10, 1]] }, out: [3, 20], why: 'Whatever end you take, a 10 lies open after it. So you get the three small coins, and the other one gets both large ones.' },
    { in: { tubes: [[5, 8, 7], [6]] }, out: [14, 12], why: 'If you take the 7, the 8 is gone. So take the 6 first. Now the other one has to open the tube, and the 8 is yours: 6 + 8 = 14.' },
  ],
  hidden: [
    { name: 'A single coin', in: { tubes: [[7]] }, breaks: 'Looking for neighbours where there are none. You take the coin, and the other one gets nothing.' },
    { name: 'Each tube with one coin', in: { tubes: [[3], [8], [5]] }, breaks: 'Taking the tubes in the order in which they are given. Here you take the 8, then comes the 5, then the 3.' },
    { name: 'The bait at the end', in: { tubes: [[4], [7, 8, 3]] }, breaks: 'Taking the largest coin in sight each time. Whoever takes the 7 hands over the 8, so the 4 is better here.', catches: ['Always takes the largest coin at an end'] },
    { name: 'A melted coin melts again', in: { tubes: [[1, 2, 3, 9, 1]] }, breaks: 'Going through the tube once without looking back. A melted number can make its neighbour the largest of three.', catches: ['Does not look back after melting'] },
    { name: 'Less than nothing', in: { tubes: [[1, 9, 2], [2, 3, 8, 8, 1]] }, breaks: 'Cutting the melted number off at 0. Having to open such a tube is a loss, and the minus says how large it is.', catches: ['Cuts a melted number off at 0'] },
    { name: 'Equal neighbours', in: { tubes: [[3, 4, 5, 5, 2]] }, breaks: 'Melting only if the middle coin is larger than both. An equal one counts as well: 4, 5, 5 is worth as much as a 4.', catches: ['Melts only a coin that is strictly larger'] },
    { name: 'All coins in one mountain', size: 100000, make: (r, n) => ({ tubes: [upTo(n).map((i) => Math.min(i, n - 1 - i) * 3 + 1 + r.int(0, 2))] }), breaks: 'Searching for the next hill from the left end again after each change. The top of the mountain is 50,000 coins away.', catches: ['search-all-states', 'begin-again-after-each-hill: python', 'Does not look back after melting'], near: ['begin-again-after-each-hill: js, java, cpp'] },
    { name: 'A long slope, then a saw', size: 100000, make: 'worst', breaks: 'Going over the long slope for each tooth of the saw. Nothing melts there, but it is looked at each time.', catches: ['search-all-states', 'begin-again-after-each-hill: python'], near: ['begin-again-after-each-hill: js, java, cpp'] },
    { name: 'Most tubes, by chance', size: 100000, make: 'random', breaks: 'Playing each tube on its own, or keeping the state of 1,000 tubes. Who has to open a tube is decided by all of them together.', catches: ['search-all-states', 'Cuts a melted number off at 0', 'Sorts all coins without melting'] },
    { name: 'Nothing to melt', size: 100000, make: (r, n) => ({ tubes: upTo(10).map(() => { const t = r.ints(Math.max(1, Math.floor(n / 10)), 1, 1000000000).sort((a, b) => a - b); return [...t.filter((_, i) => i % 2).reverse(), ...t.filter((_, i) => !(i % 2))] }) }), breaks: 'Keeping all states. Each tube falls to its middle and rises again, so the largest coin is always free and sorting is enough.', catches: ['search-all-states'] },
  ],
  random: (r, n) => {
    if (!n) { const many = r.int(1, 3); return { tubes: r.list(many, () => r.ints(r.int(1, [6, 5, 3][many - 1]), 1, r.pick([4, 9]))) } }
    const many = Math.min(1000, n), each = Math.max(1, Math.floor(n / many))
    return { tubes: r.list(many, () => r.ints(each, 1, 1000000000)) }
  },
  worst: (n) => { const half = Math.ceil(n / 2); return { tubes: [upTo(n).map((i) => (i < half ? 1000000000 - i : (i - half) % 2 ? 900000000 + i : 1000 - Math.floor((i - half) / 200)))] } },
  approaches: [{ code: { js: `
function shares(tubes) {
  const left = [];                                   //@ begin
  let total = 0, lead = 0;
  for (const tube of tubes) {
    const stack = [];
    for (const coin of tube) {
      total += coin;
      stack.push(coin);                              //@ push
      while (stack.length > 2) {
        const c = stack.at(-1), b = stack.at(-2), a = stack.at(-3);
        if (b < a || b < c) break;
        stack.length -= 2;
        stack[stack.length - 1] = a + c - b;         //@ melt
      }
    }
    for (const x of stack) left.push(x);
  }
  left.sort((a, b) => b - a);                        //@ deal
  left.forEach((x, i) => { lead += i % 2 ? -x : x; });   //@ deal
  return [(total + lead) / 2, (total - lead) / 2];   //@ end
}
` } }],
}
