// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory', 'numbers'],
  call: {
    name: 'waysIntoPens',
    takes: { sheep: { type: 'int', label: 'Sheep', min: 1, max: 1000000, most: 16 } },
    gives: 'long',
  },
  examples: [
    { in: { sheep: 9 }, out: 7, why: '1 1 7, 1 2 6, 1 3 5, 1 4 4, 2 2 5, 2 3 4 and 3 3 3.' },
    { in: { sheep: 6 }, out: 3, why: '1 1 4, 1 2 3 and 2 2 2.' },
    { in: { sheep: 2 }, out: 0, why: 'One of the three pens would stay empty.' },
  ],
  hidden: [
    { name: 'Just enough', in: { sheep: 3 }, breaks: 'Dividing the number of orders by six. There is 1 order, and 1 / 6 rounded down is 0.', catches: ['Divides the orders by six', 'Wants three different sizes'] },
    { name: 'One sheep', in: { sheep: 1 }, breaks: 'A count that begins with an empty pen: 0, 0 and 1. Every pen needs a sheep.' },
    { name: 'Five sheep', in: { sheep: 5 }, breaks: 'Counting 1, 1, 3 and 1, 3, 1 and 3, 1, 1 as three ways. They are one.', catches: ['Counts every order of the pens'] },
    { name: 'Eight sheep', in: { sheep: 8 }, breaks: 'Letting the middle pen grow beyond half of what is left. 1, 5, 2 is 1, 2, 5 once more.', catches: ['Lets the middle pen be larger than the last', 'Divides the orders by six'] },
    { name: 'Three equal pens', in: { sheep: 12 }, breaks: 'Stopping before the smallest pen holds a third. Then 4, 4, 4 is missing.', catches: ['Stops just before equal pens', 'Puts a single sheep into the smallest pen'] },
    { name: 'An odd rest', in: { sheep: 14 }, breaks: 'Leaving out ways in which two pens are equal, such as 4, 5, 5 and 2, 6, 6.', catches: ['Wants three different sizes'] },
    { name: '3,001 sheep', size: 3001, make: (r, n) => ({ sheep: n }), breaks: 'Any of the small slips at the ends of the two ranges, added up over a thousand sizes of the smallest pen.', catches: ['Lets the middle pen be larger than the last', 'Counts every order of the pens'] },
    { name: 'Largest size', size: 1000000, make: 'worst', breaks: 'Trying each size of the middle pen. That makes 83 billion steps.', catches: ['pen-by-pen', 'Divides the orders by six'] },
    { name: 'Almost the largest size', size: 999999, make: (r, n) => ({ sheep: n }), breaks: 'Forgetting the three equal pens, here with 333,333 sheep each.', catches: ['pen-by-pen', 'Stops just before equal pens'] },
  ],
  random: (r, n = r.int(1, 16)) => ({ sheep: n }),
  worst: (n) => ({ sheep: n }),
  approaches: [{ code: { js: `
function waysIntoPens(sheep) {
  const orders = ((sheep - 1) * (sheep - 2)) / 2;  //@ orders
  const pairs = Math.floor((sheep - 1) / 2);       //@ pairs
  const same = sheep % 3 === 0 ? 1 : 0;            //@ same
  return (orders + 3 * pairs + 2 * same) / 6;      //@ end
}
` } }],
}
