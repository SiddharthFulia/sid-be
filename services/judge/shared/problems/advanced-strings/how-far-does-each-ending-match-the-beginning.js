// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'matchLengths',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'cocacococa' }, out: [10, 0, 1, 0, 3, 0, 4, 0, 1, 0], why: 'From place 4 on the text reads “cococa”. The start reads “cocaco”. The first three letters agree, the fourth does not.' },
    { in: { text: 'dodo' }, out: [4, 0, 2, 0], why: 'From place 2 on both letters agree, then the text is over.' },
    { in: { text: 'tulip' }, out: [5, 0, 0, 0, 0], why: 'The t does not come again, so nothing else begins like the text.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'k' } },
    { name: 'Two equal letters', in: { text: 'ee' } },
    { name: 'All letters equal', in: { text: 'aaaaaa' } },
    { name: 'One other letter at the end', in: { text: 'aaaaab' } },
    { name: 'The old number is too small', in: { text: 'aabaaac' } },
    { name: 'The old number is too large', in: { text: 'abababa' } },
    { name: 'Agreement goes on behind a difference', in: { text: 'abcabdabc' } },
    { name: 'A stretch inside a stretch', in: { text: 'aabxaabxcaabx' } },
    { name: 'Capital letters and a space', in: { text: 'Go go Go' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 10)) {
    const piece = r.word(r.int(1, n > 20 ? 12 : 4), r.pick(['ab', 'abc']))
    let text = ''
    while (text.length < n) text += r.chance(0.75) ? piece : r.word(r.int(1, 3), 'abc')
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function matchLengths(text) {
  const n = text.length;
  const match = new Array(n).fill(0);
  match[0] = n;                                         //@ begin
  let left = 0, right = 0;
  for (let i = 1; i < n; i++) {
    let k = 0;
    if (i < right) k = Math.min(right - i, match[i - left]);   //@ twin
    while (i + k < n && text[k] === text[i + k]) k++;   //@ compare more
    match[i] = k;                                       //@ write
    if (i + k > right) {
      left = i;                                         //@ keep
      right = i + k;
    }
  }
  return match;                                         //@ end
}
` } }],
}
