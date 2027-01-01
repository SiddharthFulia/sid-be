// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fits = (cut, heights) => {
  if (!Array.isArray(cut) || cut.length !== 3 || !cut.every((x) => Number.isInteger(x) && x > 0) || cut[0] + cut[1] + cut[2] !== heights.length) return false
  const top = (a, b) => heights.slice(a, b).reduce((m, x) => (x > m ? x : m), 0), low = (a, b) => heights.slice(a, b).reduce((m, x) => (x < m ? x : m), Infinity)
  const line = top(0, cut[0])
  return low(cut[0], cut[0] + cut[1]) === line && top(cut[0] + cut[1], heights.length) === line
}
export default {
  level: 'hard',
  sections: ['binary-search', 'range-queries'],
  call: {
    name: 'cutThePhoto',
    takes: { heights: { type: 'int[]', label: 'Height of each house', min: 1, max: 1000000000, least: 3, upTo: 150000, most: 10 } },
    gives: 'int[]',
  },
  same: (got, want, { heights }) => (want.length ? fits(got, heights) : Array.isArray(got) && got.length === 0),
  examples: [
    { in: { heights: [6, 3, 9, 7, 6, 6, 4, 2, 5, 5] }, out: [2, 3, 5], why: 'The line is at 6. The tallest of 6 3 has 6, the lowest of 9 7 6 has 6, and the tallest of 6 4 2 5 5 has 6.' },
    { in: { heights: [5, 2, 7, 3, 5] }, out: [], why: 'With 5 2 on the left and 3 5 on the right the line would be at 5, but the only house left for the middle has 7.' },
    { in: { heights: [4, 4, 4, 4] }, out: [1, 1, 2], why: 'All houses reach the line, so every cut is right. 1 2 1 and 2 1 1 are accepted as well.' },
  ],
  hidden: [
    { name: 'Three houses, all alike', in: { heights: [8, 8, 8] }, breaks: 'Giving the middle picture everything that is high enough. Then nothing is left for the other two.', catches: ['Takes only the widest middle picture'] },
    { name: 'No picture may be empty', in: { heights: [6, 9, 6] }, breaks: 'Counting an empty picture as one that fits. With the whole photo in the middle the lowest house has 6, but the others show nothing.', catches: ['Lets a picture stay empty'] },
    { name: 'The middle wants one house more', in: { heights: [4, 7, 4, 2, 4, 3] }, breaks: 'Taking the first second cut with a right picture that is low enough. Then only the 7 is in the middle, and the line at 4 is missing there.', catches: ['Takes the first second cut that is low enough on the right'] },
    { name: 'A low house behind the tallest', in: { heights: [5, 3, 6, 5, 7, 2, 5] }, breaks: 'Cutting right behind the house that sets the line. The 3 has to go to the left picture as well, or it spoils the middle.', catches: ['Cuts only right behind a new tallest house'] },
    { name: 'A dip near the end', in: { heights: [5, 9, 5, 3, 5] }, breaks: 'Moving both cuts inwards at the same time. Only the second one has to move, past the 3.', catches: ['Moves both cuts inwards from the ends'] },
    { name: 'Three times, but no way', in: { heights: [4, 4, 1, 6, 4] }, breaks: 'Cutting around any height that is there three times. Between the second and the third 4 stands a house with 1.', catches: ['Takes any height that is there three times'] },
    { name: 'The smallest and the largest height', in: { heights: [1, 1, 1000000000, 1, 1] }, breaks: 'Cutting only where a lower house follows. Nothing is lower than 1 here, and still 1 2 2 is right.', catches: ['Takes only the widest middle picture'] },
    { name: 'Largest size, uphill and down again', size: 150000, make: (r, n) => ({ heights: range(0, n).map((i) => Math.min(i, n - 1 - i) + 1) }), want: () => [], breaks: 'Trying every pair of cuts. For each first cut on the way up there is a right picture of the same height, but the middle stays above both.', catches: ['every-pair'] },
    { name: 'Largest size, one way at the very end', size: 150000, make: (r, n) => ({ heights: [...r.ints(n - 5, 1, 599999999), 600000000, 600000000, 600000009, 2, 600000000] }), want: ({ heights: { length: n } }) => [n - 4, 2, 2], breaks: 'Trying every pair of cuts. And here one house at the line has to go to the left picture, one has to stay.', catches: ['every-pair', 'Takes only the widest middle picture'] },
    { name: 'Largest size, downhill and up again', size: 150000, make: (r, n) => ({ heights: range(0, n).map((i) => Math.max(i, n - 1 - i) + 1) }), want: () => [], breaks: 'Trying every pair of cuts. The line is always at the first house, and everything in the middle lies below it.', catches: ['every-pair'] },
    { name: 'Largest size, all alike', size: 150000, make: (r, n) => ({ heights: Array(n).fill(1000000000) }), breaks: 'Looking for a lower house by walking. There is none, so each of the 150,000 walks would go to the end of the street.', catches: ['Takes only the widest middle picture'] },
    { name: 'Largest size, by chance', size: 150000, make: 'random', breaks: 'Trying every pair of cuts. With so many different heights there is none that fits.', catches: ['every-pair'] },
  ],
  random: (r, n = r.int(3, 9)) => { const high = n > 9 ? 1000000000 : r.pick([2, 3, 4, 6]); return { heights: r.ints(Math.max(3, n), 1, high) } },
  worst: (n) => ({ heights: range(0, Math.max(3, n)).map((i) => Math.min(i, Math.max(3, n) - 1 - i) + 1) }),
  approaches: [{ code: { js: `
function cutThePhoto(heights) {
  const n = heights.length;                               //@ tallest
  const before = [...heights], behind = [...heights];     //@ tallest
  for (let i = 1; i < n; i++) before[i] = Math.max(before[i], before[i - 1]);  //@ tallest
  for (let i = n - 2; i >= 0; i--) behind[i] = Math.max(behind[i], behind[i + 1]);  //@ tallest
  const left = Array(n), right = Array(n);                //@ lower
  for (let i = 0; i < n; i++) {                           //@ lower
    let j = i - 1;                                        //@ lower
    while (j >= 0 && heights[j] >= heights[i]) j = left[j];  //@ lower
    left[i] = j;                                          //@ lower
  }
  for (let i = n - 1; i >= 0; i--) {                      //@ lower
    let j = i + 1;                                        //@ lower
    while (j < n && heights[j] >= heights[i]) j = right[j];  //@ lower
    right[i] = j;                                         //@ lower
  }
  for (let i = 0; i < n; i++) {
    const line = heights[i];                              //@ ask
    let a = left[i], b = right[i];                        //@ ask
    if (a < 0 || before[a] !== line) {                    //@ ask
      a++;                                                //@ left
    }
    if (b === n || behind[b] !== line) {                  //@ ask
      b--;                                                //@ right
    }
    if (a < i && i < b && before[a] === line && behind[b] === line) {  //@ ask
      return [a + 1, b - a - 1, n - b];                   //@ found
    }
  }
  return [];                                              //@ none
}
` } }],
}
