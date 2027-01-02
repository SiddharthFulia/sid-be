// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const answerOf = ({ screws, box }) => [String(BigInt(screws) / BigInt(box)), String(BigInt(screws) % BigInt(box))]
const number = (r, n, letters = '0123456789') => { const t = r.word(n, letters); return t[0] === '0' ? `${r.int(1, 9)}${t.slice(1)}` : t }
export default {
  level: 'very hard',
  sections: ['number-theory'],
  call: {
    name: 'fullBoxes',
    takes: {
      screws: { type: 'string', label: 'Screws', least: 1, upTo: 50000, most: 8, letters: '0-9', lettersSay: 'only digits from 0 to 9' },
      box: { type: 'string', label: 'Screws in a box', least: 1, upTo: 50000, most: 6, letters: '0-9', lettersSay: 'only digits from 0 to 9' },
    },
    gives: 'string[]',
    valid: ({ screws, box }) => (/^0./.test(screws) || /^0./.test(box) ? 'Write the numbers without a 0 in front.' : box === '0' ? 'A box has to hold at least one screw.' : undefined),
  },
  examples: [
    { in: { screws: '83508', box: '118' }, out: ['707', '82'], why: '707 · 118 is 83,426, and 82 more make 83,508. The 0 in the middle of 707 belongs to the answer.' },
    { in: { screws: '64', box: '905' }, out: ['0', '64'], why: 'Not a single box gets full, so all screws are left over.' },
    { in: { screws: '6300', box: '9' }, out: ['700', '0'], why: 'Nothing is left over. Both zeros at the end of 700 have to be written.' },
  ],
  hidden: [
    { name: 'No screws at all', in: { screws: '0', box: '36' }, breaks: 'Taking away all zeros in front. Then an empty text comes out, where a 0 has to stand twice.' },
    { name: 'One screw too few', in: { screws: '20735', box: '20736' }, breaks: 'Comparing only the lengths of the numbers, or only the first digits. The box does not get full.' },
    { name: 'Nothing but ones', in: { screws: '11111111', box: '11' }, breaks: 'Leaving out the places where the box does not fit. 1010101 has three zeros that must be written.', catches: ['Leaves out zeros in the answer'] },
    { name: 'One box less one screw is left', in: { screws: '4999', box: '100' }, breaks: 'Giving back the scaled remainder. If both numbers were multiplied by 5, then 495 is left and not 99.', catches: ['Gives back the scaled remainder'] },
    { name: 'Two steps back', in: { screws: '4540', box: '590' }, breaks: 'Going back only once. 45 divided by 5 suggests 9, 8 is still too much, and 7 is right.', catches: ['Goes back only once', 'Trusts the guess'] },
    { name: 'The first digit is small', in: { screws: '8999', box: '197' }, breaks: 'A guess without scaling. 8 divided by 1 says 8, but 197 goes into 899 only four times.', catches: ['Forgets to scale'] },
    { name: 'A few zeros inside a block', in: { screws: '350000012000000700000000', box: '7' }, breaks: 'Writing blocks without the zeros at their front. 50000001714285814285714 would lose some in the middle.', catches: ['Joins blocks without their zeros', 'Takes usual numbers'] },
    { name: 'Two steps back with seven digits', in: { screws: '499999999999970000001', box: '50000009999999' }, breaks: 'Going back only once, in blocks of seven digits. The guess is 9,999,999 and the right block is 9,999,997.', catches: ['Goes back only once', 'Trusts the guess'] },
    { name: 'Two steps back with nine digits', in: { screws: '499999999999999997000000001', box: '500000000999999999' }, breaks: 'The same with blocks of nine digits. By chance such a block comes up about once in a billion times.', catches: ['Takes usual numbers'] },
    { name: 'A thousand digits', size: 1000, make: 'random', breaks: 'A number type with a fixed size, even one with 128 bits.', catches: ['Takes usual numbers'] },
    { name: 'Longest numbers, by chance', size: 50000, make: 'random', want: answerOf, breaks: 'Going on digit by digit. These are billions of small steps.', catches: ['as-on-paper'] },
    { name: 'Longest numbers, nines come out', size: 50000, make: 'worst', want: answerOf, breaks: 'Taking away nine times at every single place. That makes more than 5 billion steps.', catches: ['as-on-paper', 'Gives back the scaled remainder'] },
    { name: 'Longest screws, a box of 1 and nines', size: 50000, make: (r, n) => ({ screws: number(r, n), box: `1${'9'.repeat(Math.max(1, 7 * Math.floor(n / 14)))}` }), want: answerOf, breaks: 'A guess without scaling. The first block of the box is 1, so the guess is almost twice as large as it should be.', catches: ['Forgets to scale', 'as-on-paper'] },
    { name: 'Longest screws, a tiny box', size: 50000, make: (r, n) => ({ screws: '8'.repeat(n), box: '3' }), want: answerOf, breaks: 'Cutting off or moving the whole rest at every place. With 50,000 places that is slow even for a box of one digit.', catches: ['Takes usual numbers'] },
    { name: 'Both numbers as long as possible', size: 50000, make: (r, n) => ({ screws: `9${'0'.repeat(n - 1)}`, box: `1${'0'.repeat(n - 2)}1` }), want: answerOf, breaks: 'Believing that nines and zeros divide evenly. 8 boxes get full, and the remainder has 49,999 digits.', catches: ['Takes usual numbers', 'Gives back the scaled remainder'] },
  ],
  random: (r, size) => {
    if (size) return { screws: number(r, size), box: number(r, Math.max(1, size >> 1)) }
    const letters = r.pick(['0123456789', '019', '0589'])
    return { screws: r.chance(0.05) ? '0' : number(r, r.int(1, 8), letters), box: number(r, r.pick([1, 2, 3, 3, 4, 6]), letters) }
  },
  worst: (n) => { const half = Math.max(1, n >> 1), box = '9182736455463728190'.repeat(Math.ceil(half / 19)).slice(0, half); return { screws: String(BigInt(box) * (10n ** BigInt(Math.max(1, n - half)) - 1n) + BigInt(box) - 1n), box } },
  approaches: [{ code: { js: `
function fullBoxes(screws, box) {
  const size = screws.length < 12 ? 1 : 7;   // digits in a block
  const base = 10 ** size;
  const blocks = (text) => {             // the last block comes first
    const out = [];
    for (let end = text.length; end > 0; end -= size) {
      out.push(Number(text.slice(Math.max(0, end - size), end)));
    }
    return out;
  };
  const times = (numbers, factor) => {
    const out = [];
    let carry = 0;
    for (const x of numbers) {
      const sum = x * factor + carry;
      carry = Math.floor(sum / base);
      out.push(sum - carry * base);
    }
    return Float64Array.from([...out, carry]);
  };
  const write = (numbers) => {           // the first block comes first
    const text = numbers.map((x) => String(x).padStart(size, '0')).join('');
    return text.replace(/^0+/, '') || '0';
  };

  const scale = Math.floor(base / (blocks(box).pop() + 1));   //@ scale
  const part = times(blocks(box), scale).slice(0, -1);   //@ scale
  const rest = times(blocks(screws), scale);   //@ scale
  const n = part.length, answer = [];
  for (let i = rest.length - n - 1; i >= 0; i--) {
    const first = rest[i + n] * base + rest[i + n - 1];
    let guess = Math.min(base - 1, Math.floor(first / part[n - 1]));   //@ guess
    let carry = 0;
    for (let j = 0; j < n; j++) {
      const sum = rest[i + j] - guess * part[j] + carry;   //@ take
      carry = Math.floor(sum / base);
      rest[i + j] = sum - carry * base;  //@ take
    }
    rest[i + n] += carry;                //@ take
    while (rest[i + n] < 0) {
      guess--;                           //@ back
      carry = 0;
      for (let j = 0; j < n; j++) {
        const sum = rest[i + j] + part[j] + carry;   //@ back
        carry = sum >= base ? 1 : 0;
        rest[i + j] = sum - carry * base;   //@ back
      }
      rest[i + n] += carry;              //@ back
    }
    answer.push(guess);                  //@ write
  }
  const left = [];
  let carry = 0;
  for (let i = rest.length - 1; i >= 0; i--) {
    const sum = carry * base + rest[i];
    left.push(Math.floor(sum / scale));
    carry = sum % scale;
  }
  return [write(answer), write(left)];   //@ end
}
` } }],
}
