// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-grids'],
  call: {
    name: 'leastDriving',
    takes: { jobs: { type: 'int[][]', label: 'Row and column of each job', min: 0, max: 9, least: 1, upTo: 50000, most: 9 } },
    gives: 'int',
    valid: ({ jobs }) => (jobs.every((j) => j.length === 2) ? undefined : 'Each job needs two numbers, a row and a column.'),
  },
  examples: [
    { in: { jobs: [[2, 4], [3, 5], [2, 0], [3, 0], [1, 4], [0, 5]] }, out: 8, why: 'One crane takes the jobs 1, 2, 5 and 6 on the right and drives 2 + 3 + 2. The other one takes 3 and 4 on the left and drives 1.' },
    { in: { jobs: [[9, 0], [0, 9], [5, 7]] }, out: 7, why: 'The first two jobs cost nothing, one for each crane. To (5, 7) the crane at (0, 9) drives 5 + 2 = 7. The other one would drive 4 + 7 = 11.' },
    { in: { jobs: [[7, 2], [7, 2], [7, 2]] }, out: 0, why: 'All jobs lie on one field. Whoever stands there stays.' },
  ],
  hidden: [
    { name: 'One job', in: { jobs: [[4, 4]] }, breaks: 'A start in a corner of the yard. The crane is placed at the job at once, so the answer is 0.' },
    { name: 'Two jobs far apart', in: { jobs: [[0, 0], [9, 9]] }, breaks: 'Placing only one crane for free. The second one has a first job too, and it costs nothing.', catches: ['Only one crane works', 'The second crane starts at the first job'] },
    { name: 'The nearer one is wrong', in: { jobs: [[0, 0], [0, 5], [0, 3], [0, 5], [0, 3]] }, breaks: 'Sending the nearer crane each time. It drives back and forth between column 5 and 3 for 6 in all, and the other one could come once for 3.', catches: ['Sends the nearer crane'] },
    { name: 'One crane takes two jobs in a row', in: { jobs: [[1, 1], [1, 2], [8, 8], [8, 9]] }, breaks: 'Cranes that take turns. Here each one does two jobs one after the other, and together they drive 2 fields.', catches: ['The cranes take turns', 'Only one crane works'] },
    { name: 'Across the corner', in: { jobs: [[0, 0], [9, 0], [3, 3]] }, breaks: 'Counting a slanted way as one move for a row and a column together. From (0, 0) to (3, 3) a crane drives 6 fields and not 3.', catches: ['Drives across the corner'] },
    { name: 'Fourteen jobs', make: (r) => ({ jobs: range(0, 14).map(() => r.ints(2, 0, 9)) }), breaks: 'Small mistakes that only add up over many jobs, such as a waiting crane that is remembered at the wrong field.', catches: ['Sends the nearer crane', 'The cranes take turns', 'The second crane starts at the first job'] },
    { name: 'Two thousand jobs', size: 2000, make: 'random', breaks: 'Trying every way to share the jobs. The number of ways has 603 digits.', catches: ['every-split', 'Sends the nearer crane'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Comparing each job with all earlier ones. That makes 1,250 million steps, and there are only 100 fields.', catches: ['every-split', 'last-job'] },
    { name: 'Largest size, from corner to corner', size: 50000, make: (r, n) => ({ jobs: range(0, n).map((i) => [[0, 0], [9, 9], [0, 9]][i % 3]) }), want: ({ jobs }) => Math.max(0, jobs.length - 2 - Math.floor((jobs.length - 1) / 3)) * 9, breaks: 'Hoping that two cranes never have to move for long. With three corners one of them has to drive 9 fields for two jobs out of three.',
 catches: ['every-split', 'last-job', 'Only one crane works'] },
    { name: 'Largest size, two places', size: 50000, make: (r, n) => ({ jobs: range(0, n).map(() => (r.int(0, 1) ? [9, 9] : [0, 0])) }), want: () => 0, breaks: 'Cranes that take turns. The jobs jump between two corners by chance, and one crane in each corner never has to drive.', catches: ['every-split', 'last-job', 'The cranes take turns', 'Only one crane works'] },
  ],
  random: (r, n = null) => ({ jobs: range(0, n ?? r.int(1, 8)).map(() => (n ? r.ints(2, 0, 9) : r.ints(2, 0, 4))) }),
  worst: (n) => ({ jobs: range(0, n).map((i) => [(i * 7) % 10, (i * 3 + (i >> 3)) % 10]) }),
  approaches: [{ code: { js: `
function leastDriving(jobs) {
  const waits = new Array(100).fill(Infinity);  // the other crane is on this field
  let free = 0;                       // the other crane has not worked yet //@ first
  for (let i = 1; i < jobs.length; i++) {
    const [lastRow, lastCol] = jobs[i - 1];
    const [r, c] = jobs[i];
    const on = Math.abs(lastRow - r) + Math.abs(lastCol - c);
    let come = free;
    for (let f = 0; f < 100; f++) {
      const drive = Math.abs(Math.floor(f / 10) - r) + Math.abs((f % 10) - c);
      come = Math.min(come, waits[f] + drive);
      waits[f] += on;                                  //@ stay
    }
    free += on;                                        //@ stay
    const last = lastRow * 10 + lastCol;
    waits[last] = Math.min(waits[last], come);         //@ swap
  }
  return Math.min(free, ...waits);                     //@ end
}
` } }],
}
