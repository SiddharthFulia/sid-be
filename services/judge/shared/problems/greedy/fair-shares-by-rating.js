// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['arrays'],
  call: {
    name: 'fewestTreats',
    takes: { points: { type: 'int[]', label: 'Points of the dogs', min: 0, max: 1000000, least: 1, upTo: 20000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { points: [4, 6, 9, 7, 5, 2, 3, 3] }, out: 16, why: '1, 2, 4, 3, 2, 1, 2, 1 makes 16. The dog with 9 points needs 4, because three dogs in a row fall off to its right.' },
    { in: { points: [5, 5, 5] }, out: 3, why: 'No dog has more points than its neighbour, so one treat each is enough.' },
    { in: { points: [1, 8, 3, 6] }, out: 6, why: '1, 2, 1, 2. The 8 and the 6 get the same, since they are no neighbours.' },
  ],
  cases: [
    { name: 'One dog', in: { points: [7] } },
    { name: 'Rising all the way', in: { points: [1, 2, 3, 4, 5] } },
    { name: 'Falling all the way', in: { points: [9, 7, 4, 2, 0] } },
    { name: 'The left side is longer', in: { points: [1, 2, 3, 4, 1] } },
    { name: 'Both sides equally long', in: { points: [2, 5, 8, 5, 2] } },
    { name: 'Equal ones on top', in: { points: [3, 6, 6, 4, 1] } },
    { name: 'Two valleys', in: { points: [5, 1, 4, 9, 6, 2, 8] } },
    { name: 'A large difference is one treat more', in: { points: [0, 1000000, 999999] } },
    { name: 'Equal ones in a valley', in: { points: [6, 2, 2, 7, 3] } },
  ],
  large: [1000, 20000],
  random: (r, n = r.int(1, 9)) => ({ points: r.ints(n, 0, n > 9 ? 1000000 : r.pick([3, 6, 9])) }),
  worst: (n) => ({ points: range(0, n).map((i) => n - 1 - i) }),
  approaches: [{ code: { js: `
function fewestTreats(points) {
  let total = 1, up = 1, down = 0, top = 1;      //@ begin
  for (let i = 1; i < points.length; i++) {
    if (points[i] > points[i - 1]) {
      up++;                                      //@ climb
      down = 0;
      top = up;                                  //@ climb
      total += up;                               //@ climb
    } else if (points[i] === points[i - 1]) {
      up = 1;                                    //@ level
      down = 0;
      top = 1;                                   //@ level
      total += 1;                                //@ level
    } else {
      up = 1;
      down++;                                    //@ fall
      total += down;                             //@ fall
      if (down >= top) total++;                  //@ fall lift
    }
  }
  return total;                                  //@ end
}
` } }],
}
