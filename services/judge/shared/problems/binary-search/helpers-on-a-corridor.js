// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const places = (r, n, top) => { const seen = new Set(); while (seen.size < Math.min(n, top + 1)) seen.add(r.int(0, top)); return [...seen].sort((a, b) => a - b) }
const rising = (list) => [...list].sort((a, b) => a - b)
export default {
  level: 'hard',
  sections: ['greedy', 'two-pointers'],
  call: {
    name: 'allVisited',
    takes: {
      helpers: { type: 'int[]', label: 'Places of the helpers', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 4 },
      rooms: { type: 'int[]', label: 'Places of the rooms', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'int',
    valid({ helpers, rooms }) {
      if (helpers.some((x, i) => i && x < helpers[i - 1])) return 'The helpers have to be in rising order.'
      if (rooms.some((x, i) => i && x <= rooms[i - 1])) return 'The rooms have to be in rising order, and no place may come twice.'
    },
  },
  examples: [
    { in: { helpers: [7, 19], rooms: [0, 1, 7, 13, 21, 22] }, out: 12, why: 'The helper at 7 walks left to 0 and needs 7 seconds. The one at 19 first goes right to 22 and then back to 13. That is 3 + 9 = 12 seconds.' },
    { in: { helpers: [1, 14], rooms: [0, 5, 6, 11, 13] }, out: 7, why: 'The helper at 1 takes one step to 0 and then six to the right. The other one only needs 3 seconds for 13 and 11.' },
    { in: { helpers: [10], rooms: [5, 6, 12] }, out: 9, why: 'He goes to 12 first and then to 5: 2 + 7 = 9 seconds. The other way round it would be 5 + 7 = 12.' },
  ],
  hidden: [
    { name: 'A room right where he stands', in: { helpers: [5], rooms: [5] }, breaks: 'Beginning the search at one second. Nobody has to move, so the answer is 0.' },
    { name: 'One helper in the middle', in: { helpers: [50], rooms: [10, 90] }, breaks: 'Thinking that the length of the corridor is always enough. He walks 40 places twice and 40 once, 120 in all.', catches: ['Ends the search at the length of the corridor', 'Forgets the way back'] },
    { name: 'One step to the left, then far right', in: { helpers: [3], rooms: [1, 3, 11] }, breaks: 'Always going to the right first. Two steps left and ten right make 12, the other way round it is 18.', catches: ['Always goes right first'] },
    { name: 'One step to the right, then far left', in: { helpers: [10], rooms: [0, 1, 11] }, breaks: 'Always going to the left first. One step right and eleven left make 12, the other way round it is 21.', catches: ['Always goes left first'] },
    { name: 'The nearest helper is busy', in: { helpers: [4, 11], rooms: [0, 7, 12] }, breaks: 'Giving each room to the helper who stands nearest. Room 7 is nearer to 4, but that helper has to go to 0.', catches: ['Gives each room to the nearest helper'] },
    { name: 'Half a second too few', in: { helpers: [7], rooms: [3, 4, 9] }, breaks: 'Rounding half a step up. In 7 seconds he could go 1.5 places to the right before he has to turn, and that does not reach 9.', catches: ['Rounds half a step up'] },
    { name: 'Three at the same place', in: { helpers: [5, 5, 5], rooms: [0, 5, 9] }, breaks: 'Sending all three the same way. One goes left and one goes right, and nobody has to turn.', catches: ['Gives each room to the nearest helper'] },
    { name: 'More helpers than rooms', in: { helpers: [1, 2, 3, 40], rooms: [39] }, breaks: 'Going on after all rooms are done, past the end of the list. It may also be that the last helper is the one who is needed.' },
    { name: 'One helper for everything', size: 100000, make: (r, n) => { const rooms = places(r, n, 1000000000); rooms[0] = 0; rooms[rooms.length - 1] = 1000000000; return { helpers: [499999999], rooms } }, want: () => 1499999999, breaks: 'A top end that is too low, or a sum of two times that no longer fits into 32 bits.', catches: ['table', 'Ends the search at the length of the corridor'] },
    { name: 'Everybody at the left end', size: 100000, make: (r, n) => { const rooms = places(r, n, 1000000000); rooms[rooms.length - 1] = 1000000000; return { helpers: Array(n).fill(0), rooms } }, want: () => 1000000000, breaks: 'Trying one second after the other, a billion times.', catches: ['table'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Trying every way to share out the rooms.', catches: ['table', 'Gives each room to the nearest helper'] },
    { name: 'Largest size, two crowds', size: 100000, make: (r, n) => ({ helpers: rising([...range(0, n >> 1).map(() => r.int(0, 300000000)), ...range((n >> 1) + 1, n).map(() => r.int(700000000, 1000000000)), 1000000000]), rooms: places(r, n, 1000000000) }), breaks: 'Believing that helpers and rooms are spread alike. Most rooms in the middle fall to two helpers.', catches: ['table'] },
  ],
  random(r, n) {
    if (n > 8) return { helpers: rising(r.ints(Math.max(1, n), 0, 1000000000)), rooms: places(r, n, 1000000000) }
    const top = r.pick([12, 30])
    return { helpers: rising(r.ints(n ?? r.int(1, 4), 0, top)), rooms: places(r, n ?? r.int(1, 7), top) }
  },
  approaches: [{ code: { js: `
function allVisited(helpers, rooms) {
  const start = Math.min(helpers[0], rooms[0]);
  const end = Math.max(helpers[helpers.length - 1], rooms[rooms.length - 1]);
  let lo = 0, hi = 2 * (end - start);                //@ begin
  while (lo < hi) {
    const guess = Math.floor((lo + hi) / 2);         //@ guess
    if (enough(helpers, rooms, guess)) hi = guess;   //@ down
    else lo = guess + 1;                             //@ up
  }
  return lo;                                         //@ done
}

function enough(helpers, rooms, time) {
  let r = 0;
  for (const h of helpers) {
    const gap = h - rooms[r];                        //@ gap
    if (gap > time) return false;                    //@ stuck
    let reach = h + time;                            //@ free
    if (gap > 0) {
      reach = h + Math.max(time - 2 * gap, Math.floor((time - gap) / 2));   //@ turn
    }
    while (rooms[r] <= reach) {                      //@ visit
      if (++r === rooms.length) return true;
    }
  }
  return false;
}
` } }],
}
