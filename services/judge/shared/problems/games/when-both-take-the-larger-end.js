// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'bothShares',
    takes: { bowls: { type: 'int[]', label: 'Strawberries in each bowl', min: 0, max: 10000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { bowls: [5, 8, 3, 2, 6] }, out: [16, 8], why: 'Lea takes the 6 on the right, Tom the 5 on the left. Now the 8 stands at an end, and Lea takes it. Tom gets the 3, and the 2 is left for Lea.' },
    { in: { bowls: [4, 9, 1, 4] }, out: [8, 10], why: 'Both ends have 4, so Lea takes the left one. That opens the 9 for Tom. Then Lea gets the other 4 and Tom the 1.' },
    { in: { bowls: [7] }, out: [7, 0], why: 'There is only one bowl, and Lea begins.' },
  ],
  hidden: [
    { name: 'One last bowl', in: { bowls: [2, 8, 5] }, breaks: 'Stopping when both ends are the same bowl. That one still has to be taken, here by Lea.', catches: ['Leaves the last bowl on the table'] },
    { name: 'Equally full at both ends', in: { bowls: [3, 7, 2, 3] }, breaks: 'Taking the right bowl when both are equally full. Then the 7 would go to Lea and not to Tom.', catches: ['Takes the right one when both are equal'] },
    { name: 'A tie with a full bowl behind it', in: { bowls: [2, 6, 1, 1, 2] }, breaks: 'Choosing any of two equal bowls. Here the left one opens the 6 for Tom, and the right one opens a 1.', catches: ['Takes the right one when both are equal'] },
    { name: 'Empty bowls', in: { bowls: [0, 6, 0] }, breaks: 'Leaving out empty bowls. Lea has to spend her turn on one of them, and so the 6 goes to Tom.', catches: ['Takes the fullest bowl of all'] },
    { name: 'The fullest in the middle', in: { bowls: [1, 9, 2] }, breaks: 'Taking the fullest bowl of the whole row. Lea cannot reach the 9 in her first turn.', catches: ['Takes the fullest bowl of all'] },
    { name: 'Fewer and fewer', in: { bowls: [9, 7, 4, 2] }, breaks: 'Handing out both ends at once, the fuller one to Lea. Tom may compare as well, and he takes the 7 and not the 2.', catches: ['Hands out both ends at once'] },
    { name: 'More and more', in: { bowls: [1, 2, 4, 8, 16] }, breaks: 'Giving everything from the left to Lea and everything from the right to Tom. All bowls are taken from the right, in turns.', catches: ['Left bowls for Lea, right ones for Tom'] },
    { name: 'All equally full', in: { bowls: [6, 6, 6, 6, 6] }, breaks: 'Forgetting the fifth bowl. Lea has one turn more than Tom when the number of bowls is odd.', catches: ['Leaves the last bowl on the table'] },
    { name: 'A single bowl', in: { bowls: [10000] }, breaks: 'Returning one number only, or nothing for Tom. He gets 0 strawberries, but he is part of the answer.', catches: ['Leaves the last bowl on the table'] },
    { name: 'Two thousand bowls', size: 2000, make: 'random', breaks: 'A slip that a handful of bowls does not show, such as a turn that is counted twice.', catches: ['Hands out both ends at once'] },
    { name: 'Most bowls, fewer and fewer', size: 200000, make: (r, n) => ({ bowls: upTo(n).map((i) => 10000 - Math.floor((i * 9999) / n)) }), breaks: 'Searching for the left end from the very beginning in each turn. All bowls go from the left, so the way gets longer and longer.', catches: ['cross-off', 'Hands out both ends at once'] },
    { name: 'Most bowls, more and more', size: 200000, make: (r, n) => ({ bowls: upTo(n).map((i) => 1 + Math.floor((i * 9999) / n)) }), breaks: 'The same search from the other side. Here every bowl goes from the right.', catches: ['cross-off', 'Left bowls for Lea, right ones for Tom'] },
    { name: 'Most bowls, nearly all alike', size: 200000, make: (r, n) => ({ bowls: upTo(n).map((i) => (i === 1 ? 9000 : 5)) }), breaks: 'Taking the right one of two equal bowls. The only full bowl stands behind the first one and goes to Tom in the second turn.', catches: ['cross-off', 'Takes the right one when both are equal'] },
    { name: 'Most bowls, by chance', size: 200000, make: 'random', breaks: 'Small slips that need many turns to show, and bowls that are taken in the wrong order.', catches: ['cross-off', 'Takes the fullest bowl of all'] },
    { name: 'Most strawberries', size: 200000, make: (r, n) => ({ bowls: Array(n).fill(10000) }), breaks: 'Sums that do not fit. Each of the two gets a billion strawberries.', catches: ['cross-off'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ bowls: r.ints(n, 0, n > 8 ? 10000 : 9) }),
  worst: (n) => ({ bowls: upTo(n).map((i) => n - i) }),
  approaches: [{ code: { js: `
function bothShares(bowls) {
  const shares = [0, 0];                             //@ begin
  let left = 0, right = bowls.length - 1;            //@ begin
  let turn = 0;                                      //@ begin
  while (left <= right) {
    if (bowls[left] >= bowls[right]) {               //@ compare
      shares[turn % 2] += bowls[left];               //@ left
      left++;                                        //@ left
    } else {
      shares[turn % 2] += bowls[right];              //@ right
      right--;                                       //@ right
    }
    turn++;                                          //@ next
  }
  return shares;                                     //@ end
}
` } }],
}
