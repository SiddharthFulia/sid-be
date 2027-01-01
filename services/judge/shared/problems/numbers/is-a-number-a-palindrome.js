// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'doesItWin',
    takes: { ticket: { type: 'long', label: 'Ticket', min: 0, max: 1000000000000000, most: 9999 } },
    gives: 'bool',
  },
  examples: [
    { in: { ticket: 747 }, out: true, why: 'From behind it is 747 again. The 4 stands alone in the middle, and that is fine.' },
    { in: { ticket: 4774 }, out: true, why: 'Here all four digits have a partner: 4 and 4 outside, 7 and 7 inside.' },
    { in: { ticket: 8358 }, out: false, why: 'From behind it is 8538. Equal ends are not enough.' },
    { in: { ticket: 10 }, out: false, why: 'From behind it reads 01, and that is not how 10 is written.' },
  ],
  cases: [
    { name: 'Zero', in: { ticket: 0 } },
    { name: 'A single digit', in: { ticket: 6 } },
    { name: 'Two equal digits', in: { ticket: 33 } },
    { name: 'A mirror with a zero behind it', in: { ticket: 1210 } },
    { name: 'Zeros inside', in: { ticket: 90009 } },
    { name: '15 digits, wins', in: { ticket: 123456787654321 } },
    { name: '14 digits, wins', in: { ticket: 40719222291704 } },
    { name: '15 digits, one is wrong', in: { ticket: 123456887654321 } },
    { name: '14 digits, the middle is wrong', in: { ticket: 40719223291704 } },
    { name: 'The largest ticket', in: { ticket: 1000000000000000 } },
  ],
  large: [1000000, 1000000000000000],
  random(r, n) {
    const d = n ? String(n).length - 1 : r.int(1, 4), cells = r.ints(d, 0, 9)
    cells[0] = r.int(1, 9)
    if (r.chance(0.6)) for (let i = 0; i < d; i++) cells[d - 1 - i] = cells[i]
    return { ticket: Number(cells.join('')) }
  },
  worst: (n) => ({ ticket: n - 1 }),
  approaches: [{ code: { js: `
function doesItWin(ticket) {
  if (ticket % 10 === 0) return ticket === 0;   //@ zero
  let front = ticket, back = 0;              //@ begin
  while (front > back) {                     //@ more
    back = back * 10 + (front % 10);         //@ move
    front = Math.floor(front / 10);          //@ move
  }
  return front === back || front === Math.floor(back / 10);   //@ compare
}
` } }],
}
