// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countPalindromes',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 2000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'cocoon' }, out: 9, why: 'Six single letters, then “coc”, “oco” and “oo”. The three o are three pieces, because they stand at different places.' },
    { in: { text: 'zzzz' }, out: 10, why: 'Each piece is a palindrome here: four with one letter, three with two, two with three, and the whole text.' },
    { in: { text: 'garden' }, out: 6, why: 'No letter comes twice, so only the single letters count.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'q' } },
    { name: 'Two equal letters', in: { text: 'ee' } },
    { name: 'Two different letters', in: { text: 'no' } },
    { name: 'The whole text is one', in: { text: 'rotator' } },
    { name: 'Rings around a gap', in: { text: 'xabbay' } },
    { name: 'The same palindrome twice', in: { text: 'dad+dad' } },
    { name: 'Equal ends, different inside', in: { text: 'abca' } },
    { name: 'Digits, a sign and a space', in: { text: 'on 1.1 no' } },
    { name: 'Capital and small letters differ', in: { text: 'Anna' } },
  ],
  large: [100, 2000],
  random(r, n = r.int(1, 8)) {
    return { text: r.word(n, r.pick(['ab', 'aab', 'abc', 'abcd'])) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function countPalindromes(text) {
  const n = text.length;
  let count = 0;                                                //@ begin
  for (let middle = 0; middle < n; middle++) {
    for (let gap = 0; gap < 2; gap++) {
      let left = middle, right = middle + gap;                  //@ middle
      while (left >= 0 && right < n && text[left] === text[right]) {   //@ look
        count++;                                                //@ ring
        left--;
        right++;
      }
    }
  }
  return count;                                                 //@ end
}
` } }],
}
