// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const inRounds = (n) => { const joins = []; for (let s = 1; s < n; s *= 2) for (let i = 0; i + s < n; i += 2 * s) joins.push([i, i + s]); return joins }
export default {
  level: 'hard',
  sections: ['binary-trees', 'graph-search'],
  call: {
    name: 'strongestAfterJoins',
    takes: {
      charges: { type: 'int[]', label: 'Charge of each battery', min: 0, max: 1000000000, least: 2, upTo: 150000, most: 7 },
      joins: { type: 'int[][]', label: 'Batteries whose crates join', min: 0, max: 149999, least: 1, upTo: 150000, most: 7 },
    },
    gives: 'int[]',
    valid: ({ charges, joins }) => (joins.some((p) => p.length !== 2) ? 'Each join names two batteries.' : joins.some(([a, b]) => a >= charges.length || b >= charges.length) ? `There are ${charges.length} batteries, and the last one has the number ${charges.length - 1}.` : undefined),
  },
  examples: [
    { in: { charges: [20, 7, 26, 30, 5, 18], joins: [[0, 2], [3, 1], [1, 0], [2, 3], [4, 5], [5, 2]] }, out: [13, 15, 10, -1, 9, 7], why: 'The third join is the interesting one. The crates hold 10, 13 and 15, 3. The 15 and the 13 are used and become 7 and 6, so now the 10 is the strongest. After that batteries 2 and 3 lie in the same crate.' },
    { in: { charges: [40, 36, 9], joins: [[0, 1], [2, 1]] }, out: [20, 18], why: 'First 40 and 36 become 20 and 18. Then the 20 and the 9 are used. The 18 lies in the same crate as the 20 and is not touched, so it is the strongest in the end.' },
    { in: { charges: [1, 6, 1], joins: [[2, 2], [0, 2], [0, 1]] }, out: [-1, 0, 3], why: 'A battery always lies in the same crate as itself. Half of 1, rounded down, is 0.' },
  ],
  hidden: [
    { name: 'Two empty batteries', in: { charges: [0, 0], joins: [[1, 0], [0, 1]] }, breaks: 'Taking 0 for a crate without batteries. The first join is a real one, the second is not.' },
    { name: 'Twice the same pair', in: { charges: [90, 4, 8], joins: [[0, 1], [1, 0], [0, 2]] }, breaks: 'Using the strongest battery although nothing is lifted. The 45 must still be there for the last join.', catches: ['Uses a battery also when nothing is lifted'] },
    { name: 'An odd charge', in: { charges: [5, 0], joins: [[0, 1]] }, breaks: 'Rounding up. Half of 5 is 2 here.', catches: ['Rounds the half up'] },
    { name: 'The second crate pays as well', in: { charges: [3, 50], joins: [[0, 1]] }, breaks: 'Halving only the battery of the first crate. The 50 becomes 25.', catches: ['Halves only the strongest of the first crate'] },
    { name: 'A third one is the strongest', in: { charges: [16, 15, 8], joins: [[0, 1], [0, 2], [1, 2], [2, 2]] }, breaks: 'Comparing only the two batteries that were just used. After the second join they hold 4 and 4, and the third one holds 7.', catches: ['Compares only the two that were just used', 'Leaves the used battery on top'] },
    { name: 'The two strongest in one crate', in: { charges: [60, 50, 2], joins: [[0, 1], [2, 0]] }, breaks: 'Pouring first and then halving the two strongest. Both 30 and 25 lie in the same crate, and only one of them is used.', catches: ['Pours first and then halves the two strongest'] },
    { name: 'Battery by its crate', in: { charges: [9, 12, 7, 31], joins: [[0, 1], [2, 3], [3, 1], [0, 2]] }, breaks: 'Moving only the battery that is named. After the third join all four lie in one crate, so the last one is a -1.', catches: ['Moves only the battery that is named'] },
    { name: 'The same one again and again', in: { charges: [1000000000, 1, 1, 1, 1, 1], joins: [[0, 1], [2, 0], [0, 3], [4, 0], [5, 4]] }, breaks: 'Halving each battery only once. The first one is still the strongest every time.', catches: ['Halves only the strongest of the first crate', 'Moves only the battery that is named'] },
    { name: 'Equal charges', in: { charges: [8, 8, 8, 8], joins: [[0, 1], [2, 3], [0, 3], [1, 2]] }, breaks: 'Halving all batteries that are equally strong. Only one of each crate drives the crane.', catches: ['Leaves the used battery on top', 'Moves only the battery that is named'] },
    { name: 'Largest size, by chance', size: 150000, make: (r, n) => ({ charges: r.ints(n, 0, 1000000000), joins: range(0, n).map(() => [r.int(0, n - 1), r.int(0, n - 1)]) }), breaks: 'Looking through a whole crate for its strongest battery. Soon most of the batteries lie in one large crate.', catches: ['lists-that-are-searched', 'Uses a battery also when nothing is lifted', 'Compares only the two that were just used'] },
    { name: 'Largest size, one large crate', size: 150000, make: (r, n) => ({ charges: r.ints(n, 500000000, 1000000000), joins: range(1, n).map((i) => [i, 0]) }), breaks: 'Emptying the crate that is named second, without asking which one is larger. That moves 11 billion batteries.', catches: ['lists-that-are-searched', 'Halves only the strongest of the first crate'] },
    { name: 'Largest size, all equally weak', size: 150000, make: (r, n) => ({ charges: Array(n).fill(0), joins: range(1, n).map((i) => [0, i]) }), want: ({ joins }) => joins.map(() => 0), breaks: 'A tree that never changes its sides. Then all 150,000 batteries hang on one long right edge, and recursion gets too deep.', catches: ['lists-that-are-searched'] },
    { name: 'Largest size, in rounds', size: 150000, make: (r, n) => { const joins = inRounds(n); return { charges: r.ints(n, 0, 1000000000), joins: [...joins, ...range(0, n - joins.length).map(() => [0, n - 1])] } }, breaks: 'Small mistakes that grow. Pairs become fours, fours become eights, and every battery changes its crate 17 times.', catches: ['Leaves the used battery on top', 'Pours first and then halves the two strongest'] },
    { name: 'Largest size, a chain of names', size: 150000, make: (r, n) => ({ charges: r.ints(n, 0, 1000000000), joins: [...range(0, n >> 1).map((i) => [i + 1, i]), ...range(0, n - (n >> 1)).map(() => [0, r.int(0, n >> 1)])] }), breaks: 'Walking from crate to crate through 75,000 old names. Somebody who never shortens this way walks it 75,000 times.', catches: ['lists-that-are-searched'] },
  ],
  random(r, n = r.int(2, 7)) {
    const last = n > 7 ? 1000000000 : r.pick([9, 40, 99])
    return { charges: r.ints(n, 0, last), joins: range(0, n > 7 ? n : r.int(1, 7)).map(() => [r.int(0, n - 1), r.int(0, n - 1)]) }
  },
  worst(n) {
    const h = Math.max(1, n >> 1)
    return { charges: range(0, n).map((i) => 1000000000 - ((i * 7919) % 1000003)), joins: [...inRounds(h), ...range(h, n).map((i) => [i, 0])] }
  },
  approaches: [{ code: { js: `
function strongestAfterJoins(charges, joins) {
  const none = charges.length, answer = [];              //@ begin
  const left = Array(none).fill(none), right = Array(none).fill(none);   //@ begin
  const edge = [...Array(none).fill(1), 0];              //@ begin
  const crate = charges.map((_, i) => i), top = charges.map((_, i) => i);   //@ begin
  for (const [a, b] of joins) {
    const x = find(a), y = find(b);                      //@ find
    if (x === y) {                                       //@ find
      answer.push(-1);                                   //@ same
      continue;
    }
    top[x] = use(top[x]);                                //@ use
    top[y] = use(top[y]);                                //@ use
    top[x] = meld(top[x], top[y]);                       //@ zip
    crate[y] = x;                                        //@ write
    answer.push(charges[top[x]]);                        //@ write
  }
  return answer;                                         //@ end

  function find(x) {
    while (crate[x] !== x) x = crate[x] = crate[crate[x]];   //@ find
    return x;                                            //@ find
  }

  function use(x) {
    const rest = meld(left[x], right[x]);                //@ use
    left[x] = right[x] = none;                           //@ use
    edge[x] = 1;                                         //@ use
    charges[x] >>= 1;                                    //@ use
    return meld(rest, x);                                //@ use
  }

  function meld(a, b) {
    if (a === none) return b;                            //@ zip
    if (b === none) return a;                            //@ zip
    if (charges[b] > charges[a]) [a, b] = [b, a];        //@ zip
    right[a] = meld(right[a], b);                        //@ zip
    if (edge[left[a]] < edge[right[a]]) [left[a], right[a]] = [right[a], left[a]];   //@ zip
    edge[a] = edge[right[a]] + 1;                        //@ zip
    return a;                                            //@ zip
  }
}
` } }],
}
