// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const quarter = (n) => Math.max(1, n >> 2)
const sinking = (i, count) => 1000 - Math.floor((i * 1000) / count)
function wholeRow({ heights, cuts }) {
  const at = Array(1001).fill(0), sums = [0]
  for (const h of heights) at[h]++
  for (let lid = 1, higher = heights.length; lid <= 1000; lid++) { higher -= at[lid - 1]; sums.push(sums[lid - 1] + higher) }
  let lowest = 1000
  return cuts.map(([, , height]) => sums[lowest = Math.min(lowest, height)])
}
export default {
  level: 'very hard',
  sections: ['offline-methods'],
  call: {
    name: 'heightsAfterCuts',
    takes: {
      heights: { type: 'int[]', label: 'Height of each bush', min: 1, max: 1000, least: 1, upTo: 200000, most: 8 },
      cuts: { type: 'int[][]', label: 'Rounds (first, last, height)', min: 0, max: 199999, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ heights, cuts }) {
      for (const cut of cuts) {
        if (cut.length !== 3) return 'A round has three numbers: the first bush, the last bush and the height.'
        if (cut[0] > cut[1]) return 'The first bush of a round comes before the last one, or is the same.'
        if (cut[1] >= heights.length) return `The bushes go from 0 to ${heights.length - 1}.`
        if (cut[2] < 1 || cut[2] > 1000) return 'The shears are held between 1 and 1,000 cm.'
      }
      return undefined
    },
  },
  time: 2500,
  examples: [
    { in: { heights: [7, 3, 9, 5, 9, 6, 2, 7], cuts: [[0, 7, 8], [2, 5, 4], [0, 7, 6], [1, 3, 9]] }, out: [46, 16, 33, 11], why: 'The first round takes 1 off each of the two bushes with 9. In the second round 8, 5, 8 and 6 all become 4. In the third one the two bushes with 7 become 6. The last round cuts nothing: 3, 4 and 4 are left there.' },
    { in: { heights: [4, 4, 4], cuts: [[0, 1, 2], [1, 2, 3]] }, out: [4, 5], why: 'Bush 1 is 2 high after the first round. It stays so when the shears pass at 3.' },
    { in: { heights: [5], cuts: [[0, 0, 7], [0, 0, 3]] }, out: [5, 3], why: 'At 7 the shears pass over the bush without touching it.' },
  ],
  hidden: [
    { name: 'One bush', in: { heights: [1000], cuts: [[0, 0, 1000], [0, 0, 1]] }, breaks: 'A tree that needs two halves. Here the whole row is one bush, first as high as the shears, then far above them.', catches: ['Adds up before it cuts'] },
    { name: 'Shears above everything', in: { heights: [4, 9, 2], cuts: [[0, 2, 1000], [0, 2, 5]] }, breaks: 'Giving every bush of the stretch the height of the shears. Only the 9 is ever touched here.', catches: ['Gives all bushes the height of the shears'] },
    { name: 'More than the highest one is cut', in: { heights: [7, 5, 5, 3], cuts: [[0, 3, 5], [0, 3, 4]] }, breaks: 'Cutting only the highest bush of a part. In the second round three bushes stand at 5, and the old count still says one.', catches: ['Cuts only the largest height of a part'] },
    { name: 'The whole row, then the middle', in: { heights: [5, 9, 4, 9], cuts: [[0, 3, 6], [1, 2, 9]] }, breaks: 'Noting a cut for the whole row and not telling the halves. The next round asks only for bushes 1 and 2.', catches: ['Does not hand a cut down'] },
    { name: 'A low half below a cut', in: { heights: [9, 9, 2, 3], cuts: [[0, 3, 5], [2, 3, 9]] }, breaks: 'Handing the cut at 5 down to a half whose bushes are all lower. They would grow to 5.', catches: ['Hands a cut down to lower bushes too'] },
    { name: 'The highest on both sides', in: { heights: [6, 1, 6, 2], cuts: [[0, 3, 4], [0, 1, 3]] }, breaks: 'Counting how often the largest stands in one half only. Both halves have a 6, so 4 cm fall and not 2.', catches: ['Counts the highest of one half only'] },
    { name: 'One half far above the other', in: { heights: [9, 7, 3, 1], cuts: [[0, 3, 5]] }, breaks: 'Taking the largest of the lower half as the second largest, whatever the higher half has. The 7 is above the shears as well.', catches: ['Forgets the second largest of the higher half'] },
    { name: 'Higher shears the second time', in: { heights: [8, 8, 8, 8, 8], cuts: [[0, 4, 3], [0, 4, 6], [4, 4, 3]] }, breaks: 'Letting a later round replace an earlier one. Nothing grows back, so 3 stays 3 when the shears pass at 6.', catches: ['Gives all bushes the height of the shears'] },
    { name: 'Three thousand bushes, by chance', size: 3000, make: 'random', breaks: 'Any slip in the numbers a part keeps. 750 rounds over stretches of every length.', catches: ['Forgets the second largest of the higher half', 'Does not hand a cut down', 'Does not cut the last bush'] },
    { name: 'Largest size, always the whole row', size: 200000, make: (r, n) => ({ heights: r.ints(n, 1, 1000), cuts: r.list(quarter(n), (i) => [0, n - 1, sinking(i, quarter(n))]) }), want: wholeRow, breaks: 'Looking at all 200,000 bushes in each of the 50,000 rounds.', catches: ['each-bush: python, js, cpp'], near: ['each-bush: java'] },
    { name: 'Largest size, nearly the whole row', size: 200000, make: (r, n) => ({ heights: r.ints(n, 1, 1000), cuts: r.list(quarter(n), (i) => [r.int(1, quarter(n)), n - 2, sinking(i, quarter(n))]) }), breaks: 'Going along the stretch bush by bush. The shears sink slowly, and each round still cuts a little.', catches: ['each-bush: python, js'], near: ['each-bush: java, cpp'] },
    { name: 'Largest size, shears that sink', size: 200000, make: (r, n) => ({ heights: r.ints(n, 1, 1000), cuts: r.list(quarter(n), (i) => [...[r.int(0, n - 1), r.int(0, n - 1)].sort((a, b) => a - b), sinking(i, quarter(n))]) }), breaks: 'A tree that goes down to each higher bush. This is the input on which the parts are opened most often.', catches: ['each-bush: python'], near: ['each-bush: js, java, cpp'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going along 67,000 bushes on average in each round.', catches: ['each-bush: python'], near: ['each-bush: js, java, cpp'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), top = n ? 1000 : 9
    return { heights: r.ints(size, 1, top), cuts: r.list(n ? quarter(n) : r.int(1, 5), () => [...[r.int(0, size - 1), r.int(0, size - 1)].sort((a, b) => a - b), r.int(1, top)]) }
  },
  worst: (n) => ({ heights: range(0, n).map((i) => ((i * 7919) % 1000) + 1), cuts: range(0, quarter(n)).map((i) => [0, n - 1, sinking(i, quarter(n))]) }),
  approaches: [{ code: { js: `
function heightsAfterCuts(heights, cuts) {
  let size = 1;
  while (size < heights.length) size *= 2;
  const top = new Array(2 * size).fill(0), total = new Array(2 * size).fill(0);
  const second = new Array(2 * size).fill(-1), many = new Array(2 * size).fill(1);
  heights.forEach((h, i) => { top[size + i] = total[size + i] = h; });

  const join = (i) => {
    const a = 2 * i, b = a + 1;
    top[i] = Math.max(top[a], top[b]);
    many[i] = (top[a] === top[i] ? many[a] : 0) + (top[b] === top[i] ? many[b] : 0);
    second[i] = Math.max(top[a] === top[i] ? second[a] : top[a],
      top[b] === top[i] ? second[b] : top[b]);
    total[i] = total[a] + total[b];
  };
  const press = (i, lid) => {
    if (second[i] < lid) {                                        //@ fits
      total[i] -= many[i] * (top[i] - lid);                       //@ fits
      top[i] = lid;                                               //@ fits
      return;                                                     //@ fits
    }
    if (top[2 * i] > lid) press(2 * i, lid);                      //@ deeper
    if (top[2 * i + 1] > lid) press(2 * i + 1, lid);              //@ deeper
    join(i);
  };
  const cut = (i, left, right, first, last, height) => {
    if (first <= left && right <= last) {                         //@ covered
      if (top[i] > height) press(i, height);                      //@ covered
      return total[i];
    }
    if (top[2 * i] > top[i]) press(2 * i, top[i]);                //@ open
    if (top[2 * i + 1] > top[i]) press(2 * i + 1, top[i]);        //@ open
    const middle = (left + right) >> 1;                           //@ open
    let rest = 0;                                                 //@ open
    if (first <= middle) rest += cut(2 * i, left, middle, first, last, height);
    if (last > middle) rest += cut(2 * i + 1, middle + 1, right, first, last, height);
    join(i);
    return rest;
  };

  for (let i = size - 1; i > 0; i--) join(i);                     //@ build
  return cuts.map(([first, last, height]) =>                      //@ call
    cut(1, 0, size - 1, first, last, height));                    //@ note
}
` } }],
}
