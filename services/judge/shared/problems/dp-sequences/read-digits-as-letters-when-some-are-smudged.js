// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'countMessages',
    takes: { row: { type: 'string', label: 'Digits and stars', least: 1, upTo: 100000, most: 5, letters: '0-9*', lettersSay: 'only digits and stars' } },
    gives: 'int',
  },
  examples: [
    { in: { row: '2*1' }, out: 18, why: 'With three letters the star is one of 1 to 9, as in b, e, a. That gives 9 messages. 2* can be 20 to 26 with an a behind it, 7 more. And behind a b, *1 can be 11 or 21, 2 more.' },
    { in: { row: '1*0' }, out: 2, why: 'No letter has the number 0, so the 0 ends a 10 or a 20. The messages are aj and at.' },
    { in: { row: '3*' }, out: 9, why: '3 is always c, because 30 is too large. The star alone is one of the letters a to i.' },
  ],
  hidden: [
    { name: 'One clear digit', in: { row: '8' }, breaks: 'Looking at the sign in front of the first one. There is none, and the 8 can only be an h.' },
    { name: 'Only a zero', in: { row: '0' }, breaks: 'Giving every digit a letter. 0 has none, so no message fits.' },
    { name: 'A star and then a zero', in: { row: '4*0' }, breaks: 'Taking the star for ten digits whatever comes behind it. Only 10 and 20 work, and the 4 stays alone.' },
    { name: 'The end of the alphabet', in: { row: '526' }, breaks: 'Stopping at 25. The last letter has the number 26, so besides e, b, f there is e, z.' },
    { name: 'A star in the end', in: { row: '52*' }, breaks: 'Counting 27, 28 and 29 as letters. Behind the 5 there are 9 ways to read 2 and a star apart and 7 to read them together.', catches: ['Goes on up to 29', 'Says a star is never 0'] },
    { name: 'A star before a large digit', in: { row: '*8' }, breaks: 'Counting 28 as well. 18 is a letter, 28 is none, and 9 times the two are read apart.', catches: ['Goes on up to 29', 'Reads 05 as a 5', 'Lets a star alone be 0'] },
    { name: 'Two stars side by side', in: { row: '3**' }, breaks: 'Starting at 11 or ending at 29. Two stars together are 10 to 26, which makes 17 letters.', catches: ['Goes on up to 29', 'Says a star is never 0', 'Reads 05 as a 5'] },
    { name: 'A star that has to be 0 or not', in: { row: '71*9' }, breaks: 'Forgetting that a star can be 0. 7, 10, 9 is a message too.', catches: ['Says a star is never 0', 'Lets a star alone be 0'] },
    { name: 'Two zeros', in: { row: '1*00' }, breaks: 'Going on after a dead end. No letter ends with two zeros, so the count is 0 from there on.' },
    { name: 'Twelve stars', make: () => ({ row: '*'.repeat(12) }), breaks: 'Multiplying in 32 bits, and filling in the stars one by one. There are a million million notes.', catches: ['fill-in-the-stars', 'Multiplies in 32 bits'] },
    { name: 'Largest size, only stars', size: 100000, make: (r, n) => ({ row: '*'.repeat(n) }), breaks: 'Filling in stars, and products beyond 32 bits at almost every step.', catches: ['fill-in-the-stars', 'Multiplies in 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Mixing up one of the pairs of digit and star. All of them occur here thousands of times.', catches: ['fill-in-the-stars', 'Goes on up to 29', 'Says a star is never 0', 'Reads 05 as a 5', 'Lets a star alone be 0'] },
    { name: 'Largest size, nothing smudged', size: 100000, make: (r, n) => ({ row: '1'.repeat(n) }), breaks: 'A function that calls itself for each letter. It gets 100,000 calls deep, even without a single star.' },
    { name: 'Largest size, a zero too many', size: 100000, make: (r, n) => ({ row: `${'1*'.repeat(n >> 1).slice(0, n - 2)}00` }), want: () => 0, breaks: 'Losing a 0 on the way. The last two digits allow no message at all.', catches: ['fill-in-the-stars'] },
  ],
  random: (r, n = null) => {
    if (!n) { let stars = 0; return { row: Array.from({ length: r.int(1, 5) }, () => (r.chance(0.5) && stars++ < 3 ? '*' : r.pick([...'0112234679']))).join('') } }
    let row = ''
    while (row.length < n) row += r.pick(['1', '2', '*', '**', '3', '5', '9', '10', '20', '*0', '1*', '2*', '*7'])
    return { row: `${row.slice(0, n - 1)}4` }
  },
  worst: (n) => ({ row: `${'12'.repeat(n).slice(0, Math.max(0, n - 2))}**`.slice(-n) }),
  approaches: [{ code: { js: `
function countMessages(row) {
  const MOD = 1000000007;
  let before = 0, ways = 1, front = '';                //@ begin
  for (const sign of row) {
    const star = sign === '*';
    const alone = star ? 9 : sign !== '0' ? 1 : 0;     //@ count
    let pair = 0;                                      //@ count
    if (front === '1' || front === '*') pair += star ? 10 : 1;
    if (front === '2' || front === '*') pair += star ? 7 : sign <= '6' ? 1 : 0;
    [before, ways] = [ways, (alone * ways + pair * before) % MOD];  //@ step
    front = sign;
  }
  return ways;                                         //@ end
}
` } }],
}
