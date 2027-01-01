// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'viewersOn',
    takes: { day: { type: 'int', label: 'Day', min: 0, max: 60, most: 6 } },
    gives: 'long',
  },
  examples: [
    { in: { day: 5 }, out: 7, why: 'The days 0 to 5 bring 0, 1, 1, 2, 4 and 7 viewers. The 7 is 1 + 2 + 4.' },
    { in: { day: 2 }, out: 1, why: 'Days 0, 1 and 2 are given. There is nothing to add up yet.' },
    { in: { day: 6 }, out: 13, why: 'One day later the 1 is no longer among the last three, and the 7 has come in: 2 + 4 + 7 = 13.' },
  ],
  hidden: [
    { name: 'Day 0', in: { day: 0 }, breaks: 'Code that answers 1 for all three days at the start. Day 0 brings nobody.', catches: ['Answers 1 for each day at the start'] },
    { name: 'Day 1', in: { day: 1 }, breaks: 'Counting the days from 1. The list begins with day 0, so day 1 is its second number, a 1.', catches: ['Counts the days from 1'] },
    { name: 'The first sum', in: { day: 3 }, breaks: 'Moving a number on before it is added up. Then 1 + 1 + 1 comes out instead of 0 + 1 + 1.', catches: ['Moves the numbers on too early'] },
    { name: 'The second sum', in: { day: 4 }, breaks: 'Adding only two numbers. For day 3 that gives the right 2, because day 0 adds nothing. Here 3 comes out and not 4.', catches: ['Adds only the two days before'] },
    { name: 'Day 20', in: { day: 20 }, breaks: 'Small slips that grow: whoever adds only two days each time gets 6,765 here and not 66,012.', catches: ['Adds only the two days before', 'Moves the numbers on too early', 'Counts the days from 1'] },
    { name: 'Day 37', make: () => ({ day: 37 }), want: () => 2082876103, breaks: 'Asking for the three days before again and again. Day 37 takes more than 4 billion calls that way.', catches: ['ask-again'] },
    { name: 'Day 38', make: () => ({ day: 38 }), want: () => 3831006429, breaks: 'Adding up in 32 bits. Day 37 still fits, this is the first day that does not.', catches: ['ask-again', 'Adds up in 32 bits'] },
    { name: 'The last day', make: () => ({ day: 60 }), want: () => 2544489349890656, breaks: 'Asking again for every smaller day: almost 5 million billion calls. And all 16 digits have to be right.', catches: ['ask-again', 'Adds up in 32 bits'] },
  ],
  random: (r, n = r.int(0, 6)) => ({ day: Math.min(n, 60) }),
  worst: (n) => ({ day: n }),
  approaches: [{ code: { js: `
function viewersOn(day) {
  let a = 0, b = 1, c = 1;                       //@ begin
  for (let i = 0; i < day; i++) {
    const next = a + b + c;                      //@ sum
    a = b;                                       //@ move
    b = c;                                       //@ move
    c = next;                                    //@ move
  }
  return a;                                      //@ end
}
` } }],
}
