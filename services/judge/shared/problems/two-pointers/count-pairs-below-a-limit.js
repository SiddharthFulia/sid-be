// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sorting'],
  call: {
    name: 'pairsThatFit',
    takes: {
      songs: { type: 'int[]', label: 'Lengths of the songs', min: 1, max: 10000, least: 0, upTo: 100000, most: 7 },
      time: { type: 'int', label: 'Time until the news', min: 1, max: 20000, most: 20 },
    },
    gives: 'long',
  },
  examples: [
    { in: { songs: [4, 7, 2, 5, 9, 3], time: 10 }, out: 7, why: 'The song of 2 fits with 3, 4, 5 and 7, the 3 also with 4 and 5, and the 4 with 5. The songs of 3 and 7 fill the 10 seconds exactly, so they are out.' },
    { in: { songs: [6, 6, 6], time: 12 }, out: 0, why: 'Any two of them make 12, and that is not shorter than 12.' },
    { in: { songs: [5, 1, 5, 1], time: 7 }, out: 5, why: 'Each 5 fits with each 1, that is four pairs, and the two songs of 1 fit as well. The two songs of 5 are too long together.' },
  ],
  cases: [
    { name: 'No songs', in: { songs: [], time: 5 } },
    { name: 'A single song', in: { songs: [2], time: 9 } },
    { name: 'Two songs, just too long', in: { songs: [4, 3], time: 7 } },
    { name: 'Two songs, just short enough', in: { songs: [4, 3], time: 8 } },
    { name: 'Every pair fits', in: { songs: [3, 1, 2, 1, 3], time: 7 } },
    { name: 'One song alone is too long', in: { songs: [30, 2, 3, 2], time: 6 } },
    { name: 'One, two and three digits', in: { songs: [100, 9, 10, 95, 8], time: 106 } },
    { name: 'A single second', in: { songs: [1, 1, 1], time: 1 } },
    { name: 'Longest songs and longest time', in: { songs: [10000, 10000, 9999], time: 20000 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n !== undefined) return { songs: r.ints(n, 1, 10000), time: r.int(6000, 14000) }
    const most = r.pick([4, 9])
    return { songs: r.ints(r.int(0, 7), 1, most), time: r.int(2, 2 * most) }
  },
  worst: (n) => ({ songs: range(0, n).map(() => 180), time: 400 }),
  approaches: [{ code: { js: `
function pairsThatFit(songs, time) {
  const s = [...songs].sort((a, b) => a - b);   //@ sort
  let lo = 0, hi = s.length - 1, count = 0;
  while (lo < hi) {
    if (s[lo] + s[hi] < time) {        //@ look
      count += hi - lo;                //@ fits
      lo++;                            //@ fits
    } else {
      hi--;                            //@ out
    }
  }
  return count;                        //@ end
}
` } }],
}
