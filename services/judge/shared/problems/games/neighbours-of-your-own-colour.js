// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const other = (ball) => (ball === 'R' ? 'B' : 'R')
const striped = (r, n, most) => { let row = '', ball = r.pick(['R', 'B']); while (row.length < n) { row += ball.repeat(Math.min(n - row.length, r.int(1, most))); ball = other(ball) } return row }
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'redWins',
    takes: { row: { type: 'string', label: 'Balls in the gutter', letters: 'RB', lettersSay: 'only R and B', least: 1, upTo: 200000, most: 12 } },
    gives: 'bool',
  },
  examples: [
    { in: { row: 'RRRRBBBRBB' }, out: true, why: 'Red can take a ball out of the first four, and then another one. Blue can take one out of three. So Red, Blue and Red move, and then Blue is stuck.' },
    { in: { row: 'BBBBRRRR' }, out: false, why: 'Each of them has two moves. After four moves it is Red’s turn again, and Red is the first one without a move.' },
    { in: { row: 'BRRBR' }, out: false, why: 'No red ball lies between two red ones, so Red cannot even make the first move.' },
  ],
  hidden: [
    { name: 'A single ball', in: { row: 'R' }, breaks: 'Code that looks at both neighbours of every ball. Here there is none, and Red has lost at once.' },
    { name: 'More red than blue', in: { row: 'RRBRRBRRB' }, breaks: 'Counting the balls of each colour. Six of the nine are red, and none of them lies between two red ones.', catches: ['Counts the balls of each colour'] },
    { name: 'A tie', in: { row: 'RRRBBB' }, breaks: 'Giving a tie to Red. After one move each it is Red who has to move again.', catches: ['Gives a tie to Red'] },
    { name: 'Long red stretches at the ends', in: { row: 'RRRBBBBRR' }, breaks: 'Taking balls from the ends of the row as well. The outermost balls have only one neighbour and stay.', catches: ['Takes balls at the ends too'] },
    { name: 'One long stretch against two short ones', in: { row: 'BBBRRRRRRBBB' }, breaks: 'Counting stretches. Blue has two and Red only one, but this one gives four moves.', catches: ['Counts a long stretch as one move', 'Takes three balls for each move'] },
    { name: 'Many small ones', in: { row: 'BBBBRRRBRRRBRRR' }, breaks: 'Comparing only the longest stretches. Three times one move is more than two.', catches: ['Compares only the longest stretches'] },
    { name: 'One stretch against two', in: { row: 'RRRRBBBRBBB' }, breaks: 'Comparing only the longest stretches. Red has the longest one, but Blue has as many moves in two shorter ones.', catches: ['Compares only the longest stretches'] },
    { name: 'Six against three', in: { row: 'BRRRRRRBBB' }, breaks: 'Calling it a tie because each has one long stretch. Four moves against one is no tie.', catches: ['Counts a long stretch as one move'] },
    { name: 'Five in a row', in: { row: 'RRRRRBBBB' }, breaks: 'Taking away three balls at once. Of five red balls three can go one after the other, not one.', catches: ['Takes three balls for each move'] },
    { name: 'Most balls, two colours in turn', size: 200000, make: (r, n) => ({ row: 'RB'.repeat(n).slice(0, n) }), want: () => false, breaks: 'Believing that somebody can always move in such a long row. Nobody ever can here.' },
    { name: 'Most balls, and a late start', size: 200000, make: (r, n) => { const q = n >> 2, first = 'RB'.repeat(n).slice(0, n - 2 * q - 1); return { row: `${first}${'R'.repeat(q + 1)}${'B'.repeat(q)}` } }, breaks: 'Playing it ball by ball and looking for the next one from the front each time. The first half has nothing to take.', catches: ['play-it-out', 'Counts a long stretch as one move'] },
    { name: 'Most balls, thousands of threes', size: 200000, make: (r, n) => { const long = n >> 3; return { row: `${'B'.repeat(long)}${'RRRB'.repeat(n).slice(0, n - long)}` } }, want: () => true, breaks: 'Looking for the longest stretch. Blue has one of 25,000 balls, and Red has over 40,000 short ones.', catches: ['Compares only the longest stretches'], near: ['play-it-out'] },
    { name: 'Most balls, by chance', size: 200000, make: 'random', breaks: 'A count that is off by one in some of many stretches.', near: ['play-it-out'] },
  ],
  random: (r, n = r.int(1, 12)) => ({ row: striped(r, n, n > 12 ? 40 : 5) }),
  worst: (n) => { const q = n >> 2; return { row: `${'RB'.repeat(n).slice(0, n - 2 * q)}${'R'.repeat(q)}${'B'.repeat(q)}` } },
  approaches: [{ code: { js: `
function redWins(row) {
  let red = 0, blue = 0;                             //@ begin
  for (let i = 1; i < row.length - 1; i++) {
    if (row[i] === row[i - 1] && row[i] === row[i + 1]) {   //@ look
      if (row[i] === 'R') red++;                     //@ red
      else blue++;                                   //@ blue
    }
  }
  return red > blue;                                 //@ end
}
` } }],
}
