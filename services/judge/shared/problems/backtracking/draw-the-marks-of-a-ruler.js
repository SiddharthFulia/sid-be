// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'drawMarks',
    takes: { n: { type: 'int', label: 'Length of the longest mark', min: 1, max: 16, most: 4 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 3 }, out: [1, 2, 1, 3, 1, 2, 1], why: 'The 3 stands in the middle. Each half has a 2 in its middle, and the four quarters have a 1 each.' },
    { in: { n: 1 }, out: [1], why: 'One mark in the middle of the stick, and nothing is carved after the marks of length 1.' },
  ],
  hidden: [
    { name: 'Two lengths', in: { n: 2 }, breaks: 'Writing the mark of the middle before its left half. With one mark nobody notices, here the 2 would come first.', catches: ['Writes the mark before the left half', 'Leaves out the right half'] },
    { name: 'Four lengths', in: { n: 4 }, breaks: 'Going up to the longest mark and down again once. That gives 7 marks here, and there are 15.', catches: ['Goes up once and down once', 'Counts the ones of the place in base two'] },
    { name: 'Five lengths', in: { n: 5 }, breaks: 'Taking the number of ones of a place in base two for its length. Place 3 would get a 2, and it has a 1.', catches: ['Counts the ones of the place in base two'] },
    { name: 'Seven lengths', in: { n: 7 }, breaks: 'A left half and a mark, with nothing behind them. The list would have 7 entries where 127 are due.', catches: ['Leaves out the right half'] },
    { name: 'Ten lengths', in: { n: 10 }, breaks: 'A picture with room for a fixed number of marks. This ruler has 1,023 of them.', catches: ['Goes up once and down once'] },
    { name: 'The longest ruler', make: () => ({ n: 16 }), breaks: 'Drawing each half on its own paper and never getting to the end of it: 65,535 marks have to come out.', catches: ['Writes the mark before the left half'] },
  ],
  random: (r) => ({ n: r.int(1, 4) }),
  approaches: [{ code: { js: `
function drawMarks(n) {
  const marks = [];                                //@ begin
  for (let place = 1; place < 2 ** n; place++) {   //@ place
    let length = 1, rest = place;                  //@ place
    while (rest % 2 === 0) {                       //@ place
      rest /= 2;                                   //@ halve
      length++;                                    //@ halve
    }
    marks.push(length);                            //@ write
  }
  return marks;                                    //@ end
}
` } }],
}
