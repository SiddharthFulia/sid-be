// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'arrays'],
  call: {
    name: 'takenSeats',
    takes: { people: { type: 'int[]', label: 'Seat of each person', min: -1000000, max: 1000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { people: [5, 7, 6, 6, 7] }, out: [4, 5, 6, 7, 9], why: 'Six times two people slide apart. In the end five seats are taken, and 8 stays free between them.' },
    { in: { people: [-1, 2, -1, 2, 2] }, out: [-2, 0, 1, 2, 3], why: 'Two people on -1 end up on -2 and 0. Three people on 2 end up on 1, 2 and 3.' },
    { in: { people: [30, -8, 11] }, out: [-8, 11, 30], why: 'Nobody shares a seat, so nobody moves.' },
  ],
  hidden: [
    { name: 'One person', in: { people: [-4] }, breaks: 'Reading the bench only from seat 0 on. The only person sits to the left of it.', catches: ['Reads the bench only from seat 0 on'] },
    { name: 'Somebody joins the end of a row', in: { people: [1, 2, 3, 3] }, breaks: 'Leaving the gap where the last one sat down. Seat 1 gets free, at the other end of the row.', catches: ['Leaves the gap where the last one sat down'] },
    { name: 'Two rows that meet', in: { people: [0, 0, 3, 3, 2] }, breaks: 'Keeping two rows apart that touch. 1 and 2 belong together when the last one sits down on 2.', catches: ['Leaves rows apart that touch'] },
    { name: 'Six on one seat', in: { people: [5, 5, 5, 5, 5, 5] }, breaks: 'Clearing each seat once. The neighbours get crowded, and then the middle does again.', catches: ['Clears every seat only once'] },
    { name: 'Three on one seat', in: { people: [8, 8, 8] }, breaks: 'Filling both free seats without freeing one. Then more seats are taken than there are people.', catches: ['Fills both free seats and frees none'] },
    { name: 'A free seat farther away', in: { people: [2, 3, 4, 5, 3] }, breaks: 'Sending the last one to the nearest free seat. Everybody in the row moves, and the row gets longer on both sides.', catches: ['Takes the nearest free seat'] },
    { name: 'All alone already, backwards', in: { people: [9, 7, 2, -1, -5] }, breaks: 'Giving the seats back in the order of the people. They are asked for from left to right.' },
    { name: 'A crowd just below seat 0', in: { people: [-1, -1, -1, -1, 0] }, breaks: 'Believing that the bench begins at 0. Three of the five end up on seats below it.', catches: ['Reads the bench only from seat 0 on'] },
    { name: 'The same row three times', in: { people: [1, 2, 3, 1, 2, 3, 1, 2, 3] }, breaks: 'Any rule for the gap that is right once only. Here it changes its place five times, and the last person fills it.', catches: ['Leaves the gap where the last one sat down', 'Leaves rows apart that touch'] },
    { name: 'Largest size, all on the last seat', size: 200000, make: (r, n) => ({ people: Array(n).fill(1000000) }), want: ({ people }) => range(1000000 - people.length / 2, 1000001 + people.length / 2).filter((seat) => seat !== 1000000), breaks: 'Playing the moves, 333 trillion of them, or walking to the ends of the row for every person.', catches: ['play-every-move', 'walk-to-both-edges'] },
    { name: 'Largest size, a crowd at each end', size: 200000, make: (r, n) => ({ people: range(0, n).map((i) => (i % 2 ? 1000000 : -1000000)) }), want: ({ people }) => [-1000000, 1000000].flatMap((seat) => range(seat - people.length / 4, seat + people.length / 4 + 1).filter((s) => s !== seat)), breaks: 'A list with room for the seats from -1,000,000 to 1,000,000 and no more. Both crowds reach 50,000 seats beyond.', catches: ['play-every-move', 'walk-to-both-edges'] },
    { name: 'Largest size, three crowds that meet', size: 200000, make: (r, n) => ({ people: range(0, n).map((i) => (i % 3) * (n >> 2) - 7) }), breaks: 'Walking through a row that is longer than any single crowd, because the three grow into each other.', catches: ['play-every-move', 'walk-to-both-edges'] },
    { name: 'Largest size, a row and a crowd', size: 200000, make: (r, n) => ({ people: [...r.shuffle(range(0, n >> 1)), ...Array(n - (n >> 1)).fill(3)] }), breaks: 'Looking for the nearest free seat step by step. 100,000 people fall into a row of 100,000 and more.', catches: ['play-every-move', 'walk-to-both-edges'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Any search from the first row on: there are more than 150,000 short rows here.' },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 20) return { people: r.ints(n, -1000000, 1000000) }
    const wide = r.pick([1, 3, 3, 6]), left = r.int(-9, 9)
    return { people: r.list(n, () => left + r.int(0, wide) + (r.chance(0.06) ? 20 : 0)) }
  },
  worst: (n) => ({ people: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function takenSeats(people) {
  const rows = [];                                      //@ sort

  function add(first, last) {
    const before = rows[rows.length - 1];
    if (before && before[1] + 1 === first) before[1] = last;   //@ join
    else rows.push([first, last]);                      //@ new
  }

  for (const seat of [...people].sort((a, b) => a - b)) {   //@ sort
    let after = null;
    if (rows.length && rows[rows.length - 1][0] > seat) after = rows.pop();   //@ aside
    if (rows.length && rows[rows.length - 1][1] >= seat) {
      const [first, last] = rows.pop();                 //@ gap
      const gap = first + last - seat;                  //@ gap
      add(first - 1, gap - 1);                          //@ split
      add(gap + 1, last + 1);                           //@ split
    } else {
      add(seat, seat);                                  //@ free
    }
    if (after) add(after[0], after[1]);                 //@ back
  }
  const taken = [];                                     //@ done
  for (const [a, b] of rows) for (let s = a; s <= b; s++) taken.push(s);   //@ done
  return taken;                                         //@ done
}
` } }],
}
