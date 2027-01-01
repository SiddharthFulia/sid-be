// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['two-pointers', 'dp-grids'],
  call: {
    name: 'longestPalindrome',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 2000, most: 10 } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'settees' }, out: 'ette', why: 'From both ends “ette” reads e, t, t, e. No piece of five letters or more is a palindrome.' },
    { in: { text: 'redcoder' }, out: 'r', why: '“red” comes back as “der”, but between them stand c and o, which are not equal. So no piece longer than one letter works, and the first letter counts.' },
    { in: { text: 'dadmom' }, out: 'dad', why: '“dad” and “mom” are equally long. “dad” begins further to the left.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'q' } },
    { name: 'Two equal letters', in: { text: 'zz' } },
    { name: 'Two different letters', in: { text: 'zy' } },
    { name: 'The whole text', in: { text: 'racecar' } },
    { name: 'All letters equal', in: { text: 'oooooo' } },
    { name: 'At the right end', in: { text: 'abcdeffed' } },
    { name: 'A word and its reverse, apart', in: { text: 'netxyten' } },
    { name: 'on and no, with a gap', in: { text: 'on, no' } },
    { name: 'Odd and even side by side', in: { text: 'abaccaba' } },
    { name: 'Capitals and spaces', in: { text: 'Ada a dA' } },
  ],
  large: [100, 2000],
  random(r, n = r.int(1, 10)) {
    const word = r.word(n, r.pick(['ab', 'abc', 'abcd']))
    if (n < 6 || r.chance(0.7)) return { text: word }
    // a word, something in between, and the word backwards
    const half = word.slice(0, (n >> 1) - 1)
    return { text: `${half}${'xyz'.slice(0, n - 2 * half.length)}${[...half].reverse().join('')}` }
  },
  worst: (n) => ({ text: n < 4 ? 'a'.repeat(n) : `${'a'.repeat((n >> 1) - 1)}bc${'a'.repeat(n - (n >> 1) - 1)}` }),
  approaches: [{ code: { js: `
function longestPalindrome(text) {
  const n = text.length;
  let from = 0, best = 0;                               //@ begin
  for (let middle = 0; middle < n; middle++) {
    for (let gap = 0; gap < 2; gap++) {
      let left = middle, right = middle + gap;          //@ middle
      while (left >= 0 && right < n && text[left] === text[right]) {   //@ look
        left--;                                         //@ grow
        right++;                                        //@ grow
      }
      const length = right - left - 1;
      if (length > best) {
        best = length;                                  //@ best
        from = left + 1;                                //@ best
      }
    }
  }
  return text.slice(from, from + best);                 //@ end
}
` } }],
}
