// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'safeSettings',
    takes: { n: { type: 'long', label: 'Last number n', min: 0, max: 1000000000000000, most: 40 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 22 }, out: 13, why: '0, 1, 2, 4, 5, 8, 9, 10, 16, 17, 18, 20 and 21. The last number, 22, is 10110 and has two ones side by side.' },
    { in: { n: 5 }, out: 5, why: 'Of 0 to 5 only the 3 falls out. It is 11 in base two.' },
    { in: { n: 16 }, out: 9, why: '0, 1, 2, 4, 5, 8, 9, 10 and 16. The numbers from 11 to 15 all have two ones that touch.' },
    { in: { n: 0 }, out: 1, why: 'Only the number 0, with all heaters off.' },
  ],
  hidden: [
    { name: 'One heater', in: { n: 1 }, breaks: 'Code that leaves out n itself.', catches: ['Leaves out n itself'] },
    { name: 'The first number that is not safe', in: { n: 3 }, breaks: 'Code that goes on along n behind two ones.', catches: ['Goes on along n behind two ones'] },
    { name: 'Two ones at the front', in: { n: 12 }, breaks: 'Code that cuts the row into pairs and looks only inside them.', catches: ['Goes on along n behind two ones', 'Cuts the row into pairs and looks only inside them'] },
    { name: 'Two ones at the end', in: { n: 19 }, breaks: 'Code that counts all safe rows with as many digits as n.', catches: ['Goes on along n behind two ones', 'Cuts the row into pairs and looks only inside them', 'Counts all safe rows with as many digits as n'] },
    { name: 'Every other heater on', in: { n: 682 }, breaks: 'Code that leaves out n itself, or that cuts the row into pairs and looks only inside them.', catches: ['Leaves out n itself', 'Cuts the row into pairs and looks only inside them'] },
    { name: 'All heaters on', in: { n: 255 }, breaks: 'Code that goes on along n behind two ones, or that cuts the row into pairs and looks only inside them.', catches: ['Goes on along n behind two ones', 'Cuts the row into pairs and looks only inside them'] },
    { name: 'A single one at the front', in: { n: 1024 }, breaks: 'Code that counts all safe rows with as many digits as n, or that leaves out n itself.', catches: ['Leaves out n itself', 'Cuts the row into pairs and looks only inside them', 'Counts all safe rows with as many digits as n'] },
    { name: 'Two ones far behind the front', in: { n: 1100 }, breaks: 'Code that counts all safe rows with as many digits as n, or that goes on along n behind two ones.', catches: ['Goes on along n behind two ones', 'Cuts the row into pairs and looks only inside them', 'Counts all safe rows with as many digits as n'] },
    { name: 'A million', in: { n: 1000000 }, breaks: 'Code that goes on along n behind two ones, or that cuts the row into pairs and looks only inside them.', catches: ['Goes on along n behind two ones', 'Cuts the row into pairs and looks only inside them'] },
    { name: 'Random, size 1,000,000,000,000,000', size: 1000000000000000, make: 'random', breaks: 'Ways that are right but too slow. “Test every number” runs out of time here.', catches: ['test-every-number', 'Goes on along n behind two ones', 'Leaves out n itself', 'Cuts the row into pairs and looks only inside them', 'Counts all safe rows with as many digits as n'] },
    { name: 'Hardest, size 1,000,000,000,000,000', size: 1000000000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Test every number” runs out of time here.', catches: ['test-every-number', 'Goes on along n behind two ones', 'Leaves out n itself', 'Cuts the row into pairs and looks only inside them'] },
  ],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.6), n) : r.int(0, r.pick([12, 40])) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function safeSettings(n) {
  const digits = n.toString(2);
  const rows = [1, 2];                           //@ two
  while (rows.length < digits.length) {
    rows.push(rows.at(-1) + rows.at(-2));        //@ sum
  }
  let count = 0;
  for (let i = 0; i < digits.length; i++) {
    if (digits[i] === '0') continue;             //@ zero
    count += rows[digits.length - 1 - i];        //@ add
    if (digits[i - 1] === '1') return count;     //@ stop
  }
  return count + 1;                              //@ last
}
` } }],
}
