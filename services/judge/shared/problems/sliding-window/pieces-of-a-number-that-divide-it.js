// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'countPrizes',
    takes: {
      ticket: { type: 'string', label: 'Number of the ticket', letters: '0-9', lettersSay: 'only digits from 0 to 9', least: 1, upTo: 15, most: 10 },
      k: { type: 'int', label: 'Digits in a piece k', min: 1, max: 15, most: 10 },
    },
    gives: 'int',
    valid: ({ ticket, k }) => (ticket[0] === '0' ? 'Number of the ticket: the first digit is not 0.' : k > ticket.length ? `Digits in a piece k: this ticket has only ${ticket.length} ${ticket.length === 1 ? 'digit' : 'digits'}.` : undefined),
  },
  examples: [
    { in: { ticket: '20310020', k: 2 }, out: 4, why: 'The pieces are 20, 03, 31, 10, 00, 02 and 20. The ticket can be divided by 20, by 10 and by 2, and 20 counts twice. 3 and 31 leave a remainder, and 00 brings nothing.' },
    { in: { ticket: '636', k: 1 }, out: 3, why: '636 = 6 · 106 = 3 · 212. All three digits divide it.' },
    { in: { ticket: '9174', k: 4 }, out: 1, why: 'The only piece with four digits is the ticket itself, and every number divides itself.' },
  ],
  hidden: [
    { name: 'One digit', in: { ticket: '7', k: 1 }, breaks: 'A loop that ends before the last piece. Here the first piece is the last one, and 7 divides 7.', catches: ['Leaves out the last piece'] },
    { name: 'The whole ticket', in: { ticket: '52', k: 2 }, breaks: 'Counting shorter pieces as well. Only 52 has two digits, although 2 is a divisor too.', catches: ['Counts shorter pieces too', 'Leaves out the last piece'] },
    { name: 'Zeros inside', in: { ticket: '1004', k: 1 }, breaks: 'Dividing by 0. In Python, Java and C++ that ends the program, and in JavaScript it gives no usable result.', catches: ['Gives a prize for 0'] },
    { name: 'A zero in front', in: { ticket: '6048', k: 2 }, breaks: 'Skipping a piece because it begins with 0. 04 is the number 4, and 6,048 is 4 · 1,512.', catches: ['Skips pieces with a zero in front'] },
    { name: 'Two zeros in front', in: { ticket: '9009', k: 3 }, breaks: 'Skipping every piece with a zero in front. 009 is the number 9, and 9,009 is 9 · 1,001.', catches: ['Skips pieces with a zero in front'] },
    { name: 'Five times the same', in: { ticket: '44444', k: 1 }, breaks: 'Collecting the pieces in a set. The 4 stands at five places, and each of them brings a prize.', catches: ['Counts equal pieces once'] },
    { name: 'Across the cut', in: { ticket: '1248', k: 2 }, breaks: 'Moving on by two digits. 12 and 48 are found that way, but 24 is missed.', catches: ['Cuts into blocks'] },
    { name: 'No prize at all', in: { ticket: '9787', k: 2 }, breaks: 'Starting the count at 1, because every number divides itself. The ticket itself is no piece here.' },
    { name: 'The longest ticket', in: { ticket: '999999999999999', k: 15 }, breaks: 'Keeping the ticket or a piece in 32 bits. Both have 15 digits here.', catches: ['Leaves out the last piece'] },
    { name: 'Fifteen digits, pieces of nine', in: { ticket: '400000400000000', k: 9 }, breaks: 'Keeping the ticket in 32 bits. All seven pieces divide it, and five of them have zeros in front.', catches: ['Skips pieces with a zero in front', 'Cuts into blocks'] },
    { name: 'A one and many zeros', in: { ticket: '100000000000000', k: 3 }, breaks: 'Giving a prize for 000. Only the very first piece, 100, is more than 0.', catches: ['Gives a prize for 0'] },
  ],
  random: (r, n = r.int(1, 8)) => { const size = Math.min(n, 15), digits = r.list(size, (i) => (i ? r.pick([0, 0, 1, 2, 2, 3, 4, 5, 6, 8]) : r.int(1, 9))); return { ticket: digits.join(''), k: r.int(1, Math.min(size, 3)) } },
  approaches: [{ code: { js: `
function countPrizes(ticket, k) {
  const whole = Number(ticket), power = 10 ** (k - 1);   //@ begin
  let piece = 0, prizes = 0;                         //@ begin
  for (let i = 0; i < ticket.length; i++) {
    piece = (piece % power) * 10 + Number(ticket[i]);  //@ come
    if (i >= k - 1) {
      if (piece > 0 && whole % piece === 0) {        //@ check
        prizes++;                                    //@ prize
      }
    }
  }
  return prizes;                                     //@ end
}
` } }],
}
