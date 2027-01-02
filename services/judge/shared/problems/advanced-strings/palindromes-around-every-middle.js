// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['two-pointers', 'strings'],
  call: {
    name: 'mirrorLengths',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 7 } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'noono' }, out: [1, 0, 1, 4, 1, 0, 3, 0, 1], why: 'The 4 belongs to the gap between the two o in the front part: “noon”. The 3 belongs to the second n: “ono”.' },
    { in: { text: 'refer' }, out: [1, 0, 1, 0, 5, 0, 1, 0, 1], why: 'Only around the f there is more than the letter itself, and that is the whole word.' },
    { in: { text: 'zzz' }, out: [1, 2, 3, 2, 1], why: 'Here every fold works, as far as the letters reach.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'k' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two equal letters', in: { text: 'ee' }, breaks: 'Code that gives numbers for the letters only, not for the gaps.', catches: ['Gives numbers for the letters only, not for the gaps'] },
    { name: 'Two different letters', in: { text: 'no' }, breaks: 'Code that gives numbers for the letters only, not for the gaps.', catches: ['Gives numbers for the letters only, not for the gaps'] },
    { name: 'All letters equal', in: { text: 'aaaaaaa' }, breaks: 'Code that takes over the number of the partner and reads no further.', catches: ['Gives numbers for the letters only, not for the gaps', 'Takes over the number of the partner and reads no further'] },
    { name: 'The partner reaches over the edge', in: { text: 'abababx' }, breaks: 'Code that trusts the partner beyond the edge.', catches: ['Gives numbers for the letters only, not for the gaps', 'Takes over the number of the partner and reads no further', 'Trusts the partner beyond the edge'] },
    { name: 'It goes on behind the edge', in: { text: 'babcbabcbaccba' }, breaks: 'Code that goes on counting equal pairs behind a difference.', catches: ['Gives numbers for the letters only, not for the gaps', 'Takes over the number of the partner and reads no further', 'Trusts the partner beyond the edge', 'Goes on counting equal pairs behind a difference'] },
    { name: 'Equal pairs behind a difference', in: { text: 'abcda' }, breaks: 'Code that goes on counting equal pairs behind a difference.', catches: ['Gives numbers for the letters only, not for the gaps', 'Goes on counting equal pairs behind a difference'] },
    { name: 'A palindrome inside a palindrome', in: { text: 'xabaxabax' }, breaks: 'Code that takes over the number of the partner and reads no further, or that goes on counting equal pairs behind a difference.', catches: ['Gives numbers for the letters only, not for the gaps', 'Takes over the number of the partner and reads no further', 'Goes on counting equal pairs behind a difference'] },
    { name: 'Capital letters and spaces', in: { text: 'A a A' }, breaks: 'Code that gives numbers for the letters only, not for the gaps.', catches: ['Gives numbers for the letters only, not for the gaps'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that trusts the partner beyond the edge, or that takes over the number of the partner and reads no further.', catches: ['Gives numbers for the letters only, not for the gaps', 'Takes over the number of the partner and reads no further', 'Trusts the partner beyond the edge'], near: ['halve-the-arm: python'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Grow from every middle” runs out of time here.', catches: ['grow-from-every-middle', 'Takes over the number of the partner and reads no further'], near: ['halve-the-arm: python'] },
  ],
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
