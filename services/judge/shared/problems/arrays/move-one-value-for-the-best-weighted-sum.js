// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const scoreOf = (points) => points.reduce((score, x, i) => score + (i + 1) * x, 0)
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'binary-search'],
  call: {
    name: 'bestQuizScore',
    takes: { points: { type: 'int[]', label: 'Points in each topic', min: -1000000, max: 1000000, least: 2, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { points: [-4, 1, 1, -2, 3, -1] }, out: 9, why: 'As it is, the score is −4 + 2 + 3 − 8 + 15 − 6 = 2. Put the last topic in behind the first one. Then it is −4 − 2 + 3 + 4 − 10 + 18 = 9.' },
    { in: { points: [4, -5, 2, 1] }, out: 18, why: 'The first topic goes to the very end: −5 + 4 + 3 + 16 = 18. Before it was 4 − 10 + 6 + 4 = 4.' },
    { in: { points: [-5, 2, 3, 7] }, out: 36, why: 'The points rise from topic to topic already. Every move makes the score smaller, so nothing is changed.' },
  ],
  hidden: [
    { name: 'Two topics, the wrong way round', in: { points: [5, -3] }, breaks: 'Being off by one place in moves to the right. The 5 passes a single topic, which gains 5 + 3 and no more.', catches: ['Is one place off in moves to the right'] },
    { name: 'Nothing to gain', in: { points: [-3, 2, 6] }, breaks: 'Moving a topic in any case. Here each move costs something, and it is allowed to change nothing.', catches: ['Has to move a topic'] },
    { name: 'All alike', in: { points: [4, 4, 4, 4, 4] }, breaks: 'Losing count with equal values. The sums lie on one straight line, and no move changes anything.', catches: ['Is one place off in moves to the right'] },
    { name: 'A small loss on the way', in: { points: [5, -6, 6, -4, -3] }, breaks: 'Stopping at the first loss. The 5 has to pass the 6, which costs 1, before it gains another 17 behind it.', catches: ['Stops at the first loss', 'Moves only the largest or the smallest'] },
    { name: 'From the end to the middle', in: { points: [-7, 5, 4, 6, -1] }, breaks: 'Trying moves to the right only. The −1 belongs behind the −7.', catches: ['Moves topics to the right only', 'Moves only the largest or the smallest'] },
    { name: 'From the front to the middle', in: { points: [1, -4, -3, -5, 6] }, breaks: 'Trying moves to the left only. The 1 belongs in front of the 6.', catches: ['Moves topics to the left only', 'Moves only the largest or the smallest'] },
    { name: 'The largest numbers', in: { points: [1000000, -1000000] }, breaks: 'Counting the moved topic once too often, here with a whole million. The score climbs from −1,000,000 to 1,000,000 and no further.', catches: ['Is one place off in moves to the right'] },
    { name: 'A move is no exchange', in: { points: [6, 1, 2, -5] }, breaks: 'Letting two topics change places. With the 6 at the end and the −5 in front the score would be 27, but one move only reaches 18.', catches: ['Exchanges two topics'] },
    { name: 'Largest size, 1,000,000 everywhere', size: 100000, make: (r, n) => ({ points: Array(n).fill(1000000) }), want: ({ points: { length: n } }) => 500000 * n * (n + 1), breaks: 'A score in 32 bits, and trying every move. No quiz brings more than this one.', catches: ['every-move', 'Adds up in 32 bits'] },
    { name: 'Largest size, -1,000,000 everywhere', size: 100000, make: (r, n) => ({ points: Array(n).fill(-1000000) }), want: ({ points: { length: n } }) => -500000 * n * (n + 1), breaks: 'A best score that starts at 0. Here every order has the same one, and it lies very far below 0.', catches: ['every-move', 'Adds up in 32 bits'] },
    { name: 'Largest size, rising', size: 100000, make: (r, n) => ({ points: range(0, n).map((i) => i * 2 - n) }), want: ({ points }) => scoreOf(points), breaks: 'Trying every move although none helps. Every sum is a corner of the curve here, so the list of corners is as long as it can be.', catches: ['every-move'] },
    { name: 'Largest size, a hurdle each time', size: 100000, make: (r, n) => ({ points: range(0, n).map((i) => (i % 2 ? -900000 : 500000 + i)) }), breaks: 'Stopping when the score falls for the first time. Each good topic has a slightly better one two places further.', catches: ['every-move', 'Stops at the first loss', 'Moves only the largest or the smallest', 'Adds up in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Every rule that picks the topic first and its place afterwards. Both have to be found together.', catches: ['every-move', 'Stops at the first loss', 'Moves only the largest or the smallest', 'Adds up in 32 bits'] },
    { name: 'Largest size, falling', size: 100000, make: (r, n) => ({ points: range(0, n).map((i) => n - i * 2) }), breaks: 'Pushing each topic along for as long as it pays. Here it pays all the way, for every one of them.', catches: ['every-move'] },
  ],
  random: (r, n = r.int(2, 8)) => ({ points: r.ints(n, n > 8 ? -1000000 : -9, n > 8 ? 1000000 : 9) }),
  worst: (n) => ({ points: range(0, n).map((i) => i - (n >> 1)) }),
  approaches: [{ code: { js: `
function bestQuizScore(points) {
  const n = points.length, sums = [0], corners = [];                //@ begin
  let score = 0, most = 0;                                          //@ begin
  for (let i = 0; i < n; i++) {                                     //@ begin
    sums.push(sums[i] + points[i]);                                 //@ begin
    score += (i + 1) * points[i];                                   //@ begin
  }
  for (let p = 0; p <= n; p++) {                                    //@ corner
    while (corners.length > 1 && above(corners.at(-2), corners.at(-1), p, sums)) {  //@ corner
      corners.pop();                                                //@ drop
    }
    corners.push(p);                                                //@ corner
  }
  for (let i = 0; i < n; i++) {
    const x = points[i];                                            //@ find
    let low = 0, high = corners.length - 1;                         //@ find
    while (low < high) {                                            //@ find
      const mid = (low + high) >> 1, a = corners[mid], b = corners[mid + 1];
      if (sums[b] - sums[a] < x * (b - a)) low = mid + 1;
      else high = mid;
    }
    const p = corners[low];                                         //@ find
    const gain = sums[i] + x * (p - i) - sums[p];                   //@ gain
    if (gain > most) most = gain;                                   //@ gain more
  }
  return score + most;                                              //@ end
}

function above(a, b, c, sums) {
  return (sums[b] - sums[a]) * (c - b) >= (sums[c] - sums[b]) * (b - a);
}
` } }],
}
