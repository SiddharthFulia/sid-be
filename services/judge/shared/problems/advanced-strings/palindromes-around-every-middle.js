// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['two-pointers', 'strings'],
  call: {
    name: 'mirrorLengths',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 7 } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'noono' }, out: [1, 0, 1, 4, 1, 0, 3, 0, 1], why: 'The 4 belongs to the gap between the two o in the front part: “noon”. The 3 belongs to the second n: “ono”.' },
    { in: { text: 'refer' }, out: [1, 0, 1, 0, 5, 0, 1, 0, 1], why: 'Only around the f there is more than the letter itself, and that is the whole word.' },
    { in: { text: 'zzz' }, out: [1, 2, 3, 2, 1], why: 'Here every fold works, as far as the letters reach.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'k' } },
    { name: 'Two equal letters', in: { text: 'ee' } },
    { name: 'Two different letters', in: { text: 'no' } },
    { name: 'All letters equal', in: { text: 'aaaaaaa' } },
    { name: 'The partner reaches over the edge', in: { text: 'abababx' } },
    { name: 'It goes on behind the edge', in: { text: 'babcbabcbaccba' } },
    { name: 'Equal pairs behind a difference', in: { text: 'abcda' } },
    { name: 'A palindrome inside a palindrome', in: { text: 'xabaxabax' } },
    { name: 'Capital letters and spaces', in: { text: 'A a A' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 7)) {
    let text = r.word(Math.max(1, n >> 2), r.pick(['ab', 'aab', 'abc']))
    while (text.length < n) text += r.chance(0.6) ? [...text].reverse().join('').slice(r.int(0, 1)) + r.pick(['', 'a', 'c']) : r.word(r.int(1, 3), 'abc')
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function mirrorLengths(text) {
  const n = text.length;
  const lengths = new Array(2 * n - 1).fill(0);
  let center = 0, end = 0;                                  //@ begin
  for (let middle = 0; middle < 2 * n - 1; middle++) {
    let length = 1 - (middle % 2);
    if (middle < end) {
      length = Math.min(lengths[2 * center - middle], end - middle);   //@ partner
    }
    let left = (middle - length - 1) / 2, right = (middle + length + 1) / 2;
    while (left >= 0 && right < n && text[left] === text[right]) {   //@ grow
      length += 2;
      left--;
      right++;
    }
    lengths[middle] = length;                               //@ write
    if (middle + length > end) {
      center = middle;                                      //@ keep
      end = middle + length;
    }
  }
  return lengths;                                           //@ end
}
` } }],
}
