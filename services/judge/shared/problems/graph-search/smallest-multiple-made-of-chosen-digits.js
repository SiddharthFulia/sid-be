// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['number-theory', 'shortest-paths'],
  call: {
    name: 'smallestMultiple',
    takes: {
      m: { type: 'int', label: 'Multiple of', min: 1, max: 100000, most: 10 },
      digits: { type: 'int[]', label: 'Digits that are left', min: 0, max: 9, least: 1, upTo: 10, most: 5 },
    },
    gives: 'string',
    valid: ({ digits }) => (new Set(digits).size < digits.length ? 'Each digit may be there only once.' : undefined),
  },
  examples: [
    { in: { m: 7, digits: [6, 0, 4] }, out: '406', why: '406 is 58 times 7. None of the smaller numbers 4, 6, 40, 44, 46, 60, 64, 66, 400 and 404 is a multiple of 7. The 0 does not count, as the number has to be positive.' },
    { in: { m: 10, digits: [5, 1, 2] }, out: '', why: 'Every multiple of 10 ends with a 0, and this stencil is lost.' },
    { in: { m: 9, digits: [1] }, out: '111111111', why: 'The sum of the digits has to be a multiple of 9, so it takes nine ones.' },
  ],
  hidden: [
    { name: 'Only a zero is left', in: { m: 1, digits: [0] }, breaks: 'Returning “0”. It is a multiple of everything, but it is not positive.', catches: ['Begins with a 0'] },
    { name: 'One digit does it', in: { m: 4, digits: [8] }, breaks: 'Writing at least two digits. 8 is a multiple of 4 as it stands.' },
    { name: 'The digits stand backwards', in: { m: 3, digits: [9, 6, 3] }, breaks: 'Taking the digits in the order of the list. All three are multiples of 3, and the smallest one is asked for.', catches: ['Takes the digits in the order of the list'] },
    { name: 'The same digit again and again', in: { m: 11, digits: [7, 0] }, breaks: 'Using each stencil only once. 70 is no multiple of 11, but 77 is.', catches: ['Uses each digit only once'] },
    { name: 'Odd digits, even number', in: { m: 6, digits: [1, 3, 5, 7, 9] }, breaks: 'Searching for ever. A multiple of 6 ends with an even digit, so there is none.' },
    { name: 'Longer than sixteen digits', in: { m: 23, digits: [3] }, breaks: 'Keeping the number itself. The answer has 22 digits, and a usual number type is no longer exact there.', catches: ['Works with the whole number'] },
    { name: 'Too long for 64 bits', in: { m: 49, digits: [1] }, breaks: 'Keeping the number in 64 bits. They hold 19 digits, and the answer has 42.', catches: ['Works with the whole number'] },
    { name: 'The deep way finds a longer one', in: { m: 28, digits: [2, 5] }, breaks: 'Going on with the newest number first. It finds 55,552, which is a multiple of 28 as well, but 252 is smaller.', catches: ['Goes on with the newest number'] },
    { name: 'The zero in the middle', in: { m: 101, digits: [1, 0] }, breaks: 'Leaving out the 0 completely. It may not stand in front, but 101 needs it in the middle.', catches: ['Begins with a 0'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Trying one multiple after the other. Only few of them have nothing but allowed digits.' },
    { name: 'Largest number, one digit is missing', size: 100000, make: (r, n) => ({ m: 10 * Math.max(1, Math.floor(n / 10)), digits: [9, 8, 7, 6, 5, 4, 3, 2, 1] }), want: () => '', breaks: 'Waiting for an answer that does not exist. All multiples of 100,000 end with a 0, and it is not allowed.' },
    { name: 'Largest number, zero and one', size: 100000, make: (r, n) => ({ m: 10 ** Math.floor(Math.log10(n)), digits: [1, 0] }), want: ({ m }) => String(m), breaks: 'Letting the search begin with a 0. Then the very first number is a hit, but the answer is 100,000 itself.', catches: ['Begins with a 0'] },
    { name: 'Only ones, nearly 100,000 of them', size: 99989, make: 'worst', want: ({ m }) => '1'.repeat(m - 1), breaks: 'Going through all remainders once for each digit of the answer. It has 99,988 digits, so that is billions of looks.', catches: ['one-round-per-digit', 'Works with the whole number'] },
    { name: 'A large prime and all digits', size: 99991, make: (r, n) => ({ m: n, digits: r.shuffle(range(0, 10)) }), want: ({ m }) => String(m), breaks: 'Using each stencil only once. All ten digits are there, so the answer is `m` itself, and 99,991 has the 9 four times.', catches: ['Begins with a 0', 'Uses each digit only once'] },
  ],
  random(r, n) {
    if (n) return { m: r.int(Math.max(1, n >> 1), n), digits: r.shuffle(range(0, 10)).slice(0, r.int(4, 6)) }
    return { m: r.int(1, 10), digits: r.shuffle(range(0, 10)).slice(0, r.pick([1, 2, 2, 3, 3, 4])) }
  },
  worst(n) {
    const steps = (m) => { let rest = 10 % m, k = 1; while (rest !== 1 && k < m) { rest = (rest * 10) % m; k++ } return k }
    for (let m = n; m > 7; m--) if (m % 2 && m % 3 && m % 5 && steps(m) === m - 1) return { m, digits: [1] }
    return { m: 7, digits: [1] }
  },
  approaches: [{ code: { js: `
function smallestMultiple(m, digits) {
  const allowed = [...digits].sort((a, b) => a - b), unknown = -2;
  const cameFrom = new Int32Array(m).fill(unknown), digit = new Int32Array(m), queue = [];

  function reach(rest, before, d) {
    if (cameFrom[rest] !== unknown) return;
    cameFrom[rest] = before;                     //@ new
    digit[rest] = d;                             //@ new
    queue.push(rest);                            //@ new
  }

  for (const d of allowed) {
    if (d > 0) reach(d % m, -1, d);              //@ first
  }
  for (let i = 0; i < queue.length && cameFrom[0] === unknown; i++) {
    for (const d of allowed) reach((10 * queue[i] + d) % m, queue[i], d);    //@ take
  }
  if (cameFrom[0] === unknown) return '';        //@ none
  const text = [];
  for (let rest = 0; rest !== -1; rest = cameFrom[rest]) text.push(digit[rest]);    //@ back
  return text.reverse().join('');
}
` } }],
}
