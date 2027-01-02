// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['bits'],
  call: {
    name: 'winningTurns',
    takes: { coins: { type: 'string', label: 'Coins from left to right', letters: 'HT', lettersSay: 'only H and T', least: 1, upTo: 200000, most: 7 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { coins: 'THHHTH' }, out: [[2, 1], [3, 0], [6, 5]], why: 'Three turns win. In two of them a tail becomes a head, and in one only coin 3 is turned. No turn that puts coin 4 on its face is good.' },
    { in: { coins: 'HHHHTH' }, out: [[2, 0], [3, 1], [6, 4]], why: 'With coin 6 you turn coin 4 as well, which shows a head already. Both show tails then.' },
    { in: { coins: 'HTTHH' }, out: [], why: 'Whatever you turn here, your sister has an answer that wins.' },
  ],
  hidden: [
    { name: 'One coin, head up', in: { coins: 'H' }, breaks: 'Counting places from 0. Then the first head seems to be a pile of nothing, but turning it wins at once.', catches: ['Counts the places from 0'] },
    { name: 'No head at all', in: { coins: 'TTT' }, breaks: 'Code that expects at least one head. Without one there is no turn.' },
    { name: 'One head at the far end', in: { coins: 'TTTTTTH' }, breaks: 'Adding a second coin although the single turn already ends the game.', catches: ['Counts the places from 0'] },
    { name: 'Two heads', in: { coins: 'THTTH' }, breaks: 'Turning only one coin. That leaves one head to your sister, and she ends the game.', catches: ['Turns only one coin'] },
    { name: 'An even number of heads', in: { coins: 'TTTHTHTHHT' }, breaks: 'Judging by whether the number of heads is odd. Four heads lie here, and turning the coins 6 and 5 wins.', catches: ['Judges by the number of heads'] },
    { name: 'Second coin shows a head', in: { coins: 'HHHTHTH' }, breaks: 'Believing that a second coin has to be a tail. Here a pair of heads vanishes in one turn.', catches: ['Second coin only from tail to head'] },
    { name: 'Second coin shows a tail', in: { coins: 'HHTH' }, breaks: 'Believing that a turn can only remove heads. Here pile 4 has to become 3, and coin 3 shows its tail.', catches: ['Second coin only from head to tail'] },
    { name: 'The partner lies to the right', in: { coins: 'HTHTTTTTT' }, breaks: 'Forgetting that the second coin has to be further left. Place 1 would need a partner at place 3.', catches: ['Second coin also to the right'] },
    { name: 'Lost with many heads', in: { coins: 'HHHTHTTTTHTTTTH' }, breaks: 'Code that always finds something. All places together give 0 here, so there is nothing to list.' },
    { name: 'Largest size, only heads', size: 200000, make: 'worst', want: ({ coins: { length: n } }) => { const total = [n, 1, n + 1, 0][n % 4]; return upTo(n).map((i) => i + 1).filter((i) => (i ^ total) < i).map((i) => [i, i ^ total]) }, breaks: 'Trying each second coin for each head. That makes 20 billion pairs.', catches: ['try-every-row', 'try-each-second-coin'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ coins: Array.from({ length: n }, () => (r.chance(0.9) ? 'H' : 'T')).join('') }), breaks: 'Any way that looks at pairs of coins. Tens of thousands of heads have a partner, and all of them are asked for.', catches: ['try-every-row', 'try-each-second-coin: python, js, java'], near: ['try-each-second-coin: cpp'] },
    { name: 'Many tails, two heads at the end', size: 200000, make: (r, n) => ({ coins: 'T'.repeat(n - 2) + 'HH' }), want: ({ coins: { length: n } }) => [[n, n - 1]], breaks: 'Stopping the search for partners too early. The only one lies next to the last coin.', catches: ['try-every-row'] },
  ],
  random: (r, n) => ({ coins: r.word(n ?? r.int(1, 7), 'HT') }),
  worst: (n) => ({ coins: 'H'.repeat(n) }),
  approaches: [{ code: { js: `
function winningTurns(coins) {
  let total = 0;                                     //@ begin
  for (let i = 1; i <= coins.length; i++) {
    if (coins[i - 1] === 'H') total ^= i;            //@ total
  }
  const answer = [];
  for (let i = 1; i <= coins.length; i++) {
    if (coins[i - 1] === 'H' && (i ^ total) < i) {   //@ partner
      answer.push([i, i ^ total]);                   //@ keep
    }
  }
  return answer;                                     //@ end
}
` } }],
}
