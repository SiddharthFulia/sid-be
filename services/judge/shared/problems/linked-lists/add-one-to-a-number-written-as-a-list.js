// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'oneMoreVisitor',
    takes: { head: { type: 'list', label: 'Digits, the highest first', min: 0, max: 9, least: 1, upTo: 9999, most: 8 } },
    gives: 'list',
    valid: ({ head }) => (head.length > 1 && head[0] === 0 ? 'Digits: only the number 0 may begin with a 0.' : undefined),
  },
  examples: [
    { in: { head: [9, 2, 9, 9] }, out: [9, 3, 0, 0], why: 'After 9,299 comes 9,300. The two 9s at the end become 0 and the 2 becomes a 3. The 9 in front stays.' },
    { in: { head: [9, 9, 9, 9, 9] }, out: [1, 0, 0, 0, 0, 0], why: 'After 99,999 comes 100,000, so a sixth board is needed in front.' },
    { in: { head: [4, 0, 6, 1, 8] }, out: [4, 0, 6, 1, 9], why: 'The last digit is no 9. It grows by one, and nothing else happens.' },
  ],
  hidden: [
    { name: 'The very first visitor', in: { head: [0] }, breaks: 'Taking a 0 for an empty list, as `while node.value` does. After 0 comes 1.' },
    { name: 'A single nine', in: { head: [9] }, breaks: 'Forgetting the new board. One digit becomes two here: 10.', catches: ['Has no board for a new first digit', 'Adds only to the last board'] },
    { name: 'The nines stand in front', in: { head: [9, 9, 4] }, breaks: 'Turning every 9 into a 0. These two do not change, because the 4 takes the 1 and hands nothing on.', catches: ['Makes a 0 of every 9'] },
    { name: 'A nine that stays and one that goes', in: { head: [3, 9, 5, 9] }, breaks: 'Treating all 9s alike. Right is 3,960: only the last one falls to 0.', catches: ['Makes a 0 of every 9', 'Adds only to the last board'] },
    { name: 'A zero takes the one', in: { head: [7, 0, 9, 9] }, breaks: 'Looking for a digit from 1 to 8. The 0 is below 9 as well and becomes 1, so 7,100 is right.', catches: ['Adds only to the last board', 'Returns the turned list'] },
    { name: 'Only the first digit grows', in: { head: [1, 9, 9, 9] }, breaks: 'Handing the 1 on only once. It runs through three boards and arrives at the very first one.', catches: ['Adds only to the last board'] },
    { name: 'Seventeen digits', in: { head: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 8] }, breaks: 'Making an ordinary number of the digits. In JavaScript whole numbers are exact only up to about 16 digits.', catches: ['Makes one large number of the boards'] },
    { name: 'The longest number of nines', size: 9999, make: 'worst', want: ({ head }) => [1, ...head.map(() => 0)], breaks: 'A recursion with one call for each board, or no new board in front. All 9,999 digits become 0.', catches: ['Has no board for a new first digit', 'Makes one large number of the boards'] },
    { name: 'Longest, all behind the first are 9', size: 9999, make: (r, n) => ({ head: [3, ...Array(n - 1).fill(9)] }), want: ({ head }) => [4, ...Array(head.length - 1).fill(0)], breaks: 'Walking from the head to the board before, again and again. That makes 50 million steps for one visitor.', catches: ['Adds only to the last board'] },
    { name: 'Longest, by chance', size: 9999, make: 'random', breaks: 'Returning the boards in the turned order. Digits by chance read differently from the other side.', catches: ['Returns the turned list', 'Makes a 0 of every 9'] },
  ],
  random: (r, n = r.int(1, 7)) => { const nines = r.chance(0.6) ? r.int(0, Math.min(n, 9)) : 0; return { head: range(0, n).map((i) => (i >= n - nines ? 9 : i || n === 1 ? r.pick([0, 9, r.int(0, 9)]) : r.int(1, 9))) } },
  worst: (n) => ({ head: Array(n).fill(9) }),
  approaches: [{ code: { js: `
function oneMoreVisitor(head) {
  const front = new ListNode(0, head);         //@ front
  let last = front;                            //@ front
  for (let node = head; node; node = node.next) {
    if (node.value !== 9) last = node;         //@ found
  }
  last.value++;                                //@ raise
  for (let node = last.next; node; node = node.next) {
    node.value = 0;                            //@ zero
  }
  if (front.value === 1) return front;         //@ longer
  return head;                                 //@ end
}
` } }],
}
