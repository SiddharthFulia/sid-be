// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers', 'greedy'],
  call: {
    name: 'fewestRounds',
    takes: { beans: { type: 'int', label: 'Beans in the jar', min: 0, max: 200000, most: 50 } },
    gives: 'int',
  },
  examples: [
    { in: { beans: 32 }, out: 6, why: 'The labels are 32, 29, 20, 18, 10, 9 and 0. After the first round the 3 and the 2 are gone, and the new label offers a 9.' },
    { in: { beans: 20 }, out: 4, why: '20, 18, 10, 9, 0. In the first round only the 2 helps, because the digit 0 takes nothing out.' },
    { in: { beans: 7 }, out: 1, why: 'The label has a single digit, so the whole jar can be emptied at once.' },
  ],
  hidden: [
    { name: 'An empty jar', in: { beans: 0 }, breaks: 'Taking a round before looking at the label. There is nothing to take out here, so the answer is 0.' },
    { name: 'The digit zero', in: { beans: 10 }, breaks: 'Choosing the 0 as well. It leaves 10 beans as they are, and a function that follows it never ends.' },
    { name: 'Nine or less each round', in: { beans: 11 }, breaks: 'Dividing by 9, as if each label had a 9 on it. 11, 10, 9, 0 takes three rounds.', catches: ['Divides by nine', 'Takes all digits in one round'] },
    { name: 'The old label', in: { beans: 30 }, breaks: 'Going on with the 3 of the first label. That makes ten rounds, but the second label says 27 and offers a 7.', catches: ['Keeps the digits of the first label'] },
    { name: 'The last digit is small', in: { beans: 41 }, breaks: 'Always taking the last digit, so that the number gets round. The 4 is the better choice here, it leads to 37 and then to 30.', catches: ['Takes the last digit'] },
    { name: 'The first digit is small', in: { beans: 109 }, breaks: 'Always taking the first digit. That is a 1, and the 9 behind it takes nine times as much.', catches: ['Takes the first digit'] },
    { name: 'A thousand beans', in: { beans: 1000 }, breaks: 'Small slips that add up over 153 rounds, such as a last digit instead of the largest one.', catches: ['Takes the last digit', 'Divides by nine'] },
    { name: 'All digits equal', in: { beans: 111111 }, breaks: 'Keeping the digits of the first label. Six ones would take one bean per round.', catches: ['Keeps the digits of the first label', 'Takes the first digit'] },
    { name: 'The largest jar', make: () => ({ beans: 200000 }), want: () => 26702, breaks: 'A function that calls itself for each digit. It goes over 26,000 calls deep, and more when it tries small digits first.', catches: ['Takes the last digit', 'Takes the first digit'] },
    { name: 'One bean less than that', make: () => ({ beans: 199999 }), want: () => 26701, breaks: 'Counting on with five nines. Only the first label offers them, the next one is 199,990.', catches: ['Keeps the digits of the first label', 'Takes all digits in one round'] },
  ],
  random: (r, n = r.int(0, 40)) => ({ beans: Math.min(n, 200000) }),
  worst: (n) => ({ beans: n }),
  approaches: [{ code: { js: `
function fewestRounds(beans) {
  let rounds = 0;                                //@ begin
  while (beans > 0) {
    let largest = 0;
    for (let rest = beans; rest > 0; rest = Math.floor(rest / 10)) {
      largest = Math.max(largest, rest % 10);
    }
    beans -= largest;                            //@ take
    rounds++;                                    //@ take
  }
  return rounds;                                 //@ end
}
` } }],
}
