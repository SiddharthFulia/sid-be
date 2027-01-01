// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'longestTrain',
    takes: { wagons: { type: 'int[]', label: 'Numbers of the wagons', min: 1, max: 1000000, least: 1, upTo: 20000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { wagons: [4, 7, 5, 8, 6, 9, 2, 3] }, out: [4, 5, 6, 9], why: '4, 7, 8, 9 and 4, 5, 8, 9 are right as well. No train of five has rising numbers.' },
    { in: { wagons: [6, 1, 2, 5, 5, 3] }, out: [1, 2, 5], why: 'The 6 in front has to go. Of the two wagons with a 5 only one can stay, because equal numbers do not rise.' },
    { in: { wagons: [9, 7, 4] }, out: [9], why: 'The numbers only fall, so one wagon is left. Any of the three is right.' },
  ],
  cases: [
    { name: 'One wagon', in: { wagons: [5] } },
    { name: 'All numbers equal', in: { wagons: [3, 3, 3, 3] } },
    { name: 'Rising already', in: { wagons: [1, 2, 4, 6, 7] } },
    { name: 'Smallest number at the end', in: { wagons: [3, 5, 8, 1] } },
    { name: 'Two small numbers come late', in: { wagons: [5, 6, 7, 1, 2] } },
    { name: 'The largest number comes first', in: { wagons: [9, 2, 4, 7] } },
    { name: 'The longest train ends early', in: { wagons: [1, 4, 6, 8, 2, 3] } },
    { name: 'A number too large in the middle', in: { wagons: [2, 8, 3, 9, 4, 5] } },
    { name: 'Smallest and largest number', in: { wagons: [1000000, 1, 999999] } },
  ],
  large: [1000, 20000],
  random: (r, n = null) => ({ wagons: r.ints(n ?? r.int(1, 8), 1, n ? 1000000 : r.pick([5, 9, 30])) }),
  worst: (n) => ({ wagons: range(0, n).map((i) => 1 + i * 40 + ((i * 7919) % 1000)) }),
  same(got, want, { wagons }) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    let at = -1
    return got.every((x, k) => (k === 0 || x > got[k - 1]) && (at = wagons.indexOf(x, at + 1)) >= 0)
  },
  approaches: [{ code: { js: `
function longestTrain(wagons) {
  const ends = [];
  const length = wagons.map((number) => {
    let low = 0, high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (ends[middle] < number) low = middle + 1;   //@ find
      else high = middle;
    }
    ends[low] = number;
    return low + 1;                                  //@ write
  });

  const train = [];
  let need = ends.length;                            //@ start
  for (let i = wagons.length - 1; i >= 0; i--) {
    if (length[i] === need) {
      train.push(wagons[i]);                         //@ take
      need--;
    }
  }
  return train.reverse();                            //@ turn
}
` } }],
}
