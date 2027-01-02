// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['geometry', 'binary-search'],
  call: {
    name: 'monthsUntilCheaper',
    takes: {
      repair: { type: 'long', label: 'Repair', min: 0, max: 1000000000000, most: 60 },
      oldMonth: { type: 'long', label: 'Old one, each month', min: 0, max: 1000000000, most: 20 },
      price: { type: 'long', label: 'Price of the new one', min: 0, max: 1000000000000, most: 60 },
      newMonth: { type: 'long', label: 'New one, each month', min: 0, max: 1000000000, most: 20 },
    },
    gives: 'long',
  },
  examples: [
    { in: { repair: 3, oldMonth: 9, price: 21, newMonth: 5 }, out: 5, why: 'After 4 months the old one has cost 3 + 36 = 39 and the new one 21 + 20 = 41. After 5 months it is 48 and 46.' },
    { in: { repair: 0, oldMonth: 7, price: 12, newMonth: 4 }, out: 5, why: 'After 4 months both have cost 28. Only one month later the new one is cheaper.' },
    { in: { repair: 5, oldMonth: 4, price: 8, newMonth: 4 }, out: -1, why: 'The new one is always 3 euros behind.' },
  ],
  hidden: [
    { name: 'Equal at first', in: { repair: 6, oldMonth: 9, price: 6, newMonth: 2 }, breaks: 'Returning 0 when both cost the same on the first day. The new one is cheaper only after a month.', catches: ['Is content with a tie'] },
    { name: 'The same twice', in: { repair: 4, oldMonth: 3, price: 4, newMonth: 3 }, breaks: 'Dividing by the savings although there are none. Nothing ever changes here.' },
    { name: 'A tie after seven months', in: { repair: 2, oldMonth: 10, price: 37, newMonth: 5 }, breaks: 'Rounding up. 35 euros at 5 a month are exactly 7 months, and then both have cost 72.', catches: ['Is content with a tie'] },
    { name: 'Cheap to buy, dear to run', in: { repair: 30, oldMonth: 2, price: 10, newMonth: 8 }, breaks: 'Returning -1 as soon as the new one costs more each month. On the first day it is the cheaper one.', catches: ['Looks at the monthly costs first'] },
    { name: 'The old one runs for nothing', in: { repair: 9, oldMonth: 0, price: 2, newMonth: 7 }, breaks: 'Forgetting the first day. Later the old one wins, but at the beginning the new one is 7 euros cheaper.', catches: ['Looks at the monthly costs first'] },
    { name: 'Cheaper in every way', in: { repair: 30, oldMonth: 8, price: 11, newMonth: 2 }, breaks: 'Dividing a negative gap. The answer is 0 and no month before the beginning.', catches: ['Divides a negative gap as well'] },
    { name: 'Dearer in every way', in: { repair: 1, oldMonth: 3, price: 9, newMonth: 5 }, breaks: 'Dividing by a negative number. The gap grows from month to month.', catches: ['Divides although the gap grows'] },
    { name: 'Nothing costs anything', in: { repair: 0, oldMonth: 1, price: 0, newMonth: 0 }, breaks: 'Zeros taken for missing values. After one month the old one has cost 1 and the new one still 0.', catches: ['Is content with a tie'] },
    { name: 'Some thousand months', size: 20000, make: (r, n) => ({ repair: 100, oldMonth: 53, price: 3 * n + 101, newMonth: 50 }), breaks: 'A slip by one that small numbers hide. This gap is no multiple of the savings.' },
    { name: 'A tie far away', size: 1000000, make: (r, n) => ({ repair: 0, oldMonth: 11, price: 7 * Math.floor(n / 7) * 1000000, newMonth: 4 }), breaks: 'Counting month by month, or a 32-bit number. The tie comes after more than 142 billion months.', catches: ['month-by-month', 'Cuts to 32 bits', 'Is content with a tie'] },
    { name: 'The longest wait', size: 1000000, make: 'worst', breaks: 'Multiplying the months by the monthly costs. That goes beyond 64 bits.', catches: ['month-by-month', 'Cuts to 32 bits'] },
    { name: 'Far cheaper from the start', size: 1000000, make: (r, n) => ({ repair: n * 1000000, oldMonth: 1000, price: 5, newMonth: 1 }), breaks: 'A gap below zero that is divided, or cut to 32 bits, where it even changes its sign.', catches: ['Divides a negative gap as well', 'Cuts to 32 bits'] },
    { name: 'The longest road to never', size: 1000000, make: (r, n) => ({ repair: n * 1000000, oldMonth: 999999999, price: n * 1000000, newMonth: 1000000000 }), breaks: 'Looking month by month without an end, because the new one never catches up.' },
  ],
  random: (r) => {
    const [low, high] = [r.int(0, 20), r.int(0, 30)].sort((a, b) => a - b), [less, more] = [r.int(0, 10), r.int(0, 10)].sort((a, b) => a - b)
    const dearer = r.chance(0.7), saves = r.chance(0.7)
    return { repair: dearer ? low : high, oldMonth: saves ? more : less, price: dearer ? high : low, newMonth: saves ? less : more }
  },
  worst: (n) => ({ repair: 0, oldMonth: 1000000000, price: n * 1000000, newMonth: 999999999 }),
  approaches: [{ code: { js: `
function monthsUntilCheaper(repair, oldMonth, price, newMonth) {
  const behind = price - repair;                   //@ gap
  if (behind < 0) return 0;                        //@ start
  const saved = oldMonth - newMonth;               //@ saved
  if (saved <= 0) return -1;                       //@ never
  return Math.floor(behind / saved) + 1;           //@ end
}
` } }],
}
