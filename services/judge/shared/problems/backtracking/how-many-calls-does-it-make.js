// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-sequences'],
  call: {
    name: 'countCalls',
    takes: { n: { type: 'int', label: 'n of the first call', min: 0, max: 75, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 4 }, out: 9, why: 'The call for 4 makes one for 3 and one for 2. The one for 3 leads to 5 calls in all, the one for 2 to 3 calls. With the first call that is 1 + 5 + 3 = 9.' },
    { in: { n: 6 }, out: 25, why: '1 for the first call, 15 that begin with n = 5, and 9 that begin with n = 4.' },
    { in: { n: 7 }, out: 41, why: '13 of the calls get a 1 and 8 get a 0. These 21 return at once, the other 20 call the function two times each.' },
  ],
  hidden: [
    { name: 'Nothing to add', in: { n: 0 }, breaks: 'Returning 0. The result of the function is 0, but it had to be called for that, so there is one call.', catches: ['Counts no call for 0'] },
    { name: 'The other small one', in: { n: 1 }, breaks: 'Counting only the calls that the function makes itself. For n = 1 it makes none, but it was called once.' },
    { name: 'The first one that calls itself', in: { n: 2 }, breaks: 'Forgetting a call that returns 0. Three calls are made: for 2, for 1 and for 0.', catches: ['Counts no call for 0', 'Counts only the calls that end at once'] },
    { name: 'Three', in: { n: 3 }, breaks: 'Believing that the calls double with each n. There are 5 and not 7, because one of the two calls is a step shorter.', catches: ['Doubles with each n'] },
    { name: 'Twelve', in: { n: 12 }, breaks: 'Counting each n only once. That would be 23 calls, but the small ones are made again and again: 1 alone is asked 144 times.', catches: ['Counts as if the results were kept', 'Doubles with each n'] },
    { name: 'Twenty-five', in: { n: 25 }, breaks: 'Keeping a list of all calls. 242,785 would still fit, a few steps further they would not.', catches: ['Counts only the calls that end at once'] },
    { name: 'Fifty', make: () => ({ n: 50 }), want: () => 40730022147, breaks: 'Making the calls in order to count them. 41 billion take far too long in every language, and 32 bits are too few for the count.', catches: ['make-the-calls', 'Keeps the count in 32 bits'] },
    { name: 'Sixty', make: () => ({ n: 60 }), want: () => 5009461563921, breaks: 'A count in 32 bits. It starts again below zero, and nobody is told.', catches: ['make-the-calls', 'Keeps the count in 32 bits'] },
    { name: 'Seventy-two', make: () => ({ n: 72 }), want: () => 1613031066098785, breaks: 'A formula with the root of 5. Its digits are no longer exact here, and the last one of the result is wrong.', catches: ['make-the-calls', 'Cuts off the formula with the root'] },
    { name: 'Seventy-four', make: () => ({ n: 74 }), want: () => 4222970155956099, breaks: 'Rounding at the end. What was lost in the steps before does not come back.', catches: ['make-the-calls', 'Cuts off the formula with the root'] },
    { name: 'The largest n', make: () => ({ n: 75 }), want: () => 6832909245813413, breaks: 'Everything that is not exact to the last of 16 digits.', catches: ['make-the-calls', 'Keeps the count in 32 bits', 'Cuts off the formula with the root'] },
  ],
  random: (r) => ({ n: r.int(0, 7) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function countCalls(n) {
  let before = 1, now = 1;                                //@ begin
  for (let i = 2; i <= n; i++) {
    [before, now] = [now, 1 + now + before];              //@ step
  }
  return now;                                             //@ end
}
` } }],
}
