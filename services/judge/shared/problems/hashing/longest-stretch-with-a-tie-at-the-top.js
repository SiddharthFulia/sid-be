// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const blocks = (n) => { const top = Math.ceil(n * 0.3), second = Math.floor(n * 0.2); return range(0, n).map((i) => (i < second ? 2 : i < second + top ? 1 : 3 + ((i - second - top) % 18))) }
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'longestTie',
    takes: { sales: { type: 'int[]', label: 'Flavours sold', min: 1, max: 20, least: 1, upTo: 100000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { sales: [4, 7, 7, 9, 7, 4, 9, 7, 9] }, out: 7, why: 'In the last seven sales 7 and 9 come three times each and 4 only once. With one sale more in front 7 comes four times and leads alone.' },
    { in: { sales: [2, 2, 1, 1, 1, 3, 4, 5, 6] }, out: 5, why: 'The sales 1, 3, 4, 5, 6 are five flavours with one scoop each. The tie between 2 and 1 is shorter: 2, 2, 1, 1.' },
    { in: { sales: [8, 8, 8] }, out: 0, why: 'Only one flavour was sold, so there is nobody to share the first place with.' },
  ],
  hidden: [
    { name: 'One sale', in: { sales: [12] }, breaks: 'Taking a stretch with a first place for a tie. It needs two flavours, so the answer is 0.' },
    { name: 'Tied all day', in: { sales: [1, 2, 2, 1] }, breaks: 'Forgetting that the balance is 0 before the first sale. Only from there does the whole day count.', catches: ['Forgets the balance before the first sale', 'Remembers the last place of each balance'] },
    { name: 'The rest is behind', in: { sales: [1, 1, 2, 2, 3, 3, 4] }, breaks: 'Asking that all flavours come equally often. 4 comes only once, and the whole day is still a tie.', catches: ['Asks for all flavours equally often'] },
    { name: 'A third one in front', in: { sales: [4, 3, 1, 1, 1, 3] }, breaks: 'Looking only at the two that are equal. 4 and 3 are so in the first five sales, but 1 comes three times there.', catches: ['Lets two tie behind a third one'] },
    { name: 'The runner-up in the wrong place', in: { sales: [9, 9, 5, 5, 5, 1, 2, 3, 4, 6] }, breaks: 'Comparing the best seller only with the second best of the day. The longest tie is 5, 1, 2, 3, 4, 6.', catches: ['Tries only the second best of the day'] },
    { name: 'Cut in front or behind', in: { sales: [4, 1, 1, 2, 1, 2] }, breaks: 'Cutting sales away until a tie appears. Whether to cut in front or behind cannot be seen at the time.', catches: ['Cuts the ends until there is a tie'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Looking at each of 5 billion stretches once.', catches: ['every-start'] },
    { name: 'Largest size, one flavour', size: 100000, make: (r, n) => ({ sales: Array(n).fill(20) }), want: () => 0, breaks: 'Expecting a second flavour. There is none to compare with.', catches: ['every-start'] },
    { name: 'Largest size, all in turns', size: 100000, make: (r, n) => ({ sales: range(0, n).map((i) => 1 + (i % 20)) }), want: ({ sales }) => sales.length - (sales.length % 20 === 1 ? 1 : 0), breaks: 'Remembering the last place of a balance instead of the first. The balance is 0 again after every 20 sales.', catches: ['every-start', 'Forgets the balance before the first sale', 'Remembers the last place of each balance'] },
    { name: 'Largest size, two blocks and many others', size: 100000, make: (r, n) => ({ sales: blocks(n) }), want: ({ sales }) => { const rest = sales.length - Math.ceil(sales.length * 0.3) - Math.floor(sales.length * 0.2); return rest + Math.ceil(rest / 18) }, breaks: 'Comparing only the two best sellers. They stand side by side, and the longest tie is with flavour 3.', catches: ['every-start', 'Tries only the second best of the day', 'Cuts the ends until there is a tie'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 9), kinds = n ? 20 : r.int(1, 6), best = r.int(1, kinds)
    return { sales: r.list(size, () => (r.chance(n ? 0.15 : 0.35) ? best : r.int(1, kinds))) }
  },
  worst: (n) => ({ sales: blocks(n) }),
  approaches: [{ code: { js: `
function longestTie(sales) {
  const count = new Map();                         //@ top
  for (const flavour of sales) {
    count.set(flavour, (count.get(flavour) ?? 0) + 1);     //@ top
  }
  let top = sales[0], best = 0;                    //@ top
  for (const [flavour, many] of count) {
    if (many > count.get(top)) top = flavour;      //@ top
  }
  for (const rival of count.keys()) {
    if (rival === top) continue;
    const first = new Map([[0, 0]]);               //@ rival
    let balance = 0;                               //@ rival
    for (let i = 0; i < sales.length; i++) {       //@ walk
      if (sales[i] === top) balance++;             //@ up
      else if (sales[i] === rival) balance--;      //@ down
      if (!first.has(balance)) {
        first.set(balance, i + 1);                 //@ note
      } else {
        best = Math.max(best, i + 1 - first.get(balance));         //@ same
      }
    }
  }
  return best;                                     //@ end
}
` } }],
}
