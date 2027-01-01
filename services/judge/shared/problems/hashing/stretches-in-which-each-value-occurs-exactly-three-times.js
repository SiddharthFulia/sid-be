// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['sliding-window', 'arrays'],
  call: {
    name: 'piecesInThrees',
    takes: { beads: { type: 'int[]', label: 'Colours', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 9 } },
    gives: 'long',
  },
  examples: [
    { in: { beads: [5, 5, 5, 2, 5, 2, 2] }, out: 2, why: 'The first three beads are three times 5. The last six beads are three 5 and three 2. The whole string has four times 5, so it does not count.' },
    { in: { beads: [4, 4, 4, 4, 4, 4] }, out: 4, why: 'Any three neighbours fit. All six together do not: 4 is there six times.' },
    { in: { beads: [8, 1, 8, 1, 8] }, out: 0, why: 'There are three 8, but a piece that holds them all also holds 1 twice.' },
  ],
  hidden: [
    { name: 'One bead', in: { beads: [6] }, breaks: 'Counting the empty piece. One bead has no piece in threes, so the answer is 0.' },
    { name: 'Nine of one colour', in: { beads: [3, 3, 3, 3, 3, 3, 3, 3, 3] }, breaks: 'Asking only whether the count can be divided by three. Pieces of six and nine beads do not count, which leaves 7.', catches: ['Counts six and nine times as well', 'Begins anew at the fourth bead'] },
    { name: 'Good from the first bead on', in: { beads: [1, 2, 2, 1, 1, 2] }, breaks: 'A map without an entry for the beginning. The only good piece starts with the first bead.', catches: ['Forgets the pieces from the first bead on'] },
    { name: 'The right number of beads', in: { beads: [1, 1, 2, 2, 2, 2] }, breaks: 'Comparing the length with three times the number of colours. Six beads in two colours can also be two and four.', catches: ['Asks only for three beads per colour on average'] },
    { name: 'Colours that add up', in: { beads: [3, 1, 2, 3, 3, 3] }, breaks: 'Taking the colours themselves in place of random numbers. 1 and 2 add up to 3, and a piece with 1, 2, 3 and 3 looks good.', catches: ['Adds the colours themselves'] },
    { name: 'A fourth bead in between', in: { beads: [7, 7, 9, 7, 7, 9, 9, 7] }, breaks: 'Throwing everything away when a colour comes the fourth time. The piece from the second bead to the seventh begins before that one.', catches: ['Begins anew at the fourth bead'] },
    { name: 'The largest colours', in: { beads: [1000000000, 999999999, 1000000000, 999999999, 999999999, 1000000000, 1] }, breaks: 'Keeping the counts in an array with a cell for each colour up to the largest one. That is more memory than there is.', catches: ['Forgets the pieces from the first bead on'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking on from each start until a colour comes the fourth time. With tens of thousands of colours that takes thousands of steps.', catches: ['every-start'] },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ beads: Array(n).fill(1000000000) }), want: ({ beads }) => Math.max(0, beads.length - 2), breaks: 'A window that never closes. All pieces of 3, 6, 9 … beads would count, more than 6 billion.', catches: ['Counts six and nine times as well'] },
    { name: 'Largest size, three colours in turns', size: 200000, make: (r, n) => ({ beads: range(0, n).map((i) => 1 + (i % 3)) }), want: ({ beads }) => Math.max(0, beads.length - 8), breaks: 'Keeping beginnings in the map after they have left the window. The same remainders come back every nine beads.', catches: ['Counts six and nine times as well'] },
    { name: 'Largest size, threes side by side', size: 200000, make: (r, n) => { const colours = r.shuffle(range(1, Math.ceil(n / 3) + 1)); return { beads: range(0, n).map((i) => colours[Math.floor(i / 3)]) } }, want: ({ beads }) => { const k = Math.floor(beads.length / 3); return (k * (k + 1)) / 2 }, breaks: 'Counting in 32 bits. There are 2,222,211,111 good pieces. And from each start the walk goes on to the end.', catches: ['every-start', 'Counts in 32 bits'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 9), beads = []
    // Groups of a few colours, each three times and mixed, so that there is something to find
    while (beads.length < size) { const few = r.ints(r.int(1, n ? 5 : 2), 1, n ? Math.ceil(n / 4) : 3); beads.push(...r.shuffle([...few, ...few, ...few])) }
    beads.length = size
    if (!n && r.chance(0.5)) beads[r.int(0, size - 1)] = r.int(1, 3)
    return { beads }
  },
  worst: (n) => ({ beads: range(0, n).map((i) => Math.floor(i / 3) + 1) }),
  approaches: [{ code: { js: `
const LIMIT = 2 ** 52;

function piecesInThrees(beads) {
  const number = new Map(), places = new Map();    //@ begin
  const marks = [0], many = new Map([[0, 1]]);     //@ begin
  let left = 0, mark = 0, pieces = 0;              //@ begin
  for (let r = 0; r < beads.length; r++) {
    const colour = beads[r];
    if (!number.has(colour)) {
      number.set(colour, Math.floor(Math.random() * LIMIT));       //@ roll
      places.set(colour, []);                      //@ roll
    }
    const seen = places.get(colour);
    seen.push(r);                                  //@ turn
    const change = seen.length % 3 ? number.get(colour) : -2 * number.get(colour);     //@ turn
    mark = ((mark + change) % LIMIT + LIMIT) % LIMIT;      //@ turn
    const first = seen.length > 3 ? seen[seen.length - 4] + 1 : 0;
    while (left < first) {
      many.set(marks[left], many.get(marks[left]) - 1);    //@ drop
      left++;                                      //@ drop
    }
    pieces += many.get(mark) ?? 0;                 //@ count
    marks.push(mark);                              //@ keep
    many.set(mark, (many.get(mark) ?? 0) + 1);     //@ keep
  }
  return pieces;                                   //@ end
}
` } }],
}
