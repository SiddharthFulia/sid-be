// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const upTo = (m) => (m === 1 ? 'key 1' : m === 2 ? 'the keys 1 and 2' : `the keys 1 to ${m}`)
export default {
  level: 'very hard',
  sections: ['range-queries'],
  call: {
    name: 'doorNobodyStopsAt',
    takes: { keys: { type: 'int[]', label: 'Keys on the wire', min: 1, max: 100000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
    valid: ({ keys }) => (keys.every((key) => key <= keys.length) ? undefined : `With ${some(keys.length, 'key')} on the wire, each number has to be from 1 to ${keys.length}.`),
  },
  examples: [
    { in: { keys: [4, 5, 5, 6, 2, 1, 2, 3] }, out: 5, why: 'The 4 alone stops at door 1, the 1 alone at door 2, the piece 2, 1 at door 3, and the last four keys at door 4. For door 5 a piece needs the keys 1 to 4 and no 5. But the only 4 hangs in front of both 5s, and the 1 behind them.' },
    { in: { keys: [1, 1] }, out: 1, why: 'Every piece has a key for door 1. With each of them you get to door 2.' },
    { in: { keys: [2, 1, 3] }, out: 5, why: 'The 2 alone stops at door 1, the 1 alone at door 2, both together at door 3, and the whole wire at door 4. Nobody gets to door 5.' },
  ],
  hidden: [
    { name: 'A single key', in: { keys: [1] }, breaks: 'Taking for granted that somebody stops at door 1. The only piece there is has a key for it.', catches: ['Is sure that somebody stops at door 1'] },
    { name: 'Nothing for the first door', in: { keys: [3, 2, 2] }, breaks: 'Mixing up “never seen” with “seen since then”. Without a 1 everybody stops at door 1, so nobody gets to door 2.', catches: ['Takes a missing key for one that is there'] },
    { name: 'Downwards', in: { keys: [3, 2, 1] }, breaks: 'Looking only at pieces that end at a key m. For doors 2 and 3 the right piece hangs behind the last such key.', catches: ['Forgets the piece behind the last key'] },
    { name: 'The first key alone', in: { keys: [1, 2, 2] }, breaks: 'Looking only between two equal keys. For door 2 you need the piece in front of the first 2.', catches: ['Forgets the piece in front of the first key'] },
    { name: 'One wrong neighbour', in: { keys: [1, 2, 4, 3] }, breaks: 'Asking for the next smaller key only. Behind the 4 hangs a 3, but 1 and 2 hang in front of it.', catches: ['Asks for the next smaller key only'] },
    { name: 'The old one decides', in: { keys: [4, 5, 3, 1, 2, 5] }, breaks: 'Losing the smallest note on the way up the tree. Between the two 5s hang 1, 2 and 3, but the only 4 came before them.', catches: ['Counts on from the whole wire'] },
    { name: 'The largest answer', in: { keys: [2, 1] }, breaks: 'Ending the search at door n + 1. With both keys you stop at door 3, which leaves door 4.', catches: ['Ends the search at door n + 1'] },
    { name: 'Everything there, but in the way', in: { keys: [2, 3, 3, 1] }, breaks: 'Counting on from the whole wire, which stops at door 4. A piece with 1 and 2 always has the 3s between them.', catches: ['Counts on from the whole wire'] },
    { name: 'Largest size, in order', size: 100000, make: (r, n) => ({ keys: range(1, n + 1) }), want: ({ keys }) => keys.length + 2, breaks: 'Cutting out every piece. All doors up to 100,001 have somebody in front of them, each with one piece only.', catches: ['every-piece', 'Ends the search at door n + 1', 'Forgets the piece in front of the first key'] },
    { name: 'Largest size, backwards', size: 100000, make: (r, n) => ({ keys: range(1, n + 1).reverse() }), want: ({ keys }) => keys.length + 2, breaks: 'The same from the other side: the right piece for each door hangs at the far end.', catches: ['every-piece', 'Forgets the piece behind the last key'] },
    { name: 'Largest size, one door blocked', size: 100000, make(r, n) { const m = n - (n >> 2), half = n >> 1; return { keys: [...range(1, half + 1), m, ...range(half + 1, m), ...range(m + 1, n + 1)] } }, want: ({ keys: { length: n } }) => n - (n >> 2), breaks: 'Every shortcut that trusts the whole wire. Key 75,000 hangs in the middle of the smaller ones and separates them.', catches: ['every-piece', 'Counts on from the whole wire', 'Asks for the next smaller key only'] },
    { name: 'Largest size, round and round', size: 100000, make: (r, n) => ({ keys: range(0, n).map((i) => (i % Math.min(317, n)) + 1) }), breaks: 'Looking through the keys between two equal ones each time. There are 100,000 such pieces with 316 keys each.', catches: ['every-piece'] },
    { name: 'Largest size, one kind of key', size: 100000, make: (r, n) => ({ keys: Array(n).fill(1) }), want: () => 1, breaks: 'Being sure that door 1 stops somebody. All 100,000 keys open it.', catches: ['every-piece', 'Is sure that somebody stops at door 1'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Everything that needs an order on the wire. Small numbers hang there often here, large ones hardly ever.', catches: ['every-piece', 'Counts on from the whole wire'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ keys: range(0, n).map(() => r.int(1, r.int(1, n))) }),
  worst: (n) => ({ keys: range(1, n + 1) }),
  approaches: [{ code: { js: `
function doorNobodyStopsAt(keys) {
  const n = keys.length;                                          //@ ones
  if (keys.every((key) => key === 1)) return 1;                   //@ ones only
  let size = 1;                                                   //@ begin
  while (size < n + 2) size *= 2;                                 //@ begin
  const last = new Int32Array(2 * size);                          //@ begin
  last[size] = n + 1;                                             //@ begin
  const stop = Array(n + 2).fill(false);                          //@ begin
  for (let place = 1; place <= n; place++) {                      //@ ask
    const key = keys[place - 1];                                  //@ ask
    let low = n + 1;                                              //@ ask
    for (let node = size + key; node > 1; node >>= 1) {           //@ ask
      if (node & 1 && last[node - 1] < low) low = last[node - 1]; //@ ask
    }
    if (low > last[size + key]) stop[key] = true;                 //@ ask found
    last[size + key] = place;                                     //@ note
    for (let node = (size + key) >> 1; node > 0; node >>= 1) {    //@ note
      last[node] = Math.min(last[2 * node], last[2 * node + 1]);  //@ note
    }
  }
  let low = last[size + 1];                                       //@ rest
  for (let door = 2; door <= n + 1; door++) {                     //@ rest
    if (!stop[door] && low <= last[size + door]) return door;     //@ rest done
    low = Math.min(low, last[size + door]);                       //@ on
  }
  return n + 2;                                                   //@ all
}
` } }],
}
