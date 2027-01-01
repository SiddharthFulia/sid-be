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
  cases: [
    { name: 'Two bricks', in: { bricks: 2 } },
    { name: 'Four bricks', in: { bricks: 4 } },
    { name: 'Six bricks', in: { bricks: 6 } },
    { name: 'Seven bricks', in: { bricks: 7 } },
    { name: 'Nine bricks', in: { bricks: 9 } },
    { name: 'Twelve bricks', in: { bricks: 12 } },
  ],
  same: 'any order inside too',
  large: [15, 30],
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
