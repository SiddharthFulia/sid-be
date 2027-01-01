// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const star = (centre, others, front) => ({ lines: others.map((x, i) => (front(i) ? [centre, x] : [x, centre])) })
const without = (n, centre) => range(0, n).filter((x) => x !== centre)
export default {
  level: 'easy',
  sections: ['advanced-graphs'],
  call: {
    name: 'findCentre',
    takes: { lines: { type: 'int[][]', label: 'Lines (two stations)', min: 0, max: 99999, least: 2, upTo: 99999, most: 7 } },
    gives: 'int',
    valid({ lines }) {
      const n = lines.length + 1
      if (lines.some((l) => l.length !== 2 || l[0] === l[1])) return 'Each line needs two different stations, such as [4, 2].'
      if (lines.some((l) => l.some((x) => x >= n))) return `${n - 1} lines connect ${n} stations, so the last one is ${n - 1}.`
      const centre = lines[0].find((x) => lines[1].includes(x))
      if (centre === undefined || lines.some((l) => !l.includes(centre))) return 'All lines have to meet in one station.'
      if (new Set(lines.flat()).size !== n) return 'One of the lines is written twice.'
    },
  },
  examples: [
    { in: { lines: [[4, 2], [0, 2], [2, 5], [2, 1], [3, 2]] }, out: 2, why: 'Station 2 is an end of all five lines. Every other station has a single line.' },
    { in: { lines: [[1, 0], [2, 1]] }, out: 1, why: 'With three stations the star is a short chain: 0, 1, 2. Its middle is the centre.' },
    { in: { lines: [[3, 0], [1, 3], [3, 2]] }, out: 3, why: 'The central station may have any number, here it is the largest one.' },
  ],
  hidden: [
    { name: 'Station 0 in the middle', in: { lines: [[0, 1], [2, 0]] }, breaks: 'Taking a 0 for “nothing found”, as in `if (centre)`. Here station 0 is the centre, and it stands on different sides.', catches: ['Compares only the numbers that stand first'] },
    { name: 'Written second both times', in: { lines: [[1, 2], [0, 2]] }, breaks: 'Looking only at the numbers that stand first. 1 and 0 are there, and the centre 2 is not.', catches: ['Takes the first station of the first line', 'Counts only the numbers that stand first'] },
    { name: 'First in front, then behind', in: { lines: [[2, 3], [1, 2], [0, 2]] }, breaks: 'Comparing front with front. The 2 stands first in one line and second in the next.', catches: ['Compares only the numbers that stand first'] },
    { name: 'The largest number', in: { lines: [[4, 1], [4, 3], [0, 4], [2, 4]] }, breaks: 'Taking the number of lines for the number of stations. Four lines connect five stations, and the last one, 4, is left out.', catches: ['Believes there are as many stations as lines'] },
    { name: 'Largest size, by chance', size: 99999, make: 'random', breaks: 'Going through all lines again for each station: 100,000 stations times 99,999 lines.', catches: ['Takes the first station of the first line'] },
    { name: 'Largest size, always second', size: 99999, make: (r, n, c = Math.min(40000, n >> 1)) => star(c, r.shuffle(without(n + 1, c)), () => false), want: ({ lines }) => Math.min(40000, lines.length >> 1), breaks: 'Reading only the first number of each line. The centre never stands there.', catches: ['Takes the first station of the first line', 'Counts only the numbers that stand first'] },
    { name: 'Largest size, the last station', size: 99999, make: (r, n) => star(n, r.shuffle(range(0, n)), () => r.chance(0.5)), want: ({ lines }) => lines.length, breaks: 'A table with one place too few. There are 99,999 lines, and the centre is station 99,999, the 100,000th.', catches: ['Believes there are as many stations as lines'] },
  ],
  random(r, n = r.int(2, 7)) {
    const centre = r.int(0, n)
    return star(centre, r.shuffle(without(n + 1, centre)), () => r.chance(0.5))
  },
  worst: (n) => star(0, range(1, n + 1), (i) => i % 2 === 0),
  approaches: [{ code: { js: `
function findCentre(lines) {
  const [a, b] = lines[0];                                 //@ two
  if (a === lines[1][0] || a === lines[1][1]) {            //@ ask
    return a;                                              //@ same
  }
  return b;                                                //@ other
}
` } }],
}
