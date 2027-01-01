// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const BILLION = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['dp-sequences'],
  call: {
    name: 'fewestFlights',
    takes: { heights: { type: 'int[]', label: 'Heights of the poles', min: 1, max: BILLION, least: 1, upTo: 200000, most: 9 } },
    gives: 'int',
  },
  examples: [
    { in: { heights: [6, 4, 6, 4, 9, 8, 3, 2] }, out: 4, why: 'To the 4 next to it, from there below the 6 to the other 4, then below the 9 and the 8 to the 3, and on to the 2. Whoever takes the long flight over the first 4 needs five.' },
    { in: { heights: [3, 8, 5, 9, 4] }, out: 1, why: 'All three poles between are higher than the 3 and the 4, so one flight below their tops is enough.' },
    { in: { heights: [7, 7, 2, 5, 9] }, out: 2, why: 'The first flight goes to the second 7, the next one over the 2 and the 5 to the 9. From the first 7 the other 7 is in the way.' },
  ],
  hidden: [
    { name: 'A single pole', in: { heights: [5] }, breaks: 'Counting the first pole as a flight. The swallow is there already, so the answer is 0.' },
    { name: 'Two poles of the same height', in: { heights: [3, 3] }, breaks: 'Asking for a higher or lower pole even next door. To the next pole it can always fly.' },
    { name: 'Two alike, then a higher one', in: { heights: [5, 5, 7] }, breaks: 'Letting a pole of the same height pass. The second 5 is in the way of the first, so it takes two flights.', catches: ['Leaves the same height on the stack'] },
    { name: 'A high one, then two alike', in: { heights: [8, 5, 5] }, breaks: 'Going on behind a pole of the same height. The first 5 is in the way between the 8 and the second 5, so it takes two flights.', catches: ['Lets poles of the same height pass'] },
    { name: 'A low one, then two alike', in: { heights: [2, 6, 6, 4] }, breaks: 'Leaving a pole on the stack when another of the same height comes. From the first 6 the swallow cannot get past the second. From the 2 to the 4 it can.', catches: ['Only flies over lower poles'] },
    { name: 'High start, lower end', in: { heights: [9, 2, 3, 6] }, breaks: 'Looking only forward from each pole for the next higher or lower one. The 9 finds the 2, but the flight to the 6 is found only from the 6.', catches: ['Only looks forward from each pole'] },
    { name: 'The long flight is the wrong one', in: { heights: [7, 3, 8, 8, 4] }, breaks: 'Always flying as far as possible. Over the 3 to the 8 looks good, but from the 3 one flight leads below both 8 to the end.', catches: ['Always flies as far as it can', 'Only flies over lower poles'] },
    { name: 'One pole too high for the end', in: { heights: [9, 3, 5, 2] }, breaks: 'Comparing the poles between with the start only. The 3 and the 5 are lower than the 9, but not lower than the 2.', catches: ['Compares only with the pole it starts from'] },
    { name: 'Smallest and largest heights', in: { heights: [1, BILLION, 1, BILLION] }, breaks: 'A start value of 0 or a billion that is mixed up with a real height. Two flights do it, one over or below the other kind.' },
    { name: 'The same height everywhere', in: { heights: [4, 4, 4, 4, 4] }, breaks: 'Every pole is in the way of every longer flight here. Only hops to the next one are left, four of them.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Small mistakes with the way back along the stacks. In such a row long and short flights of both kinds come together.', catches: ['Only flies over lower poles', 'Compares only with the pole it starts from'] },
    { name: 'Largest size, only five heights', size: 200000, make: (r, n) => ({ heights: r.ints(n, 1, 5) }), breaks: 'Everything that goes wrong with poles of the same height. Each height comes about 40,000 times here.', catches: ['Lets poles of the same height pass', 'Leaves the same height on the stack'] },
    { name: 'Largest size, high ends', size: 200000, make: (r, n) => ({ heights: [BILLION, ...r.ints(n - 2, 1, 900000000), BILLION - 1] }), want: () => 1, breaks: 'Finding the flight only from its start. The end is a little lower, so one single flight over 199,998 poles leads there.', catches: ['Only looks forward from each pole'] },
    { name: 'Largest size, uphill', size: 200000, make: 'worst', want: ({ heights }) => heights.length - 1, breaks: 'Trying every pole behind each start. Uphill there are only hops, but no pole tells you early that nothing more will come.', catches: ['every-pole-from-each-start'] },
    { name: 'Largest size, high and low in turn', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => (i % 2 ? i : BILLION - i)) }), want: ({ heights }) => heights.length >> 1, breaks: 'Trying every pole again. The high ones fall and the low ones rise, so from each start all others lie between two heights.', catches: ['every-pole-from-each-start'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ heights: r.ints(n, 1, n > 9 ? r.pick([500, BILLION]) : r.pick([3, 6, 9])) }),
  worst: (n) => ({ heights: range(0, n).map((i) => 5000 * i + 1) }),
  approaches: [{ code: { js: `
function fewestFlights(heights) {
  const fewest = [], falling = [], rising = [];  //@ begin

  function lookBack(stack, j, sign) {
    let best = j;
    while (stack.length) {
      const i = stack.at(-1);                    //@ meet
      best = Math.min(best, fewest[i] + 1);      //@ meet
      if (sign * heights[i] > sign * heights[j]) break;   //@ meet stay
      stack.pop();                               //@ off
      if (heights[i] === heights[j]) break;      //@ off same
    }
    stack.push(j);                               //@ push
    return best;                                 //@ push
  }

  for (let j = 0; j < heights.length; j++) {
    fewest.push(Math.min(lookBack(falling, j, 1), lookBack(rising, j, -1)));   //@ land
  }
  return fewest.at(-1);                          //@ done
}
` } }],
}
