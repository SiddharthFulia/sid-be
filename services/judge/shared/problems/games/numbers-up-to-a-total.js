// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const allOf = (largest) => (largest * (largest + 1)) / 2
export default {
  level: 'medium',
  sections: ['dp-advanced'],
  call: {
    name: 'canWinThePumpkin',
    takes: {
      largest: { type: 'int', label: 'Heaviest weight', min: 1, max: 16, most: 4 },
      pumpkin: { type: 'int', label: 'Kilos of the pumpkin', min: 1, max: 200, most: 20 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { largest: 4, pumpkin: 8 }, out: true, why: 'Put on the 3. With the 4 she gets to 7, and you add the 1. After the 1 or the 2 you win with the 4.' },
    { in: { largest: 4, pumpkin: 9 }, out: false, why: 'After every first weight she has a good answer. If you put on the 4, she takes the 1. You add the 2 or the 3, and she finishes with the other one.' },
    { in: { largest: 3, pumpkin: 7 }, out: false, why: '1 + 2 + 3 is only 6. The pumpkin stays where it is, and nobody wins.' },
    { in: { largest: 4, pumpkin: 3 }, out: true, why: 'Put on the 3 or the 4, and the game is over at once.' },
  ],
  cases: [
    { name: 'One weight is enough', in: { largest: 1, pumpkin: 1 } },
    { name: 'One weight is not enough', in: { largest: 1, pumpkin: 2 } },
    { name: 'All four weights are needed', in: { largest: 4, pumpkin: 10 } },
    { name: 'All five weights are needed', in: { largest: 5, pumpkin: 15 } },
    { name: 'Lost if weights could be used twice', in: { largest: 5, pumpkin: 12 } },
    { name: 'One kilo more than the heaviest weight', in: { largest: 7, pumpkin: 8 } },
    { name: 'Seven weights, 15 kilos', in: { largest: 7, pumpkin: 15 } },
    { name: 'Eight weights, 23 kilos', in: { largest: 8, pumpkin: 23 } },
    { name: 'Eight weights, 31 kilos', in: { largest: 8, pumpkin: 31 } },
    { name: 'A pumpkin nobody can win', in: { largest: 16, pumpkin: 200 } },
  ],
  large: [12, 16],
  random(r, size) {
    if (size) return { largest: size, pumpkin: r.int(2 * size, allOf(size) - size) }
    const largest = r.int(1, 4)
    return { largest, pumpkin: r.int(1, allOf(largest) + 1) }
  },
  worst: (n) => ({ largest: n, pumpkin: n === 16 ? 108 : Math.round(allOf(n) * 0.72) }),
  approaches: [{ code: { js: `
function canWinThePumpkin(largest, pumpkin) {
  if ((largest * (largest + 1)) / 2 < pumpkin) return false;   //@ never
  const wins = new Array(1 << largest).fill(false);    //@ begin
  for (let gone = (1 << largest) - 1; gone >= 0; gone--) {   //@ begin
    let kilos = 0;
    for (let i = 0; i < largest; i++) {
      if (gone & (1 << i)) kilos += i + 1;
    }
    if (kilos >= pumpkin) continue;                    //@ over
    for (let i = 0; i < largest; i++) {
      if (!(gone & (1 << i)) && !wins[gone + (1 << i)]) {   //@ try
        wins[gone] = true;                             //@ won
        break;
      }
    }
  }
  return wins[0];                                      //@ end
}
` } }],
}
