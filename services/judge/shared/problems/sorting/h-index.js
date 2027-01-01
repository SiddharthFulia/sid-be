// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'bandNumber',
    takes: { plays: { type: 'int[]', label: 'Plays per song', min: 0, max: 1000000, least: 0, upTo: 100000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { plays: [12, 3, 25, 4, 0, 5, 4] }, out: 4, why: 'Five songs were played at least 4 times, that is enough for 4. For 5, only 12, 25 and 5 are left, and three songs are too few.' },
    { in: { plays: [30, 11, 28] }, out: 3, why: 'All three were played at least 3 times. More than 3 is impossible with three songs, so the 28 and the 30 do not help.' },
    { in: { plays: [1, 1, 0, 1] }, out: 1, why: 'One song with at least one play is enough for 1. No song was played twice.' },
  ],
  cases: [
    { name: 'No songs', in: { plays: [] } },
    { name: 'Nobody listens', in: { plays: [0, 0, 0] } },
    { name: 'One hit', in: { plays: [900] } },
    { name: 'As many plays as songs', in: { plays: [5, 5, 5, 5, 5] } },
    { name: 'One play short for each song', in: { plays: [4, 4, 4, 4, 4] } },
    { name: 'Rising by one', in: { plays: [1, 2, 3, 4, 5, 6, 7] } },
    { name: 'Two hits and many small songs', in: { plays: [2, 1, 1, 50, 1, 2, 1, 60, 1] } },
    { name: 'Two digits among one digit', in: { plays: [10, 9, 8, 11, 7, 12, 6, 5] } },
    { name: 'The largest value', in: { plays: [1000000, 1000000, 0, 1] } },
  ],
  large: [1000, 100000],
  random(r, n) { return { plays: n === undefined ? r.ints(r.int(0, 9), 0, r.pick([3, 7, 12])) : r.ints(n, 0, Math.min(1000000, Math.round(n * 1.5))) } },
  worst: (n) => ({ plays: Array(n).fill(1000000) }),
  approaches: [{ code: { js: `
function bandNumber(plays) {
  const n = plays.length, counts = Array(n + 1).fill(0);   //@ begin
  for (const p of plays) {                       //@ count
    counts[Math.min(p, n)]++;                    //@ count
  }
  let h = n, total = counts[n];
  while (total < h) {                            //@ down
    h--;                                         //@ down
    total += counts[h];                          //@ down
  }
  return h;                                      //@ end
}
` } }],
}
