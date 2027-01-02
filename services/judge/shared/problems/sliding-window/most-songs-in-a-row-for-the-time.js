// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'mostSongs',
    takes: {
      songs: { type: 'int[]', label: 'Length of each song', min: 1, max: 10000, least: 1, upTo: 200000, most: 9 },
      time: { type: 'int', label: 'Seconds on the bus', min: 1, max: 2000000000, most: 100000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { songs: [90, 290, 110, 250, 60, 210, 100, 120], time: 730 }, out: 5, why: 'Begin with the third song: 110 + 250 + 60 + 210 + 100 = 730. The fifth one ends exactly when the ride does. No six songs in a row are that short.' },
    { in: { songs: [300, 240], time: 200 }, out: 0, why: 'Both songs are longer than the ride.' },
    { in: { songs: [150, 80, 200], time: 1000 }, out: 3, why: 'There is time for the whole list, and it ends before the ride does.' },
  ],
  hidden: [
    { name: 'One song, just in time', in: { songs: [180], time: 180 }, breaks: 'Asking for less than the time. A song that ends together with the ride was heard to the end.', catches: ['Wants time to be left over'] },
    { name: 'One song, one second short', in: { songs: [181], time: 180 }, breaks: 'Counting a song that has only begun. The last second is missing.', catches: ['Counts a song that is cut off'] },
    { name: 'The best ones come late', in: { songs: [200, 190, 50, 40, 60, 30], time: 210 }, breaks: 'Always beginning with the first song. It fills the ride alone, and the last four fit together.', catches: ['Begins with the first song'] },
    { name: 'A long one in the middle', in: { songs: [40, 50, 900, 30, 20, 60, 10], time: 120 }, breaks: 'Going on with a stretch that holds the 900. No ride with this song is short enough, so the stretch becomes empty.' },
    { name: 'Short ones far apart', in: { songs: [20, 300, 30, 300, 10, 300], time: 100 }, breaks: 'Sorting the songs and taking the shortest. 20, 30 and 10 do not follow each other.', catches: ['Takes the shortest songs'] },
    { name: 'Begin one song later', in: { songs: [80, 30, 40, 50, 20], time: 140 }, breaks: 'Starting empty with the next song after it got too long. Only the 80 has to go, 30 and 40 can stay.', catches: ['Drops everything when it is too long'] },
    { name: 'The start of the list', in: { songs: [10, 20, 30, 100, 90], time: 70 }, breaks: 'Keeping only the last stretch. The best one was the first, and it must not be forgotten.', catches: ['Returns the last stretch'] },
    { name: 'All songs alike', in: { songs: [60, 60, 60, 60, 60, 60], time: 200 }, breaks: 'Rounding up. Three songs take 180 seconds, and for the fourth one only 20 are left.', catches: ['Counts a song that is cut off'] },
    { name: 'A ride of one second', in: { songs: [1, 2, 1], time: 1 }, breaks: 'Beginning with a best value of 0 and a sum that already holds the first song. One song fits here, never two.' },
    { name: 'Largest size, half of them fit', size: 200000, make: 'worst', want: ({ songs }) => songs.length >> 1, breaks: 'Playing the list again from each song on. From the first 100,000 songs it runs for 100,000 songs each time.', catches: ['each-start-anew', 'Wants time to be left over'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Starting from nothing at each song, when tens of thousands fit into the ride.', catches: ['each-start-anew: python, js, cpp', 'Begins with the first song', 'Takes the shortest songs'], near: ['each-start-anew: java'] },
    { name: 'Largest size, the whole list', size: 200000, make: (r, n) => ({ songs: Array(n).fill(10000), time: 2000000000 }), want: ({ songs }) => songs.length, breaks: 'Starting again at each song although nothing ever gets too long. The sum reaches 2,000,000,000.', catches: ['each-start-anew'] },
    { name: 'Largest size, short rides', size: 200000, make: (r, n) => ({ songs: r.ints(n, 1, 10000), time: 10000 }), breaks: 'Small slips when the stretch becomes empty. Many songs fill nearly the whole ride alone.', catches: ['Drops everything when it is too long', 'Returns the last stretch'] },
  ],
  random: (r, n = r.int(1, 9)) => (n > 9 ? { songs: r.ints(n, 1, 10000), time: n * 2000 } : { songs: r.list(n, () => r.int(1, 30) * 10), time: r.int(1, 60) * 10 }),
  worst: (n) => ({ songs: Array(n).fill(10000), time: Math.max(1, n >> 1) * 10000 }),
  approaches: [{ code: { js: `
function mostSongs(songs, time) {
  let first = 0, total = 0, best = 0;                //@ begin
  for (let last = 0; last < songs.length; last++) {
    total += songs[last];                            //@ come
    while (total > time) {
      total -= songs[first];                         //@ go
      first++;                                       //@ go
    }
    best = Math.max(best, last - first + 1);         //@ best
  }
  return best;                                       //@ end
}
` } }],
}
