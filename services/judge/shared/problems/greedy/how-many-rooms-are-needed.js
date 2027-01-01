// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['heaps'],
  call: {
    name: 'roomsNeeded',
    takes: { meetings: { type: 'int[][]', label: 'Meetings', min: 0, max: 1000000, least: 0, upTo: 100000, most: 8 } },
    gives: 'int',
    valid({ meetings }) {
      const odd = meetings.find((x) => x.length !== 2 || x[0] >= x[1])
      if (odd) return `[${odd.join(', ')}] is no meeting. Write two numbers, the beginning before the end.`
    },
  },
  examples: [
    { in: { meetings: [[13, 15], [8, 16], [9, 11], [11, 13], [10, 12], [14, 17]] }, out: 3, why: 'Between 10 and 11 three meetings run at once: 8 to 16, 9 to 11 and 10 to 12. Never are there four at the same time.' },
    { in: { meetings: [[3, 5], [5, 8], [1, 3]] }, out: 1, why: 'Each one begins when another ends. One room is enough for all.' },
    { in: { meetings: [[0, 9], [1, 2], [4, 5], [7, 8]] }, out: 2, why: 'The long one overlaps all three short ones, but those can share the second room.' },
  ],
  cases: [
    { name: 'No meeting', in: { meetings: [] } },
    { name: 'One meeting', in: { meetings: [[4, 9]] } },
    { name: 'All at the same time', in: { meetings: [[2, 6], [2, 6], [2, 6], [2, 6]] } },
    { name: 'One after another', in: { meetings: [[0, 2], [2, 4], [4, 6], [6, 8]] } },
    { name: 'Inside each other', in: { meetings: [[0, 10], [1, 9], [2, 8], [3, 7]] } },
    { name: 'Many end when one begins', in: { meetings: [[0, 5], [1, 5], [2, 5], [5, 7], [5, 6]] } },
    { name: 'Two rooms are free before the next one', in: { meetings: [[0, 3], [1, 4], [5, 9], [6, 8], [7, 10]] } },
    { name: 'The latest meeting is named first', in: { meetings: [[20, 30], [10, 20], [0, 10]] } },
    { name: 'First and last possible time', in: { meetings: [[0, 1000000], [999999, 1000000], [0, 1]] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 8)) => ({ meetings: r.list(n, () => { const a = r.int(0, n > 8 ? 900000 : 20); return [a, a + r.int(1, n > 8 ? 5000 : 7)] }) }),
  worst: (n) => ({ meetings: range(0, n).map((i) => (i * 7919) % n).map((k) => [k, k + Math.ceil(n / 3)]) }),
  approaches: [{ code: { js: `
function roomsNeeded(meetings) {
  const begins = meetings.map((m) => m[0]).sort((a, b) => a - b);   //@ sort
  const ends = meetings.map((m) => m[1]).sort((a, b) => a - b);     //@ sort
  let rooms = 0, e = 0;
  for (const from of begins) {
    if (ends[e] <= from) {                        //@ again
      e++;                                        //@ again
    } else {                                      //@ open
      rooms++;                                    //@ open
    }
  }
  return rooms;                                   //@ end
}
` } }],
}
