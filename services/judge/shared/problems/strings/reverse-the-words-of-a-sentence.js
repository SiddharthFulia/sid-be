// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'reverseWords',
    takes: { sentence: { type: 'string', label: 'Sentence', least: 0, upTo: 50000, most: 14 } },
    gives: 'string',
  },
  examples: [
    { in: { sentence: 'now we  go' }, out: 'go we now', why: 'Three words in the opposite order. The two spaces in front of “go” become one.' },
    { in: { sentence: 'tea or milk' }, out: 'milk or tea', why: 'The middle word stays in the middle.' },
    { in: { sentence: 'oh, no' }, out: 'no oh,', why: 'The comma belongs to “oh,” and moves with it.' },
  ],
  cases: [
    { name: 'Empty text', in: { sentence: '' } },
    { name: 'Only spaces', in: { sentence: '   ' } },
    { name: 'A single word', in: { sentence: 'echo' } },
    { name: 'Words of one letter', in: { sentence: 'a b c d' } },
    { name: 'Spaces in front', in: { sentence: '  go on' } },
    { name: 'Spaces at the end', in: { sentence: 'go on   ' } },
    { name: 'Spaces everywhere', in: { sentence: ' so   it  is ' } },
    { name: 'The same word twice', in: { sentence: 'no, no means no' } },
    { name: 'A single letter between spaces', in: { sentence: ' x ' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(0, 14)) {
    let text = r.chance(0.3) ? ' '.repeat(r.int(1, 2)) : ''
    while (text.length < n) text += r.word(r.int(1, n > 20 ? 9 : 4), 'abeno') + ' '.repeat(r.chance(0.7) ? 1 : r.int(2, 3))
    return { sentence: text.slice(0, n) }
  },
  worst: (n) => ({ sentence: 'a '.repeat(Math.ceil(n / 2)).slice(0, n) }),
  approaches: [{ code: { js: `
function reverseWords(sentence) {
  const row = [...sentence];                          //@ letters
  const turn = (left, right) => {
    for (; left < right; left++, right--) {
      [row[left], row[right]] = [row[right], row[left]];
    }
  };
  let size = 0;
  for (let i = 0; i < row.length; i++) {
    if (row[i] !== ' ' || (size > 0 && row[size - 1] !== ' ')) {   //@ squeeze
      row[size++] = row[i];                           //@ squeeze
    }
  }
  if (size > 0 && row[size - 1] === ' ') size--;
  turn(0, size - 1);                                  //@ turn
  for (let start = 0, end; start < size; start = end + 1) {
    end = start;
    while (end < size && row[end] !== ' ') end++;
    turn(start, end - 1);                             //@ word
  }
  return row.slice(0, size).join('');                 //@ end
}
` } }],
}
