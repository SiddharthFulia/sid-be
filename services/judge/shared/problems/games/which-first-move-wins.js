// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const xorOf = (tins) => tins.reduce((x, t) => x ^ t, 0)
export default {
  level: 'medium',
  sections: ['bits'],
  call: {
    name: 'winningMoves',
    takes: { tins: { type: 'int[]', label: 'Buttons in the tins', min: 0, max: 1000000000, least: 1, upTo: 20000, most: 4 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { tins: [3, 6, 4, 2] }, out: [[0, 3], [1, 1], [3, 1]], why: 'Three moves win: empty tin 0, take 1 out of tin 1, or take 1 out of tin 3. No move in tin 2 does.' },
    { in: { tins: [5, 3, 6] }, out: [], why: 'Whatever you take, your grandmother has a good answer. So there is nothing to list.' },
    { in: { tins: [4, 9] }, out: [[1, 5]], why: 'Take 5 out of the 9. Then both tins hold 4, and you can copy every move of your grandmother in the other tin.' },
    { in: { tins: [0, 7] }, out: [[1, 7]], why: 'Only one tin holds buttons. Take them all at once, otherwise your grandmother does.' },
  ],
  cases: [
    { name: 'One button', in: { tins: [1] } },
    { name: 'Nothing to take', in: { tins: [0, 0, 0] } },
    { name: 'Two equal tins', in: { tins: [6, 6] } },
    { name: 'Every tin has a winning move', in: { tins: [4, 6, 7] } },
    { name: 'Three equal tins', in: { tins: [5, 5, 5] } },
    { name: 'Only the largest tin helps', in: { tins: [1, 2, 7, 3] } },
    { name: 'The largest tin does not help', in: { tins: [9, 8, 2, 2] } },
    { name: 'Lost, with four tins', in: { tins: [1, 2, 4, 7] } },
    { name: 'More buttons', in: { tins: [500, 321, 77, 77, 13] } },
  ],
  large: [1000, 20000],
  random(r, size) {
    const n = size ?? r.int(1, 4), tins = r.ints(n, 0, size ? 1000000000 : 7)
    if (!size && n > 1 && r.chance(0.2)) tins[n - 1] = xorOf(tins.slice(0, -1))
    return { tins }
  },
  worst: (n) => ({ tins: [...Array(n - 1).fill(999999999), 1000000000] }),
  same: 'any order',
  approaches: [{ code: { js: `
function winningMoves(tins) {
  let x = 0;
  for (const tin of tins) x ^= tin;                    //@ all
  const moves = [];
  for (let i = 0; i < tins.length; i++) {
    const others = x ^ tins[i];                        //@ others
    if (tins[i] > others) moves.push([i, tins[i] - others]);   //@ found compare
  }
  return moves;                                        //@ end
}
` } }],
}
