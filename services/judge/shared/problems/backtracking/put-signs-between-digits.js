// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const choices = (digits, i, { before, factor, number, text }) => {
  const digit = Number(digits[i]), term = factor * number
  return [['+', before + term, 1, digit], ['-', before + term, -1, digit], ['*', before, term, digit], ...(number ? [['', before, factor, number * 10 + digit]] : [])]
    .map(([sign, b, f, x]) => ({ sign, before: b, factor: f, number: x, text: text + sign + digit }))
}
const start = (digits) => ({ sign: '', before: 0, factor: 1, number: Number(digits[0]), text: digits[0] })
export default {
  level: 'hard',
  call: {
    name: 'ticketRows',
    takes: {
      digits: { type: 'string', label: 'Digits on the ticket', least: 1, upTo: 9, most: 4, letters: '0-9', lettersSay: 'only digits' },
      target: { type: 'int', label: 'Result to reach', min: -1000, max: 1000 },
    },
    gives: 'string[]',
  },
  examples: [
    { in: { digits: '358', target: 43 }, out: ['3+5*8', '35+8'], why: '5 · 8 is worked out first, so 3 + 5 · 8 is 3 + 40. And 3 and 5 without a sign between them are 35.' },
    { in: { digits: '207', target: 14 }, out: [], why: '2 · 07 would be 14, but no number may begin with a 0. The other rows give 13, 27, 140, 207 or something below 10.' },
    { in: { digits: '4163', target: -14 }, out: ['4*1-6*3', '4-1*6*3'], why: 'The minus belongs to the whole product behind it. Both rows are 4 − 18.' },

  ],
  hidden: [
    { name: 'One digit that is the target', in: { digits: '7', target: 7 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Everything joined', in: { digits: '512', target: 512 }, breaks: 'Code that never joins two digits.', catches: ['Never joins two digits'] },
    { name: 'Only zeros', in: { digits: '000', target: 0 }, breaks: 'Code that allows numbers that begin with 0.', catches: ['Allows numbers that begin with 0'] },
    { name: 'A product behind a minus', in: { digits: '926', target: -3 }, breaks: 'Code that works from left to right, whatever the sign.', catches: ['Works from left to right, whatever the sign', 'Loses the minus when a times follows'] },
    { name: 'A minus, a product and then a plus', in: { digits: '1239', target: 4 }, breaks: 'Code that loses the minus when a times follows.', catches: ['Works from left to right, whatever the sign', 'Loses the minus when a times follows'] },
    { name: 'A factor 0 wipes out a product', in: { digits: '2053', target: 3 }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'A zero in front of a digit', in: { digits: '3051', target: 8 }, breaks: 'Code that allows numbers that begin with 0.', catches: ['Allows numbers that begin with 0'] },
    { name: 'The largest target', in: { digits: '1000', target: 1000 }, breaks: 'Code that never joins two digits.', catches: ['Never joins two digits'] },
    { name: 'The smallest target', in: { digits: '11001', target: -1000 }, breaks: 'Code that never joins two digits.', catches: ['Never joins two digits'] },
    { name: 'All digits, target 100', in: { digits: '123456789', target: 100 }, breaks: 'Code that works from left to right, whatever the sign.', catches: ['Works from left to right, whatever the sign', 'Never joins two digits', 'Loses the minus when a times follows'] },
  ],
  same: 'any order',
  random: (r) => {
    const digits = r.word(r.int(1, 4), '1234567890123456789')
    let state = start(digits)
    for (let i = 1; i < digits.length; i++) state = r.pick(choices(digits, i, state))
    const value = state.before + state.factor * state.number
    return { digits, target: r.chance(0.8) && Math.abs(value) <= 1000 ? value : r.int(-20, 60) }
  },
  worst: (n) => ({ digits: '987654321'.repeat(Math.ceil(n / 9)).slice(0, n), target: 100 }),
  approaches: [{ code: { js: `
function ticketRows(digits, target) {
  const n = digits.length, found = [], row = [];
  const rest = Array.from({ length: n + 1 }, (_, i) => Number(digits.slice(i)));

  function inReach(i, before, factor, number) {
    const term = factor * number;
    if (i === n) return before + term === target;
    const far = Math.max(Math.abs(factor), 1) * (number * 10 ** (n - i) + rest[i]);
    if (term < 0) return before - far <= target && target <= before + rest[i];
    return before - rest[i] <= target && target <= before + far;
  }

  function go(sign, i, before, factor, number) {
    if (!inReach(i, before, factor, number)) return;    //@ cut
    row.push(sign + digits[i - 1]);                     //@ enter
    if (i === n) {
      found.push(row.join(''));                         //@ found
    } else {
      const digit = Number(digits[i]), done = before + factor * number;
      go('+', i + 1, done, 1, digit);
      go('-', i + 1, done, -1, digit);
      go('*', i + 1, before, factor * number, digit);
      if (number) go('', i + 1, before, factor, number * 10 + digit);
    }
    row.pop();
  }

  go('', 1, 0, 1, Number(digits[0]));                   //@ begin
  return found;                                         //@ end
}
` } }],
}
