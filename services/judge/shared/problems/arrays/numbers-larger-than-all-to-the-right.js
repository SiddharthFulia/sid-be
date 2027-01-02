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
  hidden: [
    { name: 'One tower', in: { towers: [3] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two of the same height', in: { towers: [6, 6] }, breaks: 'Code that lets a tower of the same height through.', catches: ['Lets a tower of the same height through'] },
    { name: 'The highest one comes last', in: { towers: [7, 3, 5, 1, 9] }, breaks: 'Code that compares each tower only with the next one.', catches: ['Compares each tower only with the next one', 'Carries the highest tower from the wrong side'] },
    { name: 'The highest one comes first', in: { towers: [9, 1, 5, 3, 7] }, breaks: 'Code that forgets to turn the answer round.', catches: ['Compares each tower only with the next one', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'] },
    { name: 'Higher than the neighbour, not than all', in: { towers: [5, 4, 8, 6, 7] }, breaks: 'Code that carries the highest tower from the wrong side.', catches: ['Compares each tower only with the next one', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'] },
    { name: 'Equal towers far apart', in: { towers: [6, 1, 2, 6, 1] }, breaks: 'Code that lets a tower of the same height through, or that compares each tower only with the next one.', catches: ['Compares each tower only with the next one', 'Lets a tower of the same height through', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'] },
    { name: 'Two digits against one', in: { towers: [9, 10, 8, 100, 20, 3] }, breaks: 'Code that forgets to turn the answer round, or that carries the highest tower from the wrong side.', catches: ['Compares each tower only with the next one', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'] },
    { name: 'The largest height', in: { towers: [1000000, 1, 1000000, 999999] }, breaks: 'Code that lets a tower of the same height through, or that compares each tower only with the next one.', catches: ['Compares each tower only with the next one', 'Lets a tower of the same height through', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that forgets to turn the answer round, or that carries the highest tower from the wrong side.', catches: ['Compares each tower only with the next one', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Look towards the lamp from each tower” runs out of time here in Python.', catches: ['look-from-each-tower: python', 'Forgets to turn the answer round', 'Carries the highest tower from the wrong side'], near: ['look-from-each-tower: js, java, cpp'] },
  ],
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
