// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const TOP = 1000000000
export default {
  level: 'hard',
  sections: ['heaps'],
  call: {
    name: 'takenDownBy',
    takes: { points: { type: 'int[]', label: 'Points of each game', min: 0, max: TOP, least: 1, upTo: 200000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { points: [6, 2, 4, 3, 5, 8] }, out: [-1, 3, 8, 8, -1, -1], why: 'The 2 is beaten by the 4 and then by the 3. The 4 and the 3 are both beaten by the 5 and then by the 8. The 6 is beaten only once, by the 8.' },
    { in: { points: [1, 2, 3, 4] }, out: [3, 4, -1, -1], why: 'The points only rise, so each card falls two games later. The last two cards are left.' },
    { in: { points: [5, 5, 7, 5, 7] }, out: [7, 7, -1, -1, -1], why: 'Another 5 does not beat a 5. The first two cards fall at the second 7. The 5 in between has been beaten only once.' },
  ],
  hidden: [
    { name: 'A single game', in: { points: [5] }, breaks: 'Code that always looks at the next game. There is none, so the card stays.' },
    { name: 'Beaten only once', in: { points: [3, 8] }, breaks: 'Letting one game count twice. The 8 beats the 3, but for the second time nobody comes.', catches: ['Lets one game count twice'] },
    { name: 'The same points again and again', in: { points: [4, 4, 4, 4] }, breaks: 'Taking the same number for more. Nobody is beaten here, and all four cards stay.', catches: ['Counts the same points as more'] },
    { name: 'Equal first, then better', in: { points: [4, 4, 5] }, breaks: 'Moving a card on when the same number comes. Then the 5 looks like the second larger one, but it is the first.', catches: ['Counts the same points as more'] },
    { name: 'The best one comes first', in: { points: [1, 9, 5, 3] }, breaks: 'Looking from the 9 for the next larger number. The second one for the 1 is the 5, although it is lower than the 9.', catches: ['Takes the next larger one of the next larger one'] },
    { name: 'Two cards beaten together', in: { points: [4, 3, 5, 4] }, breaks: 'Turning the order round when both move on. Then the 4 lies above the 3, and the last game no longer sees that it beats the 3.', catches: ['Turns the order round when cards move on', 'Counts the same points as more'] },
    { name: 'Four cards fall at once', in: { points: [5, 4, 3, 2, 6, 7] }, breaks: 'Taking down only one card for each game. The 7 is the second larger one for four cards.', catches: ['Takes down only one card for each game'] },
    { name: 'A tall card waits below', in: { points: [7, 2, 8, 3, 4, 9] }, breaks: 'Mixing up the two places. The 8 moves the 7 and the 2 on together, and the 2 falls at the next game. The 7 stays, the 3 joins it, and both wait for the 9.', catches: ['Turns the order round when cards move on', 'Takes the next larger one of the next larger one'] },
    { name: 'No points and a billion', in: { points: [0, TOP, 0, TOP, 1] }, breaks: 'Using 0 as a sign for “nothing found”. It is a real number of points, and both cards with a 0 have different fates.', catches: ['Lets one game count twice'] },
    { name: 'Two games without a point', in: { points: [4, 0, 6, 0, 5, 3] }, breaks: 'Taking a 0 for an empty place. Both cards with a 0 fall, the first one at the 5 and the second one at the 3.' },
    { name: 'Largest size, falling, then two records', size: 200000, make: 'worst', want: ({ points }) => points.map((_, i) => (i < points.length - 2 ? 900000000 : -1)), breaks: 'Looking along the row for each card. All but two find their second larger number only at the very end.', catches: ['walk-to-the-right', 'Takes down only one card for each game'] },
    { name: 'Largest size, rising all the way', size: 200000, make: (r, n) => ({ points: range(0, n).map((i) => 5000 * i) }), want: ({ points }) => points.map((_, i) => points[i + 2] ?? -1), breaks: 'Every mistake with the order of the two steps. Here one card falls and one moves on in each game.', catches: ['Lets one game count twice'] },
    { name: 'Largest size, many falling pieces', size: 200000, make: (r, n) => { const step = 100; return { points: range(0, n).map((i) => (i % step) * -2000 + 900000000 - (Math.floor(i / step) % 2) * 99000 + r.int(0, 1999)) } }, breaks: 'Turning the order round when a whole piece of up to a hundred cards moves on. The next piece then finds the wrong card on top.', catches: ['Turns the order round when cards move on', 'Takes the next larger one of the next larger one'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Anything that holds only for neat rows. Most cards fall soon, and a few hang there for thousands of games.', catches: ['Takes the next larger one of the next larger one', 'Turns the order round when cards move on', 'Takes down only one card for each game'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ points: r.ints(n, 0, n > 8 ? TOP : r.pick([3, 9, 20])) }),
  worst: (n) => ({ points: range(0, n).map((i) => (i < n - 2 ? 3 * (n - i) : 900000000)) }),
  approaches: [{ code: { js: `
function takenDownBy(points) {
  const answer = new Array(points.length).fill(-1);  //@ begin
  const fresh = [], once = [];                       //@ begin
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    while (once.length && points[once.at(-1)] < p) { //@ down
      answer[once.pop()] = p;                        //@ down
    }
    let k = fresh.length;
    while (k > 0 && points[fresh[k - 1]] < p) k--;   //@ cut
    for (let j = k; j < fresh.length; j++) once.push(fresh[j]);   //@ move
    fresh.length = k;                                //@ move
    fresh.push(i);                                   //@ join
  }
  return answer;                                     //@ end
}
` } }],
}
