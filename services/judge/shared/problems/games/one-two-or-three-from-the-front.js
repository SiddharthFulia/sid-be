// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  sections: ['dp-sequences'],
  call: {
    name: 'leadOfIda',
    takes: { worth: { type: 'int[]', label: 'Worth of each envelope', min: -10000, max: 10000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { worth: [5, 3, -3, 8, 7] }, out: 4, why: 'Ida takes only the 5. The best Paul can do then is 3, −3 and 8, and the 7 is left for Ida: 12 against 8. If she took the 3 as well, he would get 12 out of the other three.' },
    { in: { worth: [4, -7] }, out: 11, why: 'Ida takes the 4, and Paul has to take the bill. 4 − (−7) = 11.' },
    { in: { worth: [-5] }, out: -5, why: 'There is one envelope, and Ida may not pass.' },
  ],
  hidden: [
    { name: 'A single bill', in: { worth: [-6] }, breaks: 'A best lead that starts at 0. Taking nothing is not allowed, so Ida has to pay the 6.', catches: ['Begins the best lead at 0'] },
    { name: 'Money in front of a bill', in: { worth: [8, -3] }, breaks: 'Taking everything because there are no more than three. Ida leaves the bill in the box for Paul.', catches: ['Takes all when three or fewer are left'] },
    { name: 'Nothing but bills', in: { worth: [-4, -1, -6, -2, -5] }, breaks: 'A best lead that starts at 0 once more. Every move costs something here, for both of them.', catches: ['Begins the best lead at 0'] },
    { name: 'A tempting third envelope', in: { worth: [4, 2, 1, 7, 8] }, breaks: 'Taking whatever adds up to the most right now. 4, 2 and 1 make 7, but behind them stand 7 and 8.', catches: ['Takes what is most right now'] },
    { name: 'Ida cannot get ahead', in: { worth: [1, 2, 1, 9] }, breaks: 'Returning the points of Ida. She plays as well as possible and still has less than Paul, so the lead is negative.', catches: ['Returns what Ida has'] },
    { name: 'Seven times the same', in: { worth: [3, 3, 3, 3, 3, 3, 3] }, breaks: 'Adding the lead of the one who moves next. It belongs to the other player, so it has to be taken off.', catches: ['Adds the lead of the other one'] },
    { name: 'Empty envelopes', in: { worth: [0, 0, 0, 0] }, breaks: 'Code that takes a 0 for a missing value. All of them are worth nothing, and the lead is 0.' },
    { name: 'The bill at the very end', in: { worth: [2, 6, 3, -9] }, breaks: 'Not looking ahead to who gets the last envelope. Here Ida takes three, and Paul has to take the bill.' },
    { name: 'Sixty envelopes', size: 60, make: (r, n) => ({ worth: r.ints(n, -50, 99) }), breaks: 'Trying all games. Every further envelope makes the search almost twice as long.', catches: ['try-all-moves'] },
    { name: 'Most envelopes, all with the same', size: 200000, make: (r, n) => ({ worth: Array(n).fill(10000) }), breaks: 'Following a single game to its end by calling a function in a function. 200,000 open calls are too deep.', catches: ['try-all-moves', 'Adds the lead of the other one'] },
    { name: 'Most envelopes, all bills', size: 200000, make: (r, n) => ({ worth: upTo(n).map((i) => -10000 + (i % 7)) }), breaks: 'Mistakes with negative sums. Both take as few as possible, one envelope at a time.', catches: ['try-all-moves', 'Begins the best lead at 0'] },
    { name: 'Most envelopes, by chance', size: 200000, make: 'random', breaks: 'Trying all games, or playing them by a rule of thumb that is wrong once in a while.', catches: ['try-all-moves', 'Takes what is most right now', 'Returns what Ida has'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ worth: r.ints(n, n > 8 ? -10000 : -6, n > 8 ? 10000 : 9) }),
  worst: (n) => ({ worth: upTo(n).map((i) => ((i * 7) % 19) - 6) }),
  approaches: [{ code: { js: `
function leadOfIda(worth) {
  const n = worth.length;
  let after1 = 0, after2 = 0, after3 = 0;            //@ begin
  for (let i = n - 1; i >= 0; i--) {
    let taken = worth[i];                            //@ one
    let best = taken - after1;                       //@ one
    if (i + 1 < n) {
      taken += worth[i + 1];                         //@ two
      best = Math.max(best, taken - after2);         //@ two
    }
    if (i + 2 < n) {
      taken += worth[i + 2];                         //@ three
      best = Math.max(best, taken - after3);         //@ three
    }
    after3 = after2;                                 //@ shift
    after2 = after1;                                 //@ shift
    after1 = best;                                   //@ shift
  }
  return after1;                                     //@ end
}
` } }],
}
