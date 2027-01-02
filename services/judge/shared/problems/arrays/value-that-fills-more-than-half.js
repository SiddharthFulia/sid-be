// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'findWinner',
    takes: { votes: { type: 'int[]', label: 'Votes', min: 0, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
    valid({ votes }) {
      const count = new Map()
      for (const v of votes) count.set(v, (count.get(v) ?? 0) + 1)
      if (![...count.values()].some((n) => 2 * n > votes.length)) return 'Votes: one candidate needs more than half of all votes.'
    },
  },
  examples: [
    { in: { votes: [6, 6, 2, 2, 2, 6, 4, 6, 6] }, out: 6, why: 'Candidate 6 has 5 of the 9 votes. Candidate 2 has the longest row without a gap, but only 3 votes.' },
    { in: { votes: [7, 7, 3] }, out: 7, why: '2 of 3 votes are more than half.' },
    { in: { votes: [5, 8, 5, 8, 8] }, out: 8, why: 'Candidate 8 has 3 of 5 votes. The 5 is the first to come twice, but 2 of 5 are less than half.' },
  ],
  hidden: [
    { name: 'One vote', in: { votes: [3] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All agree', in: { votes: [4, 4, 4, 4] }, breaks: 'Code that only comes to a result when two different votes meet.' },
    { name: 'The winner comes last', in: { votes: [1, 2, 9, 9, 9] }, breaks: 'Code that keeps its first guess: votes that come later have to be able to overturn it.' },
    { name: 'The winner comes first', in: { votes: [9, 9, 9, 1, 2] }, breaks: 'Code that takes the last candidate it has seen. The last votes went to others.' },
    { name: 'Every other vote', in: { votes: [5, 1, 5, 2, 5, 3, 5] }, breaks: 'Code that takes the middle without sorting.', catches: ['Takes the middle without sorting'] },
    { name: 'The loser leads at first', in: { votes: [7, 7, 3, 3, 3] }, breaks: 'Code that rounds the half down and is content with that, or that takes the first candidate that comes twice.', catches: ['Takes the first candidate that comes twice', 'Rounds the half down and is content with that'] },
    { name: 'The others stand together', in: { votes: [8, 8, 1, 1, 1, 8, 8] }, breaks: 'Code that takes the candidate with the longest row.', catches: ['Takes the candidate with the longest row', 'Takes the middle without sorting'] },
    { name: 'A row of two in the middle', in: { votes: [4, 9, 9, 4, 4] }, breaks: 'Code that takes the candidate with the longest row, or that takes the first candidate that comes twice.', catches: ['Takes the candidate with the longest row', 'Takes the middle without sorting', 'Takes the first candidate that comes twice'] },
    { name: 'Candidate 0 wins', in: { votes: [0, 7, 0] }, breaks: 'Code that takes the middle without sorting.', catches: ['Takes the middle without sorting'] },
    { name: 'The largest number', in: { votes: [1000000, 0, 1000000] }, breaks: 'Code that takes the middle without sorting.', catches: ['Takes the middle without sorting'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that takes the middle without sorting.', catches: ['Takes the middle without sorting'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Count the votes of each one” runs out of time here in some languages.', catches: ['count-each: python, java, cpp'], near: ['count-each: js'] },
  ],
  random(r, n = r.int(1, 9)) {
    const top = n > 9 ? 1000000 : 8, winner = r.int(0, top), least = Math.floor(n / 2) + 1, more = r.chance(0.6) ? 0 : r.int(0, n - least)
    return { votes: r.shuffle(r.list(n, (i) => (i < least + more ? winner : r.int(0, top)))) }
  },
  worst: (n) => ({ votes: Array.from({ length: n }, (_, i) => (i < Math.ceil(n / 2) - 1 ? i + 1 : 0)) }),
  approaches: [{ code: { js: `
function findWinner(votes) {
  let candidate = null, count = 0;    //@ begin
  for (const vote of votes) {
    if (count === 0) {
      candidate = vote;               //@ fresh
      count = 1;                      //@ fresh
    } else if (vote === candidate) {
      count++;                        //@ same
    } else {
      count--;                        //@ pair
    }
  }
  return candidate;                   //@ end
}
` } }],
}
