// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'differentSigns',
    takes: { tiles: { type: 'int[]', label: 'Tiles', min: 0, max: 9, least: 1, upTo: 7, most: 4 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { tiles: [7, 1, 7] }, out: [[7, 1, 7], [7, 7, 1], [1, 7, 7]], why: 'The 1 can be in the middle, at the end or at the front. The two others are filled with a 7 each time.' },
    { in: { tiles: [3, 8, 8, 3] }, out: [[3, 8, 8, 3], [3, 8, 3, 8], [3, 3, 8, 8], [8, 3, 8, 3], [8, 3, 3, 8], [8, 8, 3, 3]], why: 'Choose the two places for the 3, and the sign is fixed. There are 6 ways to choose 2 of 4 places.' },
    { in: { tiles: [2, 2, 2] }, out: [[2, 2, 2]], why: 'Whichever tile comes first, the sign reads 2 2 2.' },
  ],
  cases: [
    { name: 'One tile', in: { tiles: [0] } },
    { name: 'All different', in: { tiles: [5, 0, 9] } },
    { name: 'A single one among equals', in: { tiles: [4, 4, 6, 4] } },
    { name: 'Two pairs and one more', in: { tiles: [1, 2, 3, 2, 1] } },
    { name: 'Three digits on seven tiles', in: { tiles: [9, 0, 9, 5, 0, 9, 5] } },
    { name: 'Seven times the same', in: { tiles: [6, 6, 6, 6, 6, 6, 6] } },
    { name: 'Seven different digits', in: { tiles: [3, 1, 4, 0, 5, 9, 2] } },
  ],
  same: 'any order',
  random: (r) => ({ tiles: r.ints(r.int(1, 4), 0, r.pick([1, 2, 9])) }),
  approaches: [{ code: { js: `
function differentSigns(tiles) {
  const count = new Map();
  for (const x of tiles) count.set(x, (count.get(x) ?? 0) + 1);   //@ count
  const signs = [], sign = [];

  function lay() {
    if (sign.length === tiles.length) {
      signs.push([...sign]);                     //@ full
      return;
    }
    for (const digit of count.keys()) {          //@ try
      if (count.get(digit) === 0) continue;
      count.set(digit, count.get(digit) - 1);
      sign.push(digit);                          //@ take
      lay();
      sign.pop();
      count.set(digit, count.get(digit) + 1);
    }
  }

  lay();
  return signs;                                  //@ end
}
` } }],
}
