// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  call: {
    name: 'mostPoints',
    takes: { row: { type: 'string', label: 'Colours', letters: 'abcdefghijklmnopqrstuvwxyz', least: 1, upTo: 100, most: 10 } },
    gives: 'int',
  },
  examples: [
    { in: { row: 'rggrggr' }, out: 21, why: 'Take the red one in the middle for 1 point. Now four green ones touch: 16 points. The last two red ones give 4.' },
    { in: { row: 'gbggggb' }, out: 27, why: 'Take the first blue one for 1 point. Then five green ones touch: 25. The last blue one gives 1. To bring the two blue ones together would cost more than it gives.' },
    { in: { row: 'byyyy' }, out: 17, why: 'Nothing can join here. The four yellow ones give 16 points in one move, and the blue one gives 1.' },
  ],
  hidden: [
    { name: 'A single marble', in: { row: 'q' }, breaks: 'A loop that needs at least two places. One marble gives 1 point.' },
    { name: 'All of one colour', in: { row: 'eeeeee' }, breaks: 'Taking equal neighbours one after the other. Six at once give 36 points, not 6.' },
    { name: 'Nothing ever joins', in: { row: 'hotel' }, breaks: 'A start value that stays when no two colours are equal. Five single marbles give 5 points.' },
    { name: 'The one in the middle first', in: { row: 'vwwuww' }, breaks: 'Taking the longest group first. The single one between the two pairs has to go before them.', catches: ['Takes the longest group first', 'Counts the groups as they lie there'] },
    { name: 'The three in the middle first', in: { row: 'saaass' }, breaks: 'Clearing away the single ones first. The one in front is worth more when it waits for the other two.', catches: ['Clears the shortest groups first'] },
    { name: 'Two that should not meet', in: { row: 'mcfcccf' }, breaks: 'Waiting whenever an equal one is left. If the first f goes early, four of the colour c touch, and that is worth more.', catches: ['Waits as long as another one may come'] },
    { name: 'One joins, one does not', in: { row: 'dkdkkkd' }, breaks: 'Two indexes only. All of a colour together or none is not enough here: the first d goes alone, the other two together.', catches: ['Solves stretches without knowing who waits'] },
    { name: 'A team with a gap', in: { row: 'zpipiiip' }, breaks: 'Treating each stretch as if nothing outside could join it. Here the best team of a colour leaves one of them out.', catches: ['Solves stretches without knowing who waits'] },
    { name: 'Largest size, by chance', size: 100, make: 'random', breaks: 'Trying the orders. Even with a memory for whole rows there are far too many different rows.', catches: ['every-order'] },
    { name: 'Largest size, two colours in turn', size: 100, make: (r, n) => ({ row: upTo(n).map((i) => 'ab'[i % 2]).join('') }), breaks: 'A table for stretches that forgets answers. Here almost every stretch is asked for with many numbers of waiting marbles.', catches: ['every-order'] },
    { name: 'Largest size, only one colour', size: 100, make: (r, n) => ({ row: 'k'.repeat(n) }), want: ({ row }) => row.length ** 2, breaks: 'Going through all teams of 100 equal marbles one by one instead of by their last member and their size.' },
    { name: 'Largest size, short runs of four colours', size: 100, make: (r, n) => { let row = ''; while (row.length < n) row += r.pick('wxyz').repeat(r.int(1, 4)); return { row: row.slice(0, n) } }, breaks: 'A rule that fits one or two joins. Here groups join over many others, and some are better left alone.', catches: ['every-order', 'Takes the longest group first'] },
  ],
  random: (r, n) => ({ row: r.list(n || r.int(1, 9), () => r.pick(n ? 'abc' : 'aabbc')).join('') }),
  approaches: [{ code: { js: `
function mostPoints(row) {
  const n = row.length;
  const most = Array.from({ length: n + 2 }, () => new Array(n + 1).fill(0));
  for (let l = n - 1; l >= 0; l--) {
    const spots = [];
    for (let p = l; p < n; p++) if (row[p] === row[l]) spots.push(p);   //@ spots
    const gaps = spots.map((p, a) => new Array(a + 2).fill(0));
    for (let a = 1; a < spots.length; a++) {
      for (let b = 0; b < a; b++) {
        const gap = most[spots[b] + 1][spots[a]];
        for (let k = 1; k <= b + 1; k++) {
          gaps[a][k + 1] = Math.max(gaps[a][k + 1], gaps[b][k] + gap);   //@ join
        }
      }
    }
    spots.forEach((p, a) => {
      let done = 0;
      for (let k = 1; k <= a + 1; k++) done = Math.max(done, gaps[a][k] + k * k);   //@ leave
      for (let e = p + 1; e <= n; e++) {
        most[l][e] = Math.max(most[l][e], done + most[p + 1][e]);   //@ rest
      }
    });
  }
  return most[0][n];                                         //@ end
}
` } }],
}
