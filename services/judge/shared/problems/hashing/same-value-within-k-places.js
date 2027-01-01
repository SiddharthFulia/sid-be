// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['sliding-window'],
  call: {
    name: 'backTooSoon',
    takes: {
      songs: { type: 'int[]', label: 'Songs', min: 0, max: 1000000, least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Distance k', min: 0, max: 100000 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { songs: [4, 8, 1, 6, 4, 9, 6], k: 3 }, out: true, why: 'Song 6 is at place 3 and again at place 6. That is 3 apart, and 3 is still too soon. The two 4s are 4 apart, that would be fine.' },
    { in: { songs: [2, 7, 5, 2, 7, 5], k: 2 }, out: false, why: 'Every song comes twice, but always 3 places later.' },
    { in: { songs: [5, 1, 8, 5, 3, 5], k: 2 }, out: true, why: 'From the first 5 to the second it is 3 places. But the second and the third are only 2 apart.' },
    { in: { songs: [9, 9], k: 0 }, out: false, why: 'Two different places are at least 1 apart, so nothing can be within 0.' },
  ],
  cases: [
    { name: 'One song', in: { songs: [3], k: 5 } },
    { name: 'Side by side', in: { songs: [1, 2, 2, 3], k: 1 } },
    { name: 'Closer than k', in: { songs: [8, 5, 6, 5, 7, 9], k: 4 } },
    { name: 'One place too far', in: { songs: [6, 1, 2, 3, 4, 6], k: 4 } },
    { name: 'k larger than the list', in: { songs: [1, 7, 4, 1], k: 100 } },
    { name: 'All different, large k', in: { songs: [5, 3, 8, 1], k: 9 } },
    { name: 'Song number 0', in: { songs: [0, 4, 0], k: 2 } },
    { name: 'Far from the first, near to the second', in: { songs: [3, 8, 1, 3, 3], k: 1 } },
    { name: 'Four copies, only the last are close', in: { songs: [6, 2, 4, 6, 5, 9, 6, 1, 6], k: 2 } },
    { name: 'Largest number', in: { songs: [1000000, 0, 999999, 1000000], k: 3 } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 10)) {
    if (n <= 10) return { songs: r.ints(n, 1, 7), k: r.int(0, 4) }
    // All different but for one pair near the end
    const songs = r.shuffle(range(0, n)).map((x) => x * 7), k = Math.min(20000, n >> 1), at = n - r.int(1, 9)
    songs[at] = songs[at - k]
    return { songs, k }
  },
  worst: (n) => ({ songs: range(0, n), k: n }),
  approaches: [{ code: { js: `
function backTooSoon(songs, k) {
  const recent = new Set();                          //@ begin
  for (let i = 0; i < songs.length; i++) {
    if (recent.has(songs[i])) return true;           //@ look yes
    recent.add(songs[i]);                            //@ add
    if (recent.size > k) {
      recent.delete(songs[i - k]);                   //@ drop
    }
  }
  return false;                                      //@ no
}
` } }],
}
