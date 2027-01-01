// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  call: {
    name: 'longProduct',
    takes: {
      first: { type: 'string', label: 'First', least: 1, upTo: 1000, most: 4, letters: '0-9', lettersSay: 'only digits' },
      second: { type: 'string', label: 'Second', least: 1, upTo: 1000, most: 4, letters: '0-9', lettersSay: 'only digits' },
    },
    gives: 'string',
    valid: ({ first, second }) => (/^0./.test(first) || /^0./.test(second) ? 'Please leave out zeros in front of a number.' : undefined),
  },
  examples: [
    { in: { first: '23', second: '14' }, out: '322', why: 'Tens times tens is 2 · 1 = 2 hundreds, ones times ones is 3 · 4 = 12. In the middle there are 2 · 4 + 3 · 1 = 11 tens. That makes 200 + 110 + 12.' },
    { in: { first: '1234', second: '2011' }, out: '2481574', why: '12 · 20 = 240 and 34 · 11 = 374. The middle is 12 · 11 + 34 · 20 = 812. So it is 2,400,000 + 81,200 + 374.' },
    { in: { first: '305', second: '7' }, out: '2135', why: 'The lengths may differ. With zeros in front, 0305 and 0007 have four digits each, and the product is the same.' },
  ],
  cases: [
    { name: 'Zero and a long number', in: { first: '0', second: '4711' } },
    { name: 'One digit each', in: { first: '9', second: '9' } },
    { name: 'Nothing to carry', in: { first: '12', second: '13' } },
    { name: 'Something is left over in front', in: { first: '90', second: '90' } },
    { name: 'Three digits each', in: { first: '357', second: '246' } },
    { name: 'One digit and four', in: { first: '8', second: '1250' } },
    { name: 'The largest sums with four digits', in: { first: '9999', second: '9999' } },
    { name: 'Five digits, mostly zeros', in: { first: '10000', second: '70001' } },
    { name: 'Nineteen and thirty-three nines', in: { first: '9'.repeat(19), second: '9'.repeat(33) } },
  ],
  large: [200, 1000],
  random(r, n) {
    const number = (long) => { const text = r.word(long, r.pick(['0123456789', '0123456789', '0189'])); return long > 1 && text[0] === '0' ? `4${text.slice(1)}` : text }
    return n ? { first: number(n), second: number(n - r.int(0, 9)) } : { first: number(r.int(1, 4)), second: number(r.int(1, 4)) }
  },
  worst: (n) => ({ first: '9'.repeat(n), second: '9'.repeat(n) }),
  approaches: [{ code: { js: `
function longProduct(first, second) {
  let n = 1;
  while (n < Math.max(first.length, second.length)) n *= 2;
  const p = [...first.padStart(n, '0')].map(Number);    //@ begin
  const q = [...second.padStart(n, '0')].map(Number);   //@ begin
  return carry(multiply(p, q));                  //@ end
}

function multiply(p, q) {
  const n = p.length, half = n / 2;
  if (n === 1) return [p[0] * q[0]];             //@ one
  const a = p.slice(0, half), b = p.slice(half); //@ split
  const c = q.slice(0, half), d = q.slice(half); //@ split
  const ac = multiply(a, c), bd = multiply(b, d);   //@ outer
  const both = multiply(plus(a, b), plus(c, d)); //@ both
  const sums = Array(2 * n - 1).fill(0);
  for (let i = 0; i < n - 1; i++) {
    sums[i] += ac[i];                            //@ add
    sums[i + half] += both[i] - ac[i] - bd[i];   //@ minus
    sums[i + n] += bd[i];                        //@ add
  }
  return sums;
}

const plus = (a, b) => a.map((x, i) => x + b[i]);

function carry(sums) {
  let text = '', rest = 0;
  for (let i = sums.length - 1; i >= 0; i--) {
    rest += sums[i];
    text = (rest % 10) + text;                   //@ carry
    rest = Math.floor(rest / 10);                //@ carry
  }
  return (rest + text).replace(/^0+(?=\\d)/, '');
}
` } }],
}
