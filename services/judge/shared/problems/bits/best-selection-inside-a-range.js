// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TOP = 1073741823
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : `${xs[0]}`)
const many = (n) => 5 * n
const stretches = (r, n, size = many(n)) => r.list(size, () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b)] })
export default {
  level: 'very hard',
  sections: ['offline-methods', 'range-queries'],
  call: {
    name: 'strongestChoice',
    takes: {
      amulets: { type: 'int[]', label: 'Amulets on the shelf', min: 0, max: TOP, least: 1, upTo: 30000, most: 6 },
      customers: { type: 'int[][]', label: 'Customers: first and last place', min: 0, max: 29999, least: 1, upTo: 150000, most: 4 },
    },
    gives: 'int[]',
    valid: ({ amulets, customers }) => {
      for (const c of customers) {
        if (c.length !== 2) return 'A customer has two numbers: the first and the last place.'
        if (c[0] > c[1]) return 'The first place must not lie behind the last one.'
        if (c[1] >= amulets.length) return `The places go from 0 to ${amulets.length - 1}.`
      }
    },
  },
  examples: [
    { in: { amulets: [8, 9, 13, 10, 12], customers: [[1, 3], [0, 4], [2, 4]] }, out: [14, 15, 13], why: 'The first customer takes 9, 13 and 10 together, which makes 14. The second one gets 15 with 8, 13 and 10. For the third one 13 alone is best.' },
    { in: { amulets: [6, 6, 1], customers: [[0, 1], [1, 2], [0, 0]] }, out: [6, 7, 6], why: 'Two equal amulets cancel out, so the first customer wears only one. The second one has 6 and 1, which share no power.' },
  ],
  hidden: [
    { name: 'One amulet', in: { amulets: [7], customers: [[0, 0]] }, breaks: 'A stretch of one place, where the first amulet is the last one as well.', catches: ['Leaves out an amulet right at the start'] },
    { name: 'Without any power', in: { amulets: [0, 0, 5], customers: [[0, 1], [1, 2]] }, breaks: 'Asking a 0 for its highest power. It has none, and it must not take a board.' },
    { name: 'The twin comes later', in: { amulets: [9, 4, 9], customers: [[1, 2], [2, 2], [0, 1]] }, breaks: 'Throwing the second 9 away because there is one already. The first two customers cannot reach the old one.', catches: ['Keeps the older number'] },
    { name: 'Pushed out, but not useless', in: { amulets: [6, 5], customers: [[0, 1], [1, 1]] }, breaks: 'Dropping the number that had to make room. What is left of the 6 is a 3, and the first customer needs it.', catches: ['Throws the pushed out number away', 'Forgets that the place moves on too'] },
    { name: 'The first one counts too', in: { amulets: [8, 1, 2], customers: [[0, 2], [1, 2]] }, breaks: 'Comparing places with "behind" and not with "at or behind". The 8 lies right where the first stretch begins.', catches: ['Leaves out an amulet right at the start'] },
    { name: 'One in the middle is left out', in: { amulets: [1, 3, 14], customers: [[0, 2], [0, 1]] }, breaks: 'Choosing only neighbours. 1 and 14 make 15, and the 3 between them would spoil it.', catches: ['Chooses neighbours only'] },
    { name: 'Two that only help together', in: { amulets: [10, 11, 12], customers: [[0, 2], [0, 1]] }, breaks: 'Trying the numbers one after the other. Neither 10 nor 11 makes the 12 stronger, but both together do.', catches: ['Tries each amulet once, the largest first'] },
    { name: 'Too far to the left', in: { amulets: [16, 1, 2], customers: [[1, 2], [2, 2]] }, breaks: 'Giving everybody all amulets up to `last`. The 16 is out of reach for both.', catches: ['Forgets where the stretch begins'] },
    { name: 'The highest power', in: { amulets: [536870911, 536870912], customers: [[0, 0], [1, 1], [0, 1]] }, breaks: 'Boards for 29 powers only. The thirtieth is worth 536,870,912, more than all others together.' },
    { name: 'Largest size, by chance', size: 30000, make: 'random', breaks: 'Working out each stretch anew. In most of them lie thousands of amulets, and each is compared with 30 numbers.', catches: ['each-stretch-anew'] },
    { name: 'Largest size, far more than needed', size: 30000, make: (r, n) => ({ amulets: r.ints(n, 0, TOP), customers: r.list(many(n), () => [r.int(0, Math.floor(n / 10)), n - 1 - r.int(0, Math.floor(n / 10))]) }), breaks: 'Going through nearly the whole shelf for everybody. Any 30 amulets that differ enough would do.', catches: ['each-stretch-anew'] },
    { name: 'Largest size, short stretches', size: 30000, make: (r, n) => ({ amulets: r.ints(n, 0, TOP), customers: r.list(many(n), () => { const a = r.int(0, n - 1); return [a, Math.min(n - 1, a + r.int(0, 9))] }) }), breaks: 'Any slip with the places. Stretches of at most ten amulets show at once if one is too old.', catches: ['Forgets that the place moves on too'] },
    { name: 'Largest size, three kinds', size: 30000, make: (r, n) => ({ amulets: r.list(n, () => r.pick([TOP, 536870912, 1])), customers: r.list(many(n), () => [r.int(0, Math.floor(n / 20)), n - 1 - r.int(0, Math.floor(n / 20))]) }), breaks: 'Hoping that 30 different ones are found soon and the search may stop. Here there are never more than three.', catches: ['each-stretch-anew'] },
    { name: 'Largest size, one long row of pushes', size: 30000, make: (r, n) => ({ amulets: range(0, n).map((i) => (i % 31 ? 2 ** ((i % 31) - 1) : TOP)), customers: stretches(r, n) }), breaks: 'Counting on short ways. Here one new amulet often pushes out another one on many boards in a row.', catches: ['each-stretch-anew'] },
  ],
  random: (r, n) => {
    if (n) return { amulets: r.ints(n, 0, TOP), customers: stretches(r, n) }
    const size = r.int(1, 6)
    return { amulets: r.ints(size, 0, r.pick([3, 7, 15, 15])), customers: stretches(r, size, r.int(1, 3)) }
  },
  approaches: [{ code: { js: `
function strongestChoice(amulets, customers) {
  const asks = amulets.map(() => []);
  customers.forEach(([, last], q) => asks[last].push(q));
  const answers = new Array(customers.length).fill(0);
  const board = new Array(30).fill(0), since = new Array(30).fill(0);   //@ begin
  for (let place = 0; place < amulets.length; place++) {
    let number = amulets[place], age = place;
    while (number > 0) {
      const top = 31 - Math.clz32(number);
      if (board[top] === 0) {
        [board[top], since[top]] = [number, age];   //@ free
        break;
      }
      if (since[top] < age) {
        [board[top], number] = [number, board[top]];   //@ swap
        [since[top], age] = [age, since[top]];   //@ swap
      }
      number ^= board[top];                    //@ on
    }
    for (const q of asks[place]) {
      const first = customers[q][0];           //@ ask
      let power = 0;
      for (let top = 29; top >= 0; top--) {
        if (since[top] >= first && (power ^ board[top]) > power) {
          power ^= board[top];                 //@ join
        }
      }
      answers[q] = power;
    }
  }
  return answers;                              //@ end
}
` } }],
}
