// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'addLongNumbers',
    takes: {
      first: { type: 'string', label: 'First number', least: 1, upTo: 10000, most: 17, letters: '0-9', lettersSay: 'only digits' },
      second: { type: 'string', label: 'Second number', least: 1, upTo: 10000, most: 17, letters: '0-9', lettersSay: 'only digits' },
    },
    gives: 'string',
    valid: ({ first, second }) => (/^0./.test(first) || /^0./.test(second) ? 'The numbers have no zeros in front, please.' : undefined),
  },
  examples: [
    { in: { first: '985', second: '47' }, out: '1032', why: '900 + 100 + 32. The tens and ones fill up another hundred, and that makes a fourth digit.' },
    { in: { first: '3', second: '997' }, out: '1000', why: 'The 1 that is carried runs through all columns.' },
    { in: { first: '40000000000000001', second: '2' }, out: '40000000000000003', why: 'In a normal number of JavaScript the last digit would be lost: 40000000000000001 has too many digits for it.' },
  ],
  cases: [
    { name: 'Zero and zero', in: { first: '0', second: '0' } },
    { name: 'Nothing is added', in: { first: '0', second: '738' } },
    { name: 'One digit each, with a carry', in: { first: '7', second: '5' } },
    { name: 'No carry at all', in: { first: '1234', second: '4321' } },
    { name: 'The first one is much shorter', in: { first: '8', second: '2999999999995' } },
    { name: 'Only nines', in: { first: '999999999', second: '999999999' } },
    { name: 'Zeros in the middle of the sum', in: { first: '5000000000000', second: '5000000000001' } },
    { name: 'A carry into a tenth digit', in: { first: '999999999', second: '1' } },
    { name: 'Thirty digits', in: { first: '123456789012345678901234567890', second: '987654321098765432109876543210' } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(1, 8)) {
    const number = (long) => { const text = r.word(long, r.pick(['0123456789', '9990', '05'])); return long > 1 && text[0] === '0' ? `9${text.slice(1)}` : text }
    const pair = [number(n), number(r.chance(0.3) ? n : r.int(1, n))]
    return r.chance(0.5) ? { first: pair[0], second: pair[1] } : { first: pair[1], second: pair[0] }
  },
  worst: (n) => ({ first: '9'.repeat(n), second: '9'.repeat(n) }),
  approaches: [{ code: { js: `
const SIZE = 9, BASE = 1e9;

function blockBefore(text, end) {
  let value = 0;
  for (let i = Math.max(0, end - SIZE); i < end; i++) value = value * 10 + Number(text[i]);
  return value;
}

function addLongNumbers(first, second) {
  const blocks = [];
  let carry = 0;                                          //@ begin
  for (let a = first.length, b = second.length; a > 0 || b > 0; a -= SIZE, b -= SIZE) {
    const sum = blockBefore(first, a) + blockBefore(second, b) + carry;   //@ block
    blocks.push(String(sum % BASE).padStart(SIZE, '0'));  //@ add
    carry = sum >= BASE ? 1 : 0;                          //@ add
  }
  blocks.push(String(carry));
  const digits = blocks.reverse().join('');
  return digits.replace(/^0+(?=\\d)/, '');                 //@ end
}
` } }],
}
