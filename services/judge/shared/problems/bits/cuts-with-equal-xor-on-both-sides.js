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
  hidden: [
    { name: 'One move cannot be cut', in: { moves: [6] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One move that turns over nothing', in: { moves: [0] }, breaks: 'Code that counts every stretch once, whatever its cuts.', catches: ['Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them'] },
    { name: 'The same move twice', in: { moves: [9, 9] }, breaks: 'Code that forgets the moment before the first move.', catches: ['Counts the moves of a stretch, not the gaps between them', 'Forgets the moment before the first move'] },
    { name: 'Two different moves', in: { moves: [9, 8] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Moves that turn over nothing', in: { moves: [0, 0, 0, 0] }, breaks: 'Code that looks only at the last moment with the same look.', catches: ['Counts the moves of a stretch, not the gaps between them', 'Looks only at the last moment with the same look', 'Forgets the moment before the first move'] },
    { name: 'Only the whole list works', in: { moves: [1, 2, 4, 8, 15] }, breaks: 'Code that counts the moves of a stretch, not the gaps between them.', catches: ['Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them', 'Forgets the moment before the first move'] },
    { name: 'Equal sums, but different cards', in: { moves: [2, 2, 1, 3, 4] }, breaks: 'Code that counts every stretch once, whatever its cuts.', catches: ['Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them', 'Forgets the moment before the first move'] },
    { name: 'The same look again and again', in: { moves: [7, 7, 7, 7, 7] }, breaks: 'Code that looks only at the last moment with the same look, or that forgets the moment before the first move.', catches: ['Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them', 'Looks only at the last moment with the same look', 'Forgets the moment before the first move'] },
    { name: 'It works only behind the beginning', in: { moves: [8, 1, 2, 3, 4] }, breaks: 'Code that counts the moves of a stretch, not the gaps between them.', catches: ['Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them'] },
    { name: 'The largest numbers', in: { moves: [1000000000, 536870912, 463129088, 1] }, breaks: 'Code that counts every stretch once, whatever its cuts.', catches: ['Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them', 'Forgets the moment before the first move'] },
    { name: 'Random, size 40,000', size: 40000, make: 'random', breaks: 'Ways that are right but too slow. “Try every stretch with every cut” and “Forget the cut: all of them work, or none” run out of time here in some languages.', catches: ['every-stretch: python', 'every-cut', 'Counts every stretch once, whatever its cuts', 'Counts the moves of a stretch, not the gaps between them', 'Looks only at the last moment with the same look', 'Forgets the moment before the first move'], near: ['every-stretch: js, java, cpp'] },
    { name: 'Hardest, size 40,000', size: 40000, make: 'worst', breaks: '“Try every stretch with every cut” and “Forget the cut: all of them work, or none” run out of time here in some languages.', catches: ['every-cut', 'every-stretch: js, python', 'Counts every stretch once, whatever its cuts', 'Looks only at the last moment with the same look', 'Forgets the moment before the first move'], near: ['every-stretch: java, cpp'] },
  ],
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
