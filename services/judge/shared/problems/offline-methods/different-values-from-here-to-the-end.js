// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'artistsHeard',
    takes: {
      songs: { type: 'int[]', label: 'Artist of each song', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      arrivals: { type: 'int[]', label: 'First song of each guest', min: 0, max: 99999, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ songs, arrivals }) {
      const late = arrivals.find((a) => a >= songs.length)
      if (late !== undefined) return `First song of each guest: there is no song ${late}. The last one is ${songs.length - 1}.`
    },
  },
  examples: [
    { in: { songs: [4, 2, 4, 7, 2, 2], arrivals: [0, 3, 5, 2] }, out: [3, 2, 1, 3], why: 'The first guest hears all songs, by the artists 4, 2 and 7. The second one comes for song 3 and hears 7, 2, 2, so two artists. The third one hears only the last song.' },
    { in: { songs: [6, 6, 1, 6], arrivals: [1, 2, 1] }, out: [2, 2, 2], why: 'From song 1 on it is 6, 1, 6, from song 2 on it is 1, 6. Both times two artists. Several guests can come at the same song.' },
  ],
  cases: [
    { name: 'One song, one guest', in: { songs: [12], arrivals: [0] } },
    { name: 'One artist all evening', in: { songs: [3, 3, 3, 3], arrivals: [3, 0, 2] } },
    { name: 'Nobody is played twice', in: { songs: [8, 5, 1, 9, 2], arrivals: [0, 1, 2, 3, 4] } },
    { name: 'Two artists in turn', in: { songs: [1, 2, 1, 2, 1, 2], arrivals: [4, 5, 0, 1] } },
    { name: 'All guests come for the last song', in: { songs: [4, 9, 4], arrivals: [2, 2, 2] } },
    { name: 'The first artist closes the evening', in: { songs: [5, 1, 2, 3, 5], arrivals: [1, 0, 4] } },
    { name: 'Guests in mixed order', in: { songs: [1, 1, 2, 2, 3, 3], arrivals: [3, 0, 5, 1, 4, 2] } },
    { name: 'Largest artist number', in: { songs: [1000000000, 999999999, 1000000000, 1], arrivals: [3, 1, 0] } },
  ],
  large: [1000, 100000],
  random(r, size) {
    const n = size ?? r.int(1, 8), top = size === undefined ? r.pick([2, 4, 9]) : r.pick([Math.max(3, size >> 5), 1000000000])
    return { songs: r.ints(n, 1, top), arrivals: r.ints(size ?? r.int(1, 6), 0, n - 1) }
  },
  worst: (n) => ({ songs: range(0, n).map((i) => 1 + ((i * 7919) % 1000003) * 900), arrivals: range(0, n).map((i) => i % 3) }),
  approaches: [{ code: { js: `
function artistsHeard(songs, arrivals) {
  const note = Array(songs.length).fill(0);      //@ begin
  const heard = new Set();
  for (let i = songs.length - 1; i >= 0; i--) {
    heard.add(songs[i]);                         //@ add
    note[i] = heard.size;                        //@ note
  }
  return arrivals.map((a) => note[a]);           //@ read
}
` } }],
}
