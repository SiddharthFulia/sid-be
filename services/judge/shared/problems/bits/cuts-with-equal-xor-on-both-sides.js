// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countWays',
    takes: { moves: { type: 'int[]', label: 'Moves', min: 0, max: 1000000000, least: 1, upTo: 40000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { moves: [5, 3, 3, 5, 3, 6] }, out: 10, why: 'Four stretches work, each with every cut: [3, 3] has 1 cut, [5, 3, 6] has 2, [5, 3, 3, 5] has 3 and [3, 3, 5, 3, 6] has 4. Together that is 10.' },
    { in: { moves: [1, 2, 3] }, out: 2, why: 'She plays 1 and he plays 2 and 3, or she plays 1 and 2 and he plays 3. Both times the two rows look the same.' },
    { in: { moves: [4, 2, 1] }, out: 0, why: 'Every move turns over a card that no other move touches. So the two rows can never look the same.' },
  ],
  cases: [
    { name: 'One move cannot be cut', in: { moves: [6] } },
    { name: 'One move that turns over nothing', in: { moves: [0] } },
    { name: 'The same move twice', in: { moves: [9, 9] } },
    { name: 'Two different moves', in: { moves: [9, 8] } },
    { name: 'Moves that turn over nothing', in: { moves: [0, 0, 0, 0] } },
    { name: 'Only the whole list works', in: { moves: [1, 2, 4, 8, 15] } },
    { name: 'Equal sums, but different cards', in: { moves: [2, 2, 1, 3, 4] } },
    { name: 'The same look again and again', in: { moves: [7, 7, 7, 7, 7] } },
    { name: 'It works only behind the beginning', in: { moves: [8, 1, 2, 3, 4] } },
    { name: 'The largest numbers', in: { moves: [1000000000, 536870912, 463129088, 1] } },
  ],
  large: [1000, 40000],
  random: (r, n) => ({ moves: r.ints(n ?? r.int(1, 7), 0, n ? r.pick([15, 1023, 1000000000]) : r.pick([1, 3, 7])) }),
  worst: (n) => ({ moves: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function countWays(moves) {
  const times = new Map([[0, 1]]), sums = new Map([[0, 0]]);   //@ begin
  let row = 0, count = 0;
  for (let k = 1; k <= moves.length; k++) {
    row ^= moves[k - 1];                      //@ play
    const t = times.get(row) ?? 0, s = sums.get(row) ?? 0;
    count += t * (k - 1) - s;                 //@ count
    times.set(row, t + 1);                    //@ note
    sums.set(row, s + k);                     //@ note
  }
  return count;                               //@ done
}
` } }],
}
