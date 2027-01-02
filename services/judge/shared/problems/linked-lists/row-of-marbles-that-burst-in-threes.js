// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rowOf = (r, n, colours) => {
  const row = []
  while (row.length < n) { const c = r.int(1, colours), k = row.length; row.push(k > 1 && row[k - 1] === c && row[k - 2] === c ? (c % Math.max(2, colours)) + 1 : c) }
  return row
}
export default {
  level: 'hard',
  sections: ['stacks-and-queues'],
  call: {
    name: 'afterTheShots',
    takes: {
      row: { type: 'int[]', label: 'Colours on the rail', min: 1, max: 9, least: 0, upTo: 200000, most: 8 },
      shots: { type: 'int[][]', label: 'Shots (marble, colour)', min: 0, max: 399999, least: 0, upTo: 200000, most: 6 },
    },
    gives: 'int[]',
    valid({ row, shots }) {
      if (row.some((c, i) => i > 1 && row[i - 1] === c && row[i - 2] === c)) return 'The row may not begin with three of one colour side by side.'
      if (shots.some((s) => s.length !== 2)) return 'Each shot has two numbers: the marble it comes behind, and the colour.'
      if (shots.some(([, c]) => c < 1 || c > 9)) return 'The colours are 1 to 9.'
      const early = shots.findIndex(([x], i) => x > row.length + i)
      if (early >= 0) return `Shot ${early + 1} names marble ${shots[early][0]}, which has not come yet.`
    },
  },
  examples: [
    { in: { row: [1, 2, 3, 3, 2, 2], shots: [[3, 3], [3, 2], [1, 4]] }, out: [1, 4, 2], why: 'Three of colour 3 burst. Then 2 meets 2 2, and these burst as well. The second shot names marble 3. Left of its group lay marble 2, which is gone too, and left of that one lay marble 1. So it comes behind marble 1. The last shot comes in between.' },
    { in: { row: [5, 5], shots: [[1, 3], [1, 5], [3, 3], [5, 3]] }, out: [], why: 'After three shots the row is 5 5 3 3 5. The last one makes three of colour 3. They burst, 5 5 meets 5, and nothing is left.' },
    { in: { row: [], shots: [[0, 7], [0, 7], [2, 4]] }, out: [7, 4, 7], why: 'The rail is empty at first. Both marbles of colour 7 go to the front, so marble 2 lies left of marble 1. The last shot comes between them.' },
  ],
  hidden: [
    { name: 'Nothing there, nothing shot', in: { row: [], shots: [] }, breaks: 'Looking at the first marble of an empty rail.' },
    { name: 'Everything to the front', in: { row: [6], shots: [[0, 2], [0, 6]] }, breaks: 'Taking 0 for a marble that is not there. It means the front of the rail.' },
    { name: 'The number is not the place', in: { row: [1, 2, 3, 4], shots: [[1, 5], [4, 6]] }, breaks: 'Counting to the fourth place. Marble 4 lies in the fifth place by then, and the 6 has to come last.', catches: ['Takes the number for the place'] },
    { name: 'Two meet and stay', in: { row: [1, 5, 5, 1, 2], shots: [[2, 5]] }, breaks: 'Bursting two marbles of one colour because they have just met. It still takes three.', catches: ['Lets two burst when a gap closes'] },
    { name: 'Two and two meet', in: { row: [8, 8, 3, 3, 8, 8, 1], shots: [[4, 3]] }, breaks: 'Taking away exactly three. When the gap closes, four of colour 8 lie there, and all four burst.', catches: ['Takes away three and never more', 'Stops after the first burst'] },
    { name: 'Behind one that has burst', in: { row: [6, 2, 2, 3], shots: [[2, 2], [3, 9], [5, 4]] }, breaks: 'Tying a marble to one that is gone, or leaving the shot out. Both shots come directly behind marble 1.', catches: ['Ties a shot to the marble that has burst', 'Loses the shots at marbles that have burst'] },
    { name: 'The one left of it bursts later', in: { row: [3, 8, 5, 5, 8], shots: [[4, 5], [2, 8], [3, 1], [6, 2]] }, breaks: 'Asking only once what lay left of the group. Marble 3 leads to 2, which has burst as well, and from there to 1.', catches: ['Asks only once what lay left'] },
    { name: 'Nothing lay left of it', in: { row: [4, 4, 7], shots: [[2, 4], [1, 9], [4, 2]] }, breaks: 'A group at the very front. Shots at its marbles go to the front, and not behind the 7.', catches: ['Shoots behind the one on the right instead'] },
    { name: 'A thousand marbles by chance', size: 1000, make: 'random', breaks: 'Any slip in a long game with bursts and shots at marbles that are gone.', catches: ['Stops after the first burst', 'Takes the number for the place'] },
    { name: 'Largest size, always at the end', size: 200000, make: 'worst', want: ({ row, shots }) => [...row, ...shots.map(([, c]) => c)], breaks: 'Searching the marble from the left. It is always the last one, and nothing ever bursts, so the row grows to 400,000.', catches: ['search-and-push'] },
    { name: 'Largest size, all at one burst marble', size: 200000, make(r, n) {
      const m = Math.floor((n + 1) / 3), left = range(0, m).flatMap((i) => [1 + (i % 9), 1 + (i % 9)]), right = range(0, m - 1).map((i) => 1 + (i % 9)).reverse()
      return { row: [...left, ...right], shots: [[2 * m, 1 + ((m - 1) % 9)], ...range(1, n).map((i) => [2 * m, 1 + (i % 2)])] }
    }, want: ({ shots }) => shots.slice(1).map(([, c]) => c).reverse(), breaks: 'Following all marks for each shot. The first one sets off 66,000 bursts, and the others aim at the marble that lay in the middle.', catches: ['search-and-push', 'Stops after the first burst'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Moving the rest of the row for each shot and each burst. 200,000 shots come down at any place.', catches: ['search-and-push', 'Shoots behind the one on the right instead'] },
  ],
  random(r, n = r.int(0, 7)) {
    const many = n > 8, colours = many ? 4 : r.int(2, 3), row = rowOf(r, n, colours)
    return { row, shots: r.list(many ? n : r.int(0, 6), (i) => [!many && r.chance(0.3) ? Math.max(0, n + i - r.int(0, 2)) : r.int(0, n + i), r.int(1, colours)]) }
  },
  worst: (n) => ({ row: range(0, n).map((i) => 1 + (i % 2)), shots: range(0, n).map((i) => [n + i, 1 + ((n + i) % 2)]) }),
  approaches: [{ code: { js: `
function afterTheShots(row, shots) {
  const n = row.length, colour = [0, ...row], total = n + 1 + shots.length;
  const before = Array(total).fill(0), behind = Array(total).fill(0);
  const mark = Array.from({ length: total }, (_, m) => m);
  for (let m = 0; m <= n; m++) {
    before[m] = (m + n) % (n + 1);             //@ begin
    behind[m] = (m + 1) % (n + 1);             //@ begin
  }
  for (let [x, c] of shots) {
    const marble = colour.length;
    colour.push(c);
    while (mark[x] !== x) {
      mark[x] = mark[mark[x]];                 //@ mark
      x = mark[x];                             //@ mark
    }
    let left = x, right = behind[x], count = 1;
    before[marble] = left;                     //@ tie
    behind[marble] = right;                    //@ tie
    behind[left] = before[right] = marble;     //@ tie
    while (c !== 0) {
      while (colour[left] === c) {
        left = before[left];                   //@ look
        count++;                               //@ look
      }
      while (colour[right] === c) {
        right = behind[right];                 //@ look
        count++;                               //@ look
      }
      if (count < 3) break;
      for (let m = behind[left]; m !== right; m = behind[m]) {
        mark[m] = left;                        //@ gone
      }
      behind[left] = right;                    //@ close
      before[right] = left;                    //@ close
      c = colour[left];                        //@ close
      count = 0;                               //@ close
    }
  }
  const rest = [];
  for (let m = behind[0]; m !== 0; m = behind[m]) rest.push(colour[m]);
  return rest;                                 //@ end
}
` } }],
}
