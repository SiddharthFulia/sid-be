// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-grids', 'dp-advanced'],
  call: {
    name: 'waysHome',
    takes: { squares: { type: 'int', label: 'Squares to go', min: 0, max: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { squares: 7 }, out: 63, why: 'After a first throw of 1, 2, 3, 4, 5 or 6 there are 32, 16, 8, 4, 2 and 1 ways to go on. That makes 63. No single throw takes you home.' },
    { in: { squares: 4 }, out: 8, why: 'The throws can be 1 1 1 1, 1 1 2, 1 2 1, 2 1 1, 2 2, 1 3, 3 1 or just 4. A 5 or a 6 would lead past home.' },
  ],
  hidden: [
    { name: 'Already home', in: { squares: 0 }, breaks: 'Answering 0 because there is nothing to throw. The empty row of throws is a way, and all other numbers grow out of this 1.', catches: ['Says 0 ways when already home'] },
    { name: 'One square', in: { squares: 1 }, breaks: 'Counting throws that go past home. A 2 to a 6 is too much here, only the 1 fits.', catches: ['Counts throws that go past home'] },
    { name: 'One throw is enough', in: { squares: 6 }, breaks: 'A loop over the throws that ends at 5. The single 6 is one of the 32 ways.', catches: ['Forgets the 6'] },
    { name: 'Two throws are needed', in: { squares: 8 }, breaks: 'Doubling the number for each square. That is right up to 6, and here it gives 128 instead of 125.', catches: ['Doubles it for each square', 'Counts each group of throws once'] },
    { name: 'Twenty squares', in: { squares: 20 }, breaks: 'Small mistakes that grow with the distance, such as a window of seven numbers.', catches: ['Forgets the 6', 'Counts throws that go past home'] },
    { name: 'The first remainder', make: () => ({ squares: 32 }), want: () => 721441089, breaks: 'Forgetting the remainder. 1,721,441,096 ways are more than 1,000,000,007.', catches: ['every-throw'] },
    { name: 'Forty-three squares', make: () => ({ squares: 43 }), want: () => 926363400, breaks: 'Taking a number out of a sum of remainders without a look at the sign. Here the sum falls below zero for the first time.', catches: ['every-throw', 'Lets the remainder fall below zero'] },
    { name: 'Sixty squares', make: () => ({ squares: 60 }), want: () => 661099778, breaks: 'Dividing only at the end in JavaScript. The count has 18 digits, and a number there is exact up to 15 or 16.', catches: ['every-throw'] },

    { name: 'Half the largest distance', make: () => ({ squares: 100000 }), want: () => 797925478, breaks: 'Working with the full count. It has almost 30,000 digits here.', catches: ['every-throw'] },
    { name: 'The largest distance', size: 200000, make: 'worst', breaks: 'Asking on from throw to throw. Even if every answer is kept, such questions nest up to 200,000 deep.', catches: ['every-throw'] },
  ],
  random: (r, n = null) => ({ squares: n ?? r.int(0, 8) }),
  worst: (n) => ({ squares: n }),
  approaches: [{ code: { js: `
function waysHome(squares) {
  const divisor = 1000000007, ways = [1];              //@ begin
  let window = 1;                                      //@ begin
  for (let left = 1; left <= squares; left++) {
    ways.push(window);                                 //@ write
    window += ways[left];                              //@ in
    if (left >= 6) window += divisor - ways[left - 6];  //@ out
    window %= divisor;
  }
  return ways[squares];                                //@ end
}
` } }],
}
