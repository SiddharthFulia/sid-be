// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const from = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'loopLength',
    takes: { head: { type: 'ring', label: 'Track', min: 0, max: 999, least: 0, upTo: 50000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { head: { cells: [4, 7, 1, 8, 3, 6, 2], back: 4 } }, out: 3, why: 'From the 2 the train comes back to the 3. So it goes round over 3, 6 and 2. The pieces 4, 7, 1 and 8 are passed only once.' },
    { in: { head: { cells: [5, 9, 5, 1], back: null } }, out: 0, why: 'The track ends behind the 1. The number 5 is printed on two different pieces, which makes no loop.' },
    { in: { head: { cells: [2, 8], back: 0 } }, out: 2, why: 'The train is on the loop from the start, and both pieces belong to it.' },
  ],
  hidden: [
    { name: 'No track at all', in: { head: { cells: [], back: null } }, breaks: 'Asking the first piece for the next one without looking whether there is a first piece.' },
    { name: 'One piece and a buffer', in: { head: { cells: [7], back: null } }, breaks: 'Letting the fast train jump two pieces when only one is left.', catches: ['Lets the fast train jump over the end'] },
    { name: 'One piece that leads to itself', in: { head: { cells: [5], back: 0 } }, breaks: 'Counting the steps between two pieces. Here the next piece is the same one again, and that makes 1, not 0.', catches: ['Leaves out the piece where it begins'] },
    { name: 'A long way into a short loop', in: { head: { cells: [1, 2, 3, 4, 5, 6, 7], back: 5 } }, breaks: 'Taking the number of steps until both trains meet for the length. They meet after 6 steps, and the loop has 2 pieces.', catches: ['Takes the steps until the trains meet', 'Counts the way into the loop as well'] },
    { name: 'Only the last piece goes round', in: { head: { cells: [3, 1, 4, 1, 5], back: 4 } }, breaks: 'Counting all pieces that the train comes to. Four of these five are passed only once.', catches: ['Counts the way into the loop as well', 'Takes the steps until the trains meet'] },
    { name: 'The whole track is a loop', in: { head: { cells: [2, 4, 6, 8], back: 0 } }, breaks: 'Beginning to count at 0 on the piece where one stands already.', catches: ['Leaves out the piece where it begins'] },
    { name: 'The same number on every piece', in: { head: { cells: [6, 6, 6, 6, 6], back: 2 } }, breaks: 'Recognising a piece by its number. Already the second piece looks as if it had been passed before.', catches: ['Takes equal numbers for the same piece'] },
    { name: 'Equal numbers, but a buffer', in: { head: { cells: [8, 3, 8, 3, 8], back: null } }, breaks: 'The same mistake on a track without a loop: it reports one of 2 pieces.', catches: ['Takes equal numbers for the same piece', 'Lets the fast train jump over the end'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Recognising pieces by their number: there are only 1,000 numbers for 50,000 pieces.', catches: ['Takes equal numbers for the same piece'] },
    { name: 'Largest size, one big loop', size: 50000, make: (r, n) => ({ head: { cells: r.ints(n, 0, 999), back: 0 } }), want: ({ head }) => head.cells.length, breaks: 'Driving a whole round for every piece, which is 2.5 billion steps.', catches: ['Leaves out the piece where it begins'] },
    { name: 'Largest size, a loop of one at the end', size: 50000, make: (r, n) => ({ head: { cells: r.ints(n, 0, 999), back: n - 1 } }), want: () => 1, breaks: 'Driving on from every piece to see whether the train comes back. Only for the last one it does.', catches: ['Counts the way into the loop as well'] },
    { name: 'Largest size, no loop', size: 50000, make: (r, n) => ({ head: { cells: r.ints(n, 0, 999), back: null } }), want: () => 0, breaks: 'A recursion with one call for each piece. 50,000 calls inside each other are more than Python, Java or JavaScript allow.' },
  ],
  random: (r, n = r.int(0, 9)) => ({ head: { cells: r.ints(n, 0, n > 9 ? 999 : 12), back: n && (n > 9 || r.chance(0.75)) ? r.int(0, n - 1) : null } }),
  worst: (n) => ({ head: { cells: from(0, n).map((i) => i % 1000), back: Math.floor(n / 2) } }),
  approaches: [{ code: { js: `
function loopLength(head) {
  if (!head) return 0;                    //@ empty
  let flag = head, node = head.next;      //@ begin
  let steps = 1, limit = 1;               //@ begin
  while (node && node !== flag) {
    if (steps === limit) {
      flag = node;                        //@ plant
      steps = 0;                          //@ plant
      limit *= 2;                         //@ plant
    }
    node = node.next;                     //@ go
    steps++;                              //@ go
  }
  return node ? steps : 0;                //@ end
}
` } }],
}
