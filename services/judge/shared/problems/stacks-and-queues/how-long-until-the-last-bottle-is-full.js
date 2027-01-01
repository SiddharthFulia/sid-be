// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const count = (k, word) => (k === 1 ? `1 ${word}` : `${k} ${word}s`)
export default {
  level: 'easy',
  call: {
    name: 'minutesUntilDone',
    takes: {
      bottles: { type: 'int[]', label: 'Empty bottles of each person', min: 1, max: 100000, least: 1, upTo: 200000, most: 7 },
      k: { type: 'int', label: 'Place of the person, from 0', min: 0, max: 199999, most: 6 },
    },
    gives: 'long',
    valid: ({ bottles, k }) => (k < bottles.length ? undefined : `There are ${count(bottles.length, 'place')}, so k goes up to ${bottles.length - 1}.`),
  },
  examples: [
    { in: { bottles: [3, 1, 4, 2, 2, 5], k: 3 }, out: 9, why: 'In the first round all six fill a bottle. In the second the one with a single bottle is gone already, so two others come before the last bottle is filled: 6 + 3 = 9. The two behind are not waited for.' },
    { in: { bottles: [6, 3, 1, 8], k: 2 }, out: 3, why: 'One bottle only, so one turn is enough. Nobody comes twice before that.' },
    { in: { bottles: [4, 1, 7, 3], k: 0 }, out: 11, why: 'The person in front needs four turns. Between them the others fill 1, 3 and 3 bottles, because after the fourth turn nobody is waited for.' },
  ],
  hidden: [
    { name: 'One person, one bottle', in: { bottles: [1], k: 0 }, breaks: 'Leaving out the last minute. The bottle has to be full, and filling it takes a minute.' },
    { name: 'Everybody behind has more', in: { bottles: [2, 9, 9], k: 0 }, breaks: 'Giving those behind as many turns as the person at k. They come once between the two turns, not twice.', catches: ['Gives those behind one turn too many'] },
    { name: 'Everybody in front has more', in: { bottles: [9, 9, 2], k: 2 }, breaks: 'Taking one turn away from those in front as well. They come before k in each round, in the last one too.', catches: ['Gives those in front one turn too few'] },
    { name: 'Some go home early', in: { bottles: [1, 1, 5, 1], k: 2 }, breaks: 'Counting full rounds with everybody in them. From the second round on this person stands alone at the spring.', catches: ['Counts full rounds with everybody'] },
    { name: 'Somebody leaves at once', in: { bottles: [1, 3, 2], k: 1 }, breaks: 'Taking the number of people at the start for the length of the queue. After the first minute only two are left, so the back is nearer.', catches: ['Takes the old length of the queue for its back'] },
    { name: 'All have the same', in: { bottles: [3, 3, 3, 3], k: 1 }, breaks: 'Waiting until everybody is done. Two people still have one empty bottle when the one at k goes home.', catches: ['Waits until everybody is done', 'Gives those behind one turn too many'] },
    { name: 'The largest number first', in: { bottles: [100000, 2], k: 1 }, breaks: 'Adding up bottles that are filled later. The first person fills only two while the second one is there.', catches: ['Waits until everybody is done'] },
    { name: 'Last in the queue, with the most', in: { bottles: [2, 1, 3, 6], k: 3 }, breaks: 'Going on with full rounds when the others have left. Here everybody else goes home first, so all bottles count.', catches: ['Counts full rounds with everybody'] },
    { name: 'Largest size, all have the most', size: 200000, make: (r, n) => ({ bottles: Array(n).fill(100000), k: n - 1 }), want: ({ bottles }) => bottles.length * 100000, breaks: 'One step for each minute, or a sum in 32 bits. The answer is 20 billion.', catches: ['play-it-through', 'Adds up in 32 bits'] },
    { name: 'Largest size, waiting for the first', size: 200000, make: (r, n) => ({ bottles: Array(n).fill(100000), k: 0 }), want: ({ bottles }) => bottles.length * 99999 + 1, breaks: 'One turn too many for all who stand behind. That makes 199,999 minutes too much here.', catches: ['play-it-through', 'Gives those behind one turn too many', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Playing it through minute by minute. By chance several billion minutes pass.', catches: ['play-it-through', 'Counts full rounds with everybody', 'Waits until everybody is done'] },
    { name: 'Many people with few bottles', size: 200000, make: (r, n) => ({ bottles: r.ints(n, 1, 9), k: n >> 1 }), breaks: 'Taking the person away from the front of a list by moving all the others up. With a real queue this takes about a million steps.', catches: ['Gives those in front one turn too few', 'Gives those behind one turn too many'] },
  ],
  random: (r, n = r.int(1, 7)) => { const bottles = r.ints(n, 1, n > 7 ? 100000 : r.pick([3, 6, 6])), k = r.int(0, n - 1); if (n > 7) bottles[k] = r.int(40000, 60000); return { bottles, k } },
  worst: (n) => ({ bottles: Array(n).fill(20), k: n - 1 }),
  approaches: [{ code: { js: `
function minutesUntilDone(bottles, k) {
  const rounds = bottles[k];                     //@ begin
  let minutes = 0;                               //@ begin
  for (let i = 0; i < bottles.length; i++) {
    let turns;
    if (i <= k) {
      turns = Math.min(bottles[i], rounds);      //@ front
    } else {
      turns = Math.min(bottles[i], rounds - 1);  //@ behind
    }
    minutes += turns;                            //@ add
  }
  return minutes;                                //@ end
}
` } }],
}
