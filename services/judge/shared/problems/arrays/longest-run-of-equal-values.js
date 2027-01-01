// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'longestRun',
    takes: { rolls: { type: 'int[]', label: 'Rolls', min: 1, max: 6, least: 0, upTo: 100000, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { rolls: [5, 5, 5, 2, 6, 1, 6, 6, 6, 6] }, out: 4, why: 'The run of four 6s at the end. The 6 at place 4 does not belong to it, because a 1 stands in between.' },
    { in: { rolls: [2, 3, 2, 2, 3, 2] }, out: 2, why: 'The 2 came four times, but never more than twice in a row.' },
    { in: { rolls: [4, 1, 3] }, out: 1, why: 'No two equal neighbours. Each roll is a run of its own.' },
    { in: { rolls: [] }, out: 0, why: 'No rolls, so there is no run either.' },
  ],
  cases: [
    { name: 'One roll', in: { rolls: [3] } },
    { name: 'All equal', in: { rolls: [6, 6, 6, 6, 6] } },
    { name: 'Longest run at the start', in: { rolls: [1, 1, 1, 4, 4, 2] } },
    { name: 'Longest run in the middle', in: { rolls: [2, 5, 5, 5, 5, 3, 3] } },
    { name: 'Longest run at the end', in: { rolls: [3, 3, 1, 2, 2, 2] } },
    { name: 'Two values in turn', in: { rolls: [1, 2, 1, 2, 1, 2, 1] } },
    { name: 'Two rolls, equal', in: { rolls: [4, 4] } },
    { name: 'Two rolls, different', in: { rolls: [4, 5] } },
    { name: 'A run right behind a run', in: { rolls: [2, 2, 2, 2, 5, 5, 5, 5, 5, 1] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => { const rolls = []; while (rolls.length < n) { const x = r.int(1, 6), k = r.chance(0.5) ? 1 : r.int(1, 5); for (let i = 0; i < k && rolls.length < n; i++) rolls.push(x) } return { rolls } },
  worst: (n) => ({ rolls: Array(n).fill(6) }),
  approaches: [{ code: { js: `
function longestRun(rolls) {
  const n = rolls.length;
  let start = 0, best = 0;                       //@ begin
  while (start + best < n) {
    let i = start + best;                        //@ jump
    while (i > start && rolls[i - 1] === rolls[i]) {
      i--;
    }
    if (i > start) {
      start = i;                                 //@ back
    } else {
      let end = start + best + 1;                //@ found
      while (end < n && rolls[end] === rolls[start]) { //@ follow
        end++; //@ longer
      }
      best = end - start;                        //@ follow
      start = end;
    }
  }
  return best;                                   //@ end
}
` } }],
}
