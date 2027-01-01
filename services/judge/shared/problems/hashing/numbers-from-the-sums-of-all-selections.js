// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const rising = (list) => [...list].sort((a, b) => a - b)
const sumsOf = (pipes) => pipes.reduce((sums, x) => [...sums, ...sums.map((s) => s + x)], [0])
const equal = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
function halves(left, size) {
  const low = [], high = []
  let done = 0
  for (const x of left) if (done < high.length && high[done] === x) done++; else { low.push(x); high.push(x + size) }
  return [low, high]
}
function pipesOf(days) {
  const pipes = []
  let left = rising(days)
  while (left.length > 1) {
    const size = left[1] - left[0], [low, high] = halves(left, size)
    if (low.length * 2 !== left.length || !(low.includes(0) || high.includes(0))) return null
    pipes.push(low.includes(0) ? size : -size)
    left = low.includes(0) ? low : high
  }
  return left[0] === 0 ? pipes : null
}
const mixed = (r, pipes) => ({ days: r.shuffle(sumsOf(pipes)) })
const stirred = (pipes) => { const sums = sumsOf(pipes); return { days: sums.map((_, i) => sums[(i * 7 + 3) % sums.length]) } }
export default {
  level: 'very hard',
  sections: ['backtracking', 'sorting'],
  call: {
    name: 'pipeAmounts',
    takes: { days: { type: 'int[]', label: 'Change on each day', min: -150000, max: 150000, least: 2, upTo: 32768, most: 8 } },
    gives: 'int[]',
    valid: ({ days }) => {
      if (!Number.isInteger(Math.log2(days.length))) return 'Change on each day: with 1, 2, 3 … pipes there are 2, 4, 8 … days, so the list needs such a length.'
      const pipes = pipesOf(days)
      if (!pipes) return 'Change on each day: no pipes fit these numbers. Write down the sums of all selections of a few numbers, also the 0 for none.'
      return pipes.some((x) => Math.abs(x) > 10000) ? 'Change on each day: one pipe alone moves the level by 10,000 at most.' : undefined
    },
  },
  examples: [
    { in: { days: [4, 0, 8, -4, 3, 1, -1, 5] }, out: [3, -4, 5], why: 'Three pipes have 8 selections. None open gives 0, one alone 3, −4 or 5, two together −1, 8 or 1, and all three 4.' },
    { in: { days: [0, 3, -3, 0] }, out: [3, -3], why: 'One pipe fills by 3 and one drains by 3. Both together change nothing, so the 0 is there twice.' },
    { in: { days: [0, -6] }, out: [-6], why: 'A single pipe, and it drains. The 0 is the day on which it was closed.' },
  ],
  hidden: [
    { name: 'One blocked pipe', in: { days: [0, 0] }, breaks: 'Throwing away equal notes. Two days with 0 stand for one pipe that does nothing, and the answer is a list with one 0.', catches: ['Keeps equal notes only once'] },
    { name: 'Two drains', in: { days: [-9, 0, -2, -7] }, breaks: 'Forgetting the signs. Both pipes drain, by 2 and by 7.', catches: ['Forgets that a pipe can drain', 'Reads the sign the wrong way round'] },
    { name: 'Three equal pipes', in: stirred([6, 6, 6]), breaks: 'Looking up partners without counting them. 6 and 12 are there three times each.', catches: ['Keeps equal notes only once'] },
    { name: 'The large one fills', in: { days: [-7, 5, 0, -4, 2, -3, 1, -2] }, breaks: 'Taking the largest size first when the drains are chosen. 3 and 4 make the −7, the 5 has no place in it.', catches: ['Chooses the drains from the largest down'] },
    { name: 'A 0 in both halves', in: { days: [10, 0, -2, 8, -10, 0, 2, -8] }, breaks: 'Stopping when both halves hold a 0. Then both signs are right, and any of them may be taken.' },
    { name: 'Four pipes', in: stirred([-5, 7, -8, 11]), breaks: 'Pairing neighbours in the sorted list. With the sizes 5, 7, 8 and 11 the partners soon lie further apart.', catches: ['Pairs up neighbours in the sorted list', 'Reads the sign the wrong way round'] },
    { name: 'Three small drains, one large pipe', in: stirred([-2, 8, -3, -4]), breaks: 'Filling the lowest day with the largest size that fits. −9 is made of 2, 3 and 4, and with the 8 a 1 would be left.', catches: ['Chooses the drains from the largest down'] },
    { name: 'Only blocked pipes', in: { days: Array(16).fill(0) }, breaks: 'Waiting for a gap that is larger than 0. Four pipes do nothing, and the answer is four times 0.', catches: ['Keeps equal notes only once'] },
    { name: 'Fifteen pipes, by chance', size: 15, make: (r, n) => mixed(r, r.list(n, () => r.int(-10000, 10000))), breaks: 'Testing every choice of signs against all days. For 15 pipes there are 32,768 choices.', catches: ['every-sign'] },
    { name: 'Fifteen drains', size: 15, make: (r, n) => mixed(r, r.list(n, () => -r.int(1, 10000))), breaks: 'Hoping that the right signs are tried early. Here all fifteen are negative.', catches: ['every-sign', 'Forgets that a pipe can drain'] },
    { name: 'Fifteen equal drains', size: 15, make: (r, n) => mixed(r, Array(n).fill(-10000)), breaks: 'Mixing up equal notes. There are only 16 different numbers, and some of them stand there 6,435 times.', catches: ['every-sign', 'Keeps equal notes only once'] },
    { name: 'Fifteen equal pipes that fill', size: 15, make: (r, n) => mixed(r, Array(n).fill(10000)), breaks: 'Waiting for a negative day. Here the lowest day is the 0 itself, and the highest is 150,000.', catches: ['Reads the sign the wrong way round', 'Keeps equal notes only once'] },
    { name: 'Fifteen pipes, most of them blocked', size: 15, make: (r, n) => mixed(r, [r.int(1, 10000), r.int(1, 10000), ...Array(n - 2).fill(0)]), breaks: 'Looking for the partner of each day from the start of the list. Only 4 different numbers come, each at least 8,192 times.', catches: ['Keeps equal notes only once'] },
  ],
  same: (got, want, { days }) => Array.isArray(got) && got.every(Number.isInteger) && got.length === Math.log2(days.length) && equal(rising(sumsOf(got)), rising(days)),
  random: (r, n = 0) => mixed(r, r.list(n ? Math.min(15, n) : r.int(1, 3), () => (n ? r.int(-10000, 10000) : r.int(-9, 9)))),
  approaches: [{ code: { js: `
function pipeAmounts(days) {
  let left = [...days].sort((a, b) => a - b);      //@ begin
  const pipes = [];                                //@ begin
  while (left.length > 1) {
    const size = left[1] - left[0];                //@ gap
    const low = [], high = [];                     //@ split
    let done = 0;                                  //@ split
    for (const x of left) {                        //@ split
      if (done < high.length && high[done] === x) {        //@ split
        done++;                                    //@ split
      } else {
        low.push(x);                               //@ split
        high.push(x + size);                       //@ split
      }
    }
    if (low.includes(0)) {
      pipes.push(size);                            //@ low
      left = low;                                  //@ low
    } else {
      pipes.push(-size);                           //@ high
      left = high;                                 //@ high
    }
  }
  return pipes;                                    //@ end
}
` } }],
}
