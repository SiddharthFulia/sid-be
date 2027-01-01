// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['stacks-and-queues'],
  call: {
    name: 'litTowers',
    takes: { towers: { type: 'int[]', label: 'Blocks per tower', min: 1, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { towers: [6, 9, 4, 1, 7, 7, 2, 5] }, out: [9, 7, 5], why: 'The 9 looks over all the others. Of the two 7s only the right one is lit, because it takes the light from the left one. The 5 stands next to the lamp.' },
    { in: { towers: [2, 5, 8] }, out: [8], why: 'The last tower is the highest, and all others stand in its shadow.' },
    { in: { towers: [8, 5, 2] }, out: [8, 5, 2], why: 'The same towers the other way round. Now each one looks over those in front of it.' },
    { in: { towers: [4, 4, 4] }, out: [4], why: 'At the same height only the one nearest to the lamp gets light.' },
  ],
  cases: [
    { name: 'One tower', in: { towers: [3] } },
    { name: 'Two of the same height', in: { towers: [6, 6] } },
    { name: 'The highest one comes last', in: { towers: [7, 3, 5, 1, 9] } },
    { name: 'The highest one comes first', in: { towers: [9, 1, 5, 3, 7] } },
    { name: 'Higher than the neighbour, not than all', in: { towers: [5, 4, 8, 6, 7] } },
    { name: 'Equal towers far apart', in: { towers: [6, 1, 2, 6, 1] } },
    { name: 'Two digits against one', in: { towers: [9, 10, 8, 100, 20, 3] } },
    { name: 'The largest height', in: { towers: [1000000, 1, 1000000, 999999] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 9)) => ({ towers: n > 9 ? r.ints(n, 1, 1000000) : r.ints(n, 1, 9) }),
  worst: (n) => ({ towers: range(0, n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function litTowers(towers) {
  const lit = [];
  let highest = 0;                              //@ begin
  for (let i = towers.length - 1; i >= 0; i--) {
    if (towers[i] > highest) {                  //@ compare
      highest = towers[i];                      //@ keep
      lit.push(highest);                        //@ keep
    }
  }
  return lit.reverse();                         //@ turn
}
` } }],
}
