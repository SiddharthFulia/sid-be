// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'towerSets',
    takes: { bricks: { type: 'int', label: 'Bricks', min: 1, max: 30, most: 6 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { bricks: 5 }, out: [[5], [4, 1], [3, 2], [3, 1, 1], [2, 2, 1], [2, 1, 1, 1], [1, 1, 1, 1, 1]], why: 'Seven sets. 1, 4 is not another one, because it is 4, 1 seen from the other side.' },
    { in: { bricks: 3 }, out: [[3], [2, 1], [1, 1, 1]], why: 'One, two or three towers.' },
    { in: { bricks: 1 }, out: [[1]], why: 'A single brick is a tower of height 1.' },
  ],
  hidden: [
    { name: 'Two bricks', in: { bricks: 2 }, breaks: 'Code that never builds two towers of the same height.', catches: ['Never builds two towers of the same height', 'Forgets the single tower'] },
    { name: 'Four bricks', in: { bricks: 4 }, breaks: 'Code that lists every order of the same towers.', catches: ['Lists every order of the same towers', 'Never builds two towers of the same height', 'Forgets the single tower', 'Rebuilds with towers of 1 only'] },
    { name: 'Six bricks', in: { bricks: 6 }, breaks: 'Code that rebuilds with towers of 1 only.', catches: ['Lists every order of the same towers', 'Never builds two towers of the same height', 'Forgets the single tower', 'Rebuilds with towers of 1 only'] },
    { name: 'Seven bricks', in: { bricks: 7 }, breaks: 'Code that forgets the single tower.', catches: ['Lists every order of the same towers', 'Never builds two towers of the same height', 'Forgets the single tower', 'Rebuilds with towers of 1 only'] },
    { name: 'Nine bricks', in: { bricks: 9 }, breaks: 'Code that lists every order of the same towers, or that rebuilds with towers of 1 only.', catches: ['Lists every order of the same towers', 'Never builds two towers of the same height', 'Forgets the single tower', 'Rebuilds with towers of 1 only'] },
    { name: 'Twelve bricks', in: { bricks: 12 }, breaks: 'Code that never builds two towers of the same height, or that forgets the single tower.', catches: ['Lists every order of the same towers', 'Never builds two towers of the same height', 'Forgets the single tower', 'Rebuilds with towers of 1 only'] },
    { name: 'Random, size 30', size: 30, make: 'random', breaks: 'Ways that are right but too slow. “Cut a row of bricks in every way” runs out of time here.', catches: ['every-row', 'Never builds two towers of the same height', 'Forgets the single tower', 'Rebuilds with towers of 1 only'] },
  ],
  same: 'any order inside too',
  random: (r, n = r.int(1, 6)) => ({ bricks: n }),
  approaches: [{ code: { js: `
function towerSets(bricks) {
  const towers = [bricks];                          //@ begin
  const found = [[...towers]];                      //@ begin
  while (towers[0] > 1) {
    let hand = 1;
    while (towers[towers.length - 1] === 1) {
      towers.pop();                                 //@ ones
      hand++;
    }
    const limit = --towers[towers.length - 1];      //@ lower
    while (hand > 0) {
      const height = Math.min(limit, hand);
      towers.push(height);                          //@ refill
      hand -= height;
    }
    found.push([...towers]);                        //@ note
  }
  return found;                                     //@ end
}
` } }],
}
