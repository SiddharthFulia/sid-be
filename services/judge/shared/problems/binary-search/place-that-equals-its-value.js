// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'honestButton',
    takes: { floors: { type: 'int[]', label: 'Floor of each button', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
    valid: ({ floors }) => (floors.some((x, i) => i && floors[i - 1] >= x) ? 'Floor of each button: the floors have to rise, and none may come twice.' : undefined),
  },
  examples: [
    { in: { floors: [-3, -1, 2, 3, 4, 7, 9, 12] }, out: 2, why: 'Buttons 2, 3 and 4 go to the floors 2, 3 and 4. The smallest of them is asked for.' },
    { in: { floors: [-4, -2, 1, 5, 6] }, out: -1, why: 'Button 2 goes to floor 1 and button 3 to floor 5. The floors pass the numbers of the buttons without meeting one.' },
    { in: { floors: [0, 3, 4, 8] }, out: 0, why: 'The very first button goes to floor 0. That is a hit, not a missing answer.' },
  ],
  hidden: [
    { name: 'One button, floor 0', in: { floors: [0] }, breaks: 'Code that takes the place 0 for “nothing found” and turns it into -1.', catches: ['Takes place 0 for nothing found'] },
    { name: 'One button, another floor', in: { floors: [1] }, breaks: 'Handing back the place where the search ends without comparing it once more. The only button goes to floor 1.', catches: ['Does not check the place it ends at'] },
    { name: 'Always one floor ahead', in: { floors: [1, 2, 3, 4, 5] }, breaks: 'Counting the buttons from 1. Then every single one would seem to be honest.', catches: ['Counts the buttons from 1', 'Does not check the place it ends at'] },
    { name: 'Everything under the ground', in: { floors: [-9, -7, -4] }, breaks: 'A last comparison without looking whether the search has left the list. No floor reaches its button here.' },
    { name: 'All buttons are honest', in: { floors: [0, 1, 2, 3, 4, 5, 6] }, breaks: 'Stopping at the button in the middle, which is honest, although six others are too and three stand before it.', catches: ['Stops at any honest button'] },
    { name: 'Only the last button', in: { floors: [-6, -3, 0, 2, 4] }, breaks: 'A loop that ends while one button has not been looked at. That last button is the honest one.', catches: ['Ends while one button is open'] },
    { name: 'Lowest and highest floor', in: { floors: [-1000000000, 1, 1000000000] }, breaks: 'Guessing the place from the size of the floors. Two floors lie a billion away, the one between them fits.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Jumping ahead by the size of the difference. The floors have gaps in many places, and only some buttons are honest.' },
    { name: 'Largest size, a long honest middle', size: 100000, make: (r, n) => { const half = n >> 1, a = r.int(Math.floor(n / 5), n >> 2), b = r.int(half, Math.max(half, n - 9)); return { floors: range(0, n).map((i) => (i < a ? i - 1 - (a - i) : i < b ? i : 2 * i)) } }, breaks: 'Going step by step to the left from an honest button. Tens of thousands of others are honest as well.', catches: ['Stops at any honest button'] },
    { name: 'Largest size, only the last one', size: 100000, make: 'worst', want: ({ floors }) => floors.length - 1, breaks: 'Leaving out the end of the list. All the others are one floor behind, only the last button is right.', catches: ['Ends while one button is open'] },
  ],
  random(r, n = r.int(1, 8)) {
    const wide = n > 8 ? n : r.pick([1, 3, 5]), lift = n <= 8 && r.chance(0.3) ? r.pick([-2, 2]) : 0
    return { floors: r.ints(n, -wide, wide).sort((a, b) => a - b).map((ahead, i) => i + ahead + lift) }
  },
  worst: (n) => ({ floors: range(0, n).map((i) => (i < n - 1 ? i - 1 : i)) }),
  approaches: [{ code: { js: `
function honestButton(floors) {
  const n = floors.length;
  let lo = 0, hi = n;                            //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (floors[middle] < middle) lo = middle + 1;   //@ right
    else hi = middle;                            //@ left
  }
  return lo < n && floors[lo] === lo ? lo : -1;  //@ done
}
` } }],
}
