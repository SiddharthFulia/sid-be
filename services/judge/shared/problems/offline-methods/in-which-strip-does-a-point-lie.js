// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['binary-search', 'geometry'],
  call: {
    name: 'stripNumbers',
    takes: {
      lines: { type: 'int[]', label: 'Lines, by their metre', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 6 },
      balls: { type: 'int[]', label: 'Balls, by their metre', min: -1000000000, max: 1000000000, least: 1, upTo: 200000, most: 7 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { lines: [9, 4, 15, 4, 10], balls: [4, 12, 0, 20, 9, 7] }, out: [1, 6, 0, 8, 3, 2], why: 'There are four different lines, at 4, 9, 10 and 15. The ball at 4 lies on the first line, which has the number 1. Three lines run to the left of the ball at 12, so it lies on strip 6.' },
    { in: { lines: [-3], balls: [-3, -8, 5] }, out: [1, 0, 2], why: 'One line has one strip on each side, 0 on the left and 2 on the right.' },
  ],
  hidden: [
    { name: 'On the only line', in: { lines: [0], balls: [0] }, breaks: 'Treating a ball on a line like one beside it.', catches: ['Counts a line to the strip behind it'] },
    { name: 'One line drawn three times', in: { lines: [6, 6, 6], balls: [7, 6, 5] }, breaks: 'Counting doubles. Three lines at the same metre are one line, so behind it comes strip 2.', catches: ['Counts doubles'] },
    { name: 'Lines side by side', in: { lines: [4, 5, 6], balls: [7, 5] }, breaks: 'Leaving out strips in which no whole metre lies. They have their numbers all the same.', catches: ['Leaves out strips without a whole metre'] },
    { name: 'Nine before ten', in: { lines: [10, 9, 100], balls: [50, 9] }, breaks: 'Sorting numbers like words, where 10 and 100 come before 9.', catches: ['Sorts numbers like words'] },
    { name: 'Lines in no order', in: { lines: [8, 2, 5], balls: [3, 9, 1, 6] }, breaks: 'Halving a list that is not sorted.', catches: ['Does not sort the lines'] },
    { name: 'Left of the flagpole', in: { lines: [-5, 3, -20], balls: [-6, -5, -21, 0] }, breaks: 'Negative metres. The line at −20 is the first one from the left, and −5 comes after it.' },
    { name: 'From one end to the other', in: { lines: [1000000000, -1000000000], balls: [1000000000, -1000000000, 0] }, breaks: 'Making a list with a place for every metre. Two billion places do not fit.' },
    { name: 'Largest size, a line every three metres', size: 200000, make: (r, n) => { const places = range(0, Math.ceil(n / 2)).map((i) => 3 * i); return { lines: r.shuffle([...places, ...places]).slice(0, 2 * places.length - (n % 2)), balls: r.list(n, () => r.int(-5, 3 * places.length + 5)) } }, want: ({ lines: { length }, balls }) => balls.map((x) => (x < 0 ? 0 : x > 3 * (Math.ceil(length / 2) - 1) ? 2 * Math.ceil(length / 2) : x % 3 ? 2 * Math.floor(x / 3) + 2 : 2 * (x / 3) + 1)), breaks: 'Looking at all lines for each ball. Each line is there twice, and a formula gives the numbers.', catches: ['look-at-all-lines', 'Counts doubles'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Looking at all lines for each ball. That is 40 billion looks.', catches: ['look-at-all-lines', 'Does not sort the lines', 'Sorts numbers like words'] },
  ],
  random(r, size) {
    const far = size ? 1000000000 : r.pick([6, 12])
    return { lines: r.list(size ?? r.int(1, 6), () => r.int(-far, far)), balls: r.list(size ?? r.int(1, 7), () => r.int(-far, far)) }
  },
  worst: (n) => ({ lines: range(0, n).map((i) => (i * 7919) % 100003), balls: range(0, n).map((i) => (i * 104729) % 100003) }),
  approaches: [{ code: { js: `
function stripNumbers(lines, balls) {
  const marks = [...new Set(lines)].sort((a, b) => a - b);  //@ marks
  const answers = [];                                 //@ marks
  for (const x of balls) {                            //@ ball
    let low = 0, high = marks.length;                 //@ search
    while (low < high) {                              //@ search
      const mid = (low + high) >> 1;                  //@ search
      if (marks[mid] < x) low = mid + 1;              //@ search
      else high = mid;
    }
    const on = marks[low] === x;                      //@ note
    answers.push(2 * low + (on ? 1 : 0));             //@ note
  }
  return answers;                                     //@ end
}
` } }],
}
