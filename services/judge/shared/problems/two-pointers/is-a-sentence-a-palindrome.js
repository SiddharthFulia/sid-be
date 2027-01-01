// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const span = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'isPalindrome',
    takes: { text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 14 } },
    gives: 'bool',
  },
  examples: [
    { in: { text: 'No, son.' }, out: true, why: 'What counts is n, o, s, o, n. From behind it is the same.' },
    { in: { text: 'Dad did' }, out: false, why: 'From behind it reads d, i, d, d, a, d. The second letter from the left is an a, the second from the right is an i.' },
    { in: { text: 'x1 + 2x' }, out: false, why: 'Digits count too. Between the two x stands 12, from behind 21.' },
    { in: { text: '4, 5 - 54' }, out: true, why: 'The digits are 4, 5, 5, 4. The comma, the spaces and the minus are passed over.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'Only signs', in: { text: ' ., -' } },
    { name: 'One letter', in: { text: 'q' } },
    { name: 'Two different letters', in: { text: 'ab' } },
    { name: 'Capital and small', in: { text: 'aBcCbA' } },
    { name: 'A single sign inside', in: { text: 'a,ba' } },
    { name: 'Many signs on one side', in: { text: 'r...,,  adar' } },
    { name: 'Only the middle is wrong', in: { text: 'abcdba' } },
    { name: 'A digit at one end only', in: { text: '7abba' } },
    { name: 'Digit and letter', in: { text: 'P0' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 12)) {
    const cells = r.list(n, () => (r.chance(0.25) ? r.pick([' ', ',', '.', '-']) : '')), free = span(0, n).filter((i) => !cells[i])
    const either = (c) => (r.chance(0.3) ? c.toUpperCase() : c)
    for (let a = 0, b = free.length - 1; a <= b; a++, b--) { const c = r.pick([...'abcd12']); cells[free[a]] = either(c); cells[free[b]] = either(c) }
    if (free.length > 1 && r.chance(0.5)) cells[r.pick(free)] = r.pick(['e', '3'])
    return { text: cells.join('') }
  },
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => 'abcdefg'[Math.min(i, n - 1 - i) % 7]).join('') }),
  approaches: [{ code: { js: `
function isPalindrome(text) {
  const counts = (c) => /[a-z0-9]/i.test(c);
  let left = 0, right = text.length - 1;                        //@ start
  while (left < right) {
    if (!counts(text[left])) left++;                            //@ left
    else if (!counts(text[right])) right--;                     //@ right
    else if (text[left].toLowerCase() !== text[right].toLowerCase()) {
      return false;                                             //@ differ
    } else {
      left++;                                                   //@ same
      right--;                                                  //@ same
    }
  }
  return true;                                                  //@ end
}
` } }],
}
