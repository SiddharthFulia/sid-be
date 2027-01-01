// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['binary-trees', 'arrays'],
  call: {
    name: 'callerAndCalled',
    takes: {
      size: { type: 'long', label: 'Singers', min: 1, max: 1000000000000000, most: 12 },
      place: { type: 'long', label: 'Number of the singer', min: 0, max: 999999999999999, most: 11 },
    },
    gives: 'long[]',
    valid: ({ size, place }) => (place < size ? undefined : `With ${size} ${size === 1 ? 'singer' : 'singers'} the last number is ${size - 1}.`),
  },
  examples: [
    { in: { size: 10, place: 4 }, out: [1, 9, -1], why: 'Singer 1 calls 3 and 4. When it is the turn of singer 4, only singer 9 is left, so there is no second call.' },
    { in: { size: 7, place: 0 }, out: [-1, 1, 2], why: 'Singer 0 begins the chain, so nobody calls this one. The first calls go to 1 and 2.' },
    { in: { size: 12, place: 8 }, out: [3, -1, -1], why: 'Singer 3 calls 7 and 8. By the time singer 8 could call, everybody up to 11 knows already.' },
  ],
  hidden: [
    { name: 'One singer', in: { size: 1, place: 0 }, breaks: 'Naming a caller and calls where there is only one person. All three numbers are -1.', catches: ['Forgets that the list ends', 'Lets the top call itself'] },
    { name: 'Two singers', in: { size: 2, place: 0 }, breaks: 'Looking only whether there is a first call. Singer 1 is the last one, and number 2 does not exist.', catches: ['Takes the second call for granted', 'Forgets that the list ends'] },
    { name: 'A caller with two calls', in: { size: 11, place: 2 }, breaks: 'Halving 2 to find the caller. That gives 1, but singer 2 was called by 0.', catches: ['Halves the number to find the caller', 'Counts as if the first number were 1'] },
    { name: 'The last singer, odd number', in: { size: 8, place: 7 }, breaks: 'Calling numbers beyond the end. Singer 7 would call 15 and 16.', catches: ['Forgets that the list ends'] },
    { name: 'The last singer, even number', in: { size: 9, place: 8 }, breaks: 'Halving 8 to find the caller. The brother 7 would then get another caller than 8.', catches: ['Halves the number to find the caller'] },
    { name: 'The last one who still calls', in: { size: 6, place: 2 }, breaks: 'Asking only whether the first call exists. Singer 5 is there, singer 6 is not.', catches: ['Takes the second call for granted'] },
    { name: 'Numbers beyond 32 bits', size: 50000000000, make: (r, n) => ({ size: n, place: Math.floor(n / 2) - 2 }), breaks: 'Bit operators or 32-bit numbers. The calls go to numbers close to 50 billion.', catches: ['Cuts the numbers to 32 bits', 'go-through-the-calls'] },
    { name: 'The longest chain, near the middle', size: 1000000000000000, make: (r, n) => ({ size: n, place: Math.ceil(n / 2) - 1 }), breaks: 'Making all calls one after the other. There are 500 trillion before this singer.', catches: ['Cuts the numbers to 32 bits', 'go-through-the-calls'] },
    { name: 'The longest chain, the last singer', size: 1000000000000000, make: (r, n) => ({ size: n, place: n - 1 }), want: ({ size }) => [Math.floor((size - 2) / 2), -1, -1], breaks: 'Going through the chain until the last singer is reached. That would take days.', catches: ['Cuts the numbers to 32 bits', 'go-through-the-calls'] },
  ],
  random(r, n = r.int(1, 12)) { return { size: n, place: r.int(0, n - 1) } },
  worst: (n) => ({ size: n, place: n - 1 }),
  approaches: [{ code: { js: `
function callerAndCalled(size, place) {
  const left = 2 * place + 1;                            //@ left
  const right = 2 * place + 2;                           //@ right
  let parent = -1;                                       //@ top
  if (place > 0) parent = Math.floor((place - 1) / 2);   //@ above
  return [parent, left < size ? left : -1, right < size ? right : -1];   //@ end
}
` } }],
}
