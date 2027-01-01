// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const falling = (n) => range(0, n).map((i) => n - i)
export default {
  level: 'hard',
  sections: ['backtracking'],
  call: {
    name: 'roundsLater',
    takes: {
      bells: { type: 'int[]', label: 'Order that is ringing now', min: 1, max: 100000, least: 1, upTo: 100000, most: 7 },
      k: { type: 'long', label: 'Rounds later k', min: 0, max: 1000000000000000, most: 40 },
    },
    gives: 'int[]',
    valid: ({ bells }) => (new Set(bells).size === bells.length && bells.every((x) => x <= bells.length) ? undefined : `Bells: each number from 1 to ${bells.length} has to be there once.`),
  },
  examples: [
    { in: { bells: [2, 5, 1, 4, 3], k: 10 }, out: [3, 1, 5, 4, 2], why: 'Three rounds later 2 5 4 1 3 rings, and one round after that 2 5 4 3 1. That is the last order with a 2 in front, so the next one is 3 1 2 4 5. From there it takes another 5 rounds.' },
    { in: { bells: [3, 2, 4, 1], k: 1 }, out: [3, 4, 1, 2], why: 'Behind the 3 the 2 is used up, because 4 1 is the last order for the other two. So the 4 comes second, and the rest rises.' },
    { in: { bells: [4, 2, 1, 3], k: 20 }, out: [4, 3, 2, 1], why: 'After 3 more rounds the last order rings, and the ringing ends there.' },
  ],
  hidden: [
    { name: 'A single bell', in: { bells: [1], k: 5 }, breaks: 'Running past the front of the list. One bell has one order, and the ringing is over at once.' },
    { name: 'Zero rounds later', in: { bells: [2, 1, 3], k: 0 }, breaks: 'Taking a step in any case, or beginning at the front of the dictionary. Nothing changes here.', catches: ['Counts from the beginning of the dictionary'] },
    { name: 'The ringing ends before', in: { bells: [4, 3, 1, 2], k: 3 }, breaks: 'Beginning again with the first order. The falling order comes after one round, and it is the last.', catches: ['Begins again when the orders are used up'] },
    { name: 'Just reaches the last order', in: { bells: [4, 1, 3, 2], k: 4 }, breaks: 'Counting the round that is ringing now as the first of the k. Then one round is missing.', catches: ['Counts the present round as the first'] },
    { name: 'One step that moves everything', in: { bells: [1, 5, 4, 3, 2], k: 1 }, breaks: 'Losing what is carried over. Each of the last four places is full, so the single step goes through to the front.', catches: ['Loses what is carried over'] },
    { name: 'Twenty bells, one step', in: { bells: [1, ...range(0, 19).map((i) => 20 - i)], k: 1 }, breaks: 'Believing that only the last 18 places can change. They are full, and so is the one before them, so the first bell changes.', catches: ['Changes the last 18 places only', 'Loses what is carried over'] },
    { name: 'More rounds than 32 bits hold', size: 14, make: (r, n) => ({ bells: [2, 1, ...range(3, n + 1)], k: 5000000000 }), breaks: 'Keeping k in 32 bits. Of 5,000,000,000 rounds only 705,032,704 are left there.', catches: ['Keeps k in 32 bits', 'round-by-round'] },
    { name: 'Twenty bells, a quadrillion rounds', size: 20, make: (r, n) => ({ bells: range(1, n + 1), k: 1000000000000000 }), breaks: 'Keeping k in 32 bits, or going round by round. Here 18 places change at once.', catches: ['Keeps k in 32 bits', 'round-by-round'] },
    { name: 'Largest size, rising', size: 100000, make: (r, n) => ({ bells: range(1, n + 1), k: 1000000000000000 }), breaks: 'Going round by round. Only the last 18 bells change their places, but that takes a quadrillion steps.', catches: ['round-by-round', 'Keeps k in 32 bits'] },
    { name: 'Largest size, one step through all', size: 100000, make: (r, n) => ({ bells: [1, ...falling(n).slice(0, n - 1)], k: 1 }), want: ({ bells }) => [2, 1, ...range(3, bells.length + 1)], breaks: 'Stopping the carry after 18 places. One single round changes all 100,000 places here.', catches: ['Changes the last 18 places only', 'Loses what is carried over'] },
    { name: 'Largest size, through all and on', size: 100000, make: (r, n) => ({ bells: [...range(1, (n >> 1) + 1), ...falling(n).slice(0, n - (n >> 1))], k: 1000000000000000 }), breaks: 'Taking the smallest bell from the front of a list, 50,000 times. Each time all the others move up. Going round by round would never end.', catches: ['round-by-round', 'Changes the last 18 places only', 'Keeps k in 32 bits'] },
    { name: 'Largest size, at the last order', size: 100000, make: (r, n) => ({ bells: falling(n), k: 1000000000000000 }), want: ({ bells }) => bells, breaks: 'Beginning again when the orders are used up. The carry runs out at the front here, and the falling order stays.', catches: ['Begins again when the orders are used up'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going round by round, and working out the place of the whole order in the dictionary. That number can have 456,574 digits.', catches: ['round-by-round'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ bells: r.shuffle(range(1, n + 1)), k: n > 8 ? r.int(1000000, 1000000000000000) : r.int(0, r.pick([3, 12, 40])) }),
  worst: (n) => ({ bells: [1, ...falling(n).slice(0, n - 1)], k: 1000000000000000 }),
  approaches: [{ code: { js: `
function roundsLater(bells, k) {
  const behind = [], digits = [];               //@ begin
  let at = bells.length, carry = k;             //@ begin
  while (carry > 0 && at > 0) {
    at--;                                       //@ add
    let place = 0, high = behind.length;        //@ add
    while (place < high) {                      //@ add
      const mid = (place + high) >> 1;
      if (behind[mid] < bells[at]) place = mid + 1;
      else high = mid;
    }
    if (place === behind.length) behind.push(bells[at]);  //@ add
    else behind.splice(place, 0, bells[at]);    //@ add
    digits.push((place + carry) % behind.length);  //@ add
    carry = Math.floor((place + carry) / behind.length);  //@ add
  }
  behind.reverse();                             //@ turn
  if (carry > 0) {                              //@ turn
    return behind;                              //@ over
  }
  const row = bells.slice(0, at);               //@ keep
  while (digits.length) {
    const digit = digits.pop();                 //@ ring
    row.push(digit ? behind.splice(-1 - digit, 1)[0] : behind.pop());  //@ ring
  }
  return row;                                   //@ end
}
` } }],
}
