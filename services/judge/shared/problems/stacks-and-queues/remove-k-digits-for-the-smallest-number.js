// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'smallestNumber',
    takes: {
      digits: { type: 'string', label: 'Digits on the board', least: 1, upTo: 100000, most: 10, letters: '0-9', lettersSay: 'only digits from 0 to 9' },
      k: { type: 'int', label: 'Digits to take away k', min: 0, max: 100000, most: 10 },
    },
    gives: 'string',
    valid: ({ digits, k }) => (k > digits.length ? `Digits to take away k: there ${digits.length === 1 ? 'is only 1 digit' : `are only ${digits.length} digits`}, so k can be ${digits.length} at most.` : undefined),
  },
  examples: [
    { in: { digits: '41530726', k: 3 }, out: '10726', why: 'The 4, the 5 and the 3 go. Whoever takes the three largest digits away gets 41302, which is four times as much.' },
    { in: { digits: '30045', k: 1 }, out: '45', why: 'Without the 3 the board shows 0045. As a number that is 45.' },
    { in: { digits: '1234', k: 2 }, out: '12', why: 'Exactly two digits have to go. The last places are the best ones here, because the digits only rise.' },
    { in: { digits: '1132', k: 1 }, out: '112', why: 'Taking one of the two 1 away would bring the 3 to the second place: 132 is more than 112.' },
  ],
  cases: [
    { name: 'One digit, nothing to strike', in: { digits: '7', k: 0 } },
    { name: 'Everything has to go', in: { digits: '58', k: 2 } },
    { name: 'All digits equal', in: { digits: '3333', k: 2 } },
    { name: 'Falling all the way', in: { digits: '98765', k: 3 } },
    { name: 'Rising all the way', in: { digits: '1234567', k: 3 } },
    { name: 'Only zeros stay', in: { digits: '8000', k: 1 } },
    { name: 'Zeros in front from the beginning', in: { digits: '0071', k: 1 } },
    { name: 'A small digit comes too late', in: { digits: '456712', k: 2 } },
    { name: 'Equal digits before a larger one', in: { digits: '2253', k: 1 } },
    { name: 'One strike is left at the end', in: { digits: '21345', k: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => {
    const some = [...(n > 10 ? '0123456789' : r.pick(['0123456789', '123456789', '1239']))]
    return { digits: r.list(n, () => r.pick(some)).join(''), k: n > 10 ? n >> 3 : r.int(0, n) }
  },
  worst: (n) => ({ digits: '5'.repeat(n), k: n >> 1 }),
  approaches: [{ code: { js: `
function smallestNumber(digits, k) {
  const kept = [];                                 //@ begin
  let left = k;                                    //@ begin
  for (const digit of digits) {
    while (left > 0 && kept.length && kept.at(-1) > digit) {   //@ strike
      kept.pop();                                  //@ strike
      left--;                                      //@ strike
    }
    kept.push(digit);                              //@ write
  }
  kept.length -= left;                             //@ cut
  return kept.join('').replace(/^0+/, '') || '0';  //@ end
}
` } }],
}
