// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const RING = 'RPS'
const signsFor = (r, ends) => {
  const a = ends.map(() => r.pick([...RING]))
  return { first: a.join(''), second: a.map((x, i) => RING[(RING.indexOf(x) - ends[i] + 3) % 3]).join('') }
}
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'matchResult',
    takes: {
      first: { type: 'string', label: 'Signs of the first friend', letters: 'RPS', lettersSay: 'only R, P and S', least: 1, upTo: 200000, most: 12 },
      second: { type: 'string', label: 'Signs of the second friend', letters: 'RPS', lettersSay: 'only R, P and S', least: 1, upTo: 200000, most: 12 },
    },
    gives: 'int[]',
    valid: ({ first, second }) => (first.length === second.length ? undefined : 'Both friends need a sign for every round.'),
  },
  examples: [
    { in: { first: 'RSPPRSR', second: 'SPPRRRS' }, out: [1, 5], why: 'After round 5 the first friend leads by 3, and only 2 rounds are left. One round earlier it was 3 with 3 left, so the match could still have ended level.' },
    { in: { first: 'PPPPP', second: 'SSSSS' }, out: [2, 3], why: 'After 3 rounds the second friend leads by 3, and the other one can win 2 more at most.' },
    { in: { first: 'SPR', second: 'PSR' }, out: [0, 3], why: 'Each has won one round. With another last round one of them would have won the match.' },
  ],
  hidden: [
    { name: 'A single round', in: { first: 'P', second: 'R' }, breaks: 'Asking for a lead of 2 or more. After the only round no others are left, so a lead of 1 is enough.' },
    { name: 'Nothing but draws', in: { first: 'RPSSR', second: 'RPSSR' }, breaks: 'Counting a draw for one of the two. A draw is a point for nobody, and the match stays open to the end.', catches: ['Gives every draw to the second friend'] },
    { name: 'The ring closes', in: { first: 'RRRR', second: 'SSSS' }, breaks: 'Numbering the signs 0, 1, 2 and letting the larger number win. Rock has 0, scissors have 2, and still rock wins.', catches: ['Forgets that rock beats scissors'] },
    { name: 'As much lead as rounds left', in: { first: 'PSPR', second: 'RPSP' }, breaks: 'Calling the match settled as soon as the lead equals the rounds that are left. Here it still ends level.', catches: ['Is content with a lead as large as the rest'] },
    { name: 'Draws shorten the way', in: { first: 'RSSRPP', second: 'SPSRPP' }, breaks: 'Waiting until somebody has won more than half of all rounds. With many draws two wins are enough.', catches: ['Waits for more than half of all rounds'] },
    { name: 'The lead changes hands', in: { first: 'RPSPSR', second: 'PSRRPS' }, breaks: 'Reading the result from the first rounds. The second friend begins with three wins, and then the other one catches up.' },
    { name: 'Ahead all the time', in: { first: 'SRRPP', second: 'PRRPR' }, breaks: 'Returning the round from which the winner was always ahead. At that time nobody knew the signs to come.', catches: ['Uses rounds that are still to come'] },
    { name: 'Longest match, all draws', size: 200000, make: (r, n) => signsFor(r, Array(n).fill(0)), want: ({ first }) => [0, first.length], breaks: 'Counting from the start after every round. No early end helps here, and that makes 20 billion comparisons.', catches: ['count-again', 'Gives every draw to the second friend'] },
    { name: 'Longest match, settled by the last round', size: 200000, make: (r, n) => signsFor(r, upTo(n).map((i) => (i === n - 1 || (i === 0 && n % 2) ? 0 : (n - i) % 2 ? -1 : 1))), want: ({ first }) => [1, first.length], breaks: 'Believing in a lead of 1 when one round is left. The match could still have ended level.', catches: ['count-again', 'Is content with a lead as large as the rest', 'Uses rounds that are still to come'] },
    { name: 'Longest match, draws first, then wins', size: 200000, make: (r, n) => signsFor(r, upTo(n).map((i) => (i < Math.floor(0.6 * n) ? 0 : 1))), want: ({ first }) => [1, Math.floor((first.length + Math.floor(0.6 * first.length)) / 2) + 1], breaks: 'Waiting for more than half of all rounds, or reading to the end. After 160,001 rounds it is settled.', catches: ['count-again', 'Waits for more than half of all rounds', 'Forgets that rock beats scissors', 'Is content with a lead as large as the rest'] },
    { name: 'Longest match by chance', size: 200000, make: 'random', breaks: 'Too much work for each round. With signs by chance the lead stays small, and the match is open for a long time.', catches: ['count-again'] },
  ],
  random: (r, n = r.int(1, 12)) => signsFor(r, upTo(n).map(() => r.pick(n > 12 ? [-1, 0, 1] : [-1, 0, 1, 1]))),
  worst: (n) => ({ first: 'R'.repeat(n), second: 'R'.repeat(n) }),
  approaches: [{ code: { js: `
function matchResult(first, second) {
  const number = { R: 0, P: 1, S: 2 };
  const n = first.length;
  let lead = 0;                                      //@ begin
  for (let i = 0; i < n; i++) {
    const rest = (number[first[i]] - number[second[i]] + 3) % 3;   //@ judge
    if (rest === 1) lead++;                          //@ judge
    else if (rest === 2) lead--;
    const left = n - i - 1;                          //@ ask
    if (Math.abs(lead) > left) {                     //@ ask
      return [lead > 0 ? 1 : 2, i + 1];              //@ found
    }
  }
  return [0, n];                                     //@ level
}
` } }],
}
