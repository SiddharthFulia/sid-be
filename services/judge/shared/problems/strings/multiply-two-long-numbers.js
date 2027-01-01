// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'multiplyLongNumbers',
    takes: {
      first: { type: 'string', label: 'First number', least: 1, upTo: 1000, most: 4, letters: '0-9', lettersSay: 'only digits' },
      second: { type: 'string', label: 'Second number', least: 1, upTo: 1000, most: 3, letters: '0-9', lettersSay: 'only digits' },
    },
    gives: 'string',
    valid: ({ first, second }) => (/^0./.test(first) || /^0./.test(second) ? 'The numbers have no zeros in front, please.' : undefined),
  },
  examples: [
    { in: { first: '236', second: '34' }, out: '8024', why: '4 · 236 = 944 and 30 · 236 = 7080. Together that is 8024. There would be room for five digits, but only four are needed.' },
    { in: { first: '0', second: '58' }, out: '0', why: 'Nothing times 58 is nothing. The answer is a single zero, not two or three.' },
    { in: { first: '99', second: '99' }, out: '9801', why: 'Two digits times two digits can fill four places, and here they do.' },
  ],
  cases: [
    { name: 'Zero times zero', in: { first: '0', second: '0' } },
    { name: 'The second one is zero', in: { first: '7300', second: '0' } },
    { name: 'One times something', in: { first: '1', second: '905' } },
    { name: 'One digit each, with a carry', in: { first: '7', second: '8' } },
    { name: 'Zeros at the end', in: { first: '1000', second: '500' } },
    { name: 'The product is a one with zeros', in: { first: '125', second: '80' } },
    { name: 'Only nines, different lengths', in: { first: '9999', second: '99' } },
    { name: 'Too long for 53 bits', in: { first: '987654321987', second: '123456789123' } },
    { name: 'Too long for 64 bits', in: { first: '18446744073709551617', second: '18446744073709551615' } },
    { name: 'The first one is much shorter', in: { first: '6', second: '16666666666666666666667' } },
  ],
  large: [200, 1000],
  random(r, n) {
    const number = (long) => { const text = r.word(long, r.pick(['0123456789', '0123456789', '99980', '05'])); return long > 1 && text[0] === '0' ? `7${text.slice(1)}` : text }
    return n ? { first: number(n), second: number(r.chance(0.5) ? n : Math.ceil(n / 2)) } : { first: number(r.int(1, 4)), second: number(r.int(1, 3)) }
  },
  worst: (n) => ({ first: '9'.repeat(n), second: '9'.repeat(n) }),
  approaches: [{ code: { js: `
function multiplyLongNumbers(first, second) {
  const a = [...first].reverse().map(Number);
  const b = [...second].reverse().map(Number);
  const places = new Array(a.length + b.length).fill(0);   //@ begin
  for (let j = 0; j < b.length; j++) {
    for (let i = 0; i < a.length; i++) {
      places[i + j] += a[i] * b[j];          //@ put
    }
  }
  let carry = 0;
  for (let p = 0; p < places.length; p++) {
    carry += places[p];                      //@ carry
    places[p] = carry % 10;                  //@ carry
    carry = Math.floor(carry / 10);
  }
  while (places.length > 1 && places[places.length - 1] === 0) places.pop();   //@ end
  return places.reverse().join('');          //@ end
}
` } }],
}
