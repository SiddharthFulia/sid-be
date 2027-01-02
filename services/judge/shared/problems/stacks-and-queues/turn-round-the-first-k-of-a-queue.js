// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const SIZE = 200000
const MILLION = 1000000
const songs = (r, n) => r.ints(n, 1, MILLION)
export default {
  level: 'easy',
  call: {
    name: 'turnFirst',
    takes: {
      songs: { type: 'int[]', label: 'Songs, the next one first', min: 1, max: MILLION, least: 1, upTo: SIZE, most: 7 },
      k: { type: 'int', label: 'Songs to turn round', min: 0, max: SIZE, most: 7 },
    },
    gives: 'int[]',
    valid: ({ songs: list, k }) => (k > list.length ? `There ${list.length === 1 ? 'is only 1 song' : `are only ${list.length} songs`} in the list, so k can't be ${k}.` : undefined),
  },
  examples: [
    { in: { songs: [14, 3, 27, 8, 5, 19], k: 4 }, out: [8, 27, 3, 14, 5, 19], why: 'The first four, 14, 3, 27 and 8, come in the opposite order. 5 and 19 stay behind them.' },
    { in: { songs: [6, 2, 9], k: 3 }, out: [9, 2, 6], why: 'All songs are turned round, and there are no others.' },
    { in: { songs: [4, 7, 7, 1, 30], k: 2 }, out: [7, 4, 7, 1, 30], why: 'Only 4 and the first 7 change places. The second 7 is a song like all others and stays where it is.' },
    { in: { songs: [11, 5], k: 0 }, out: [11, 5], why: 'No song is to be turned round.' },
  ],
  hidden: [
    { name: 'One song, turned round', in: { songs: [42], k: 1 }, breaks: 'Code that wants something to be left over. One song turned round is the same song.' },
    { name: 'Only the first one', in: { songs: [8, 3, 5], k: 1 }, breaks: 'Forgetting to send the others round. Turning one song changes nothing, so the list must come out as it was.', catches: ['Leaves the others in front', 'Turns the whole list', 'Sends k songs round'] },
    { name: 'Everything', in: { songs: [12, 7, 31, 2], k: 4 }, breaks: 'Treating the full length as a special case and doing nothing. Here all four have to be turned.', catches: ['Does nothing when all are to be turned'] },
    { name: 'All but one', in: { songs: [9, 4, 16, 1, 25], k: 4 }, breaks: 'Sending round as many songs as were turned. Only one other song is there, so only one has to go to the end.', catches: ['Sends k songs round'] },
    { name: 'Two of seven', in: { songs: [3, 18, 6, 6, 40, 2, 11], k: 2 }, breaks: 'Turning the wrong end, or turning all of them. Five songs must keep their order.', catches: ['Turns the last k', 'Turns the whole list', 'Sends k songs round'] },
    { name: 'Smallest and largest number', in: { songs: [MILLION, 1, MILLION, 1, 1], k: 2 }, breaks: 'Recognising songs by their numbers. The same number stands in the part that is turned and in the other one.', catches: ['Piles the songs on a second queue'] },
    { name: 'Largest size, by chance', size: SIZE, make: 'random', breaks: 'Going round the whole list for every single song, and each of the small slips.', catches: ['only-the-queue', 'Turns the last k', 'Leaves the others in front', 'Piles the songs on a second queue'] },
    { name: 'Largest size, nothing to turn', size: SIZE, make: (r, n) => ({ songs: songs(r, n), k: 0 }), breaks: 'Taking one song too many. With k = 0 none of the 200,000 songs may change its place.', catches: ['Turns the whole list'] },
    { name: 'Largest size, all of them', size: SIZE, make: 'worst', breaks: 'Bringing the songs out one by one from the back. For each of them nearly the whole list has to go round.', catches: ['only-the-queue', 'Does nothing when all are to be turned', 'Piles the songs on a second queue'] },
  ],
  random: (r, n = r.int(1, 7)) => (n > 7 ? { songs: songs(r, n), k: n - (n >> 2) } : { songs: r.ints(n, 1, r.pick([4, 30])), k: r.int(0, n) }),
  worst: (n) => ({ songs: range(1, n + 1), k: n }),
  approaches: [{ code: { js: `
function turnFirst(songs, k) {
  const queue = [...songs], pile = [];                 //@ begin
  let front = 0;                                       //@ begin
  for (let i = 0; i < k; i++) {                        //@ pile
    pile.push(queue[front++]);                         //@ pile
  }
  while (pile.length) {                                //@ back
    queue.push(pile.pop());                            //@ back
  }
  for (let i = k; i < songs.length; i++) {             //@ others
    queue.push(queue[front++]);                        //@ others
  }
  return queue.slice(front);                           //@ end
}
` } }],
}
