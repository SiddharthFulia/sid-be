// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-sequences', 'number-theory'],
  call: {
    name: 'hutPlans',
    takes: {
      people: { type: 'int', label: 'People in the club', min: 1, max: 20, most: 4 },
      weeks: { type: 'long', label: 'Weeks', min: 1, max: 1000000000000000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { people: 3, weeks: 3 }, out: 205, why: 'For two weeks there are 37 plans. For the third week it depends on who is up there: a single person leaves fewer choices than a team of three.' },
    { in: { people: 2, weeks: 4 }, out: 41, why: 'With Ann and Bob the team is Ann, Bob, or both. Only Ann after Bob and Bob after Ann are not allowed.' },
    { in: { people: 4, weeks: 1 }, out: 16, why: 'A single week has no neighbours. Each of the 16 selections is fine, and also the empty one.' },
  ],
  hidden: [
    { name: 'One person, one week', in: { people: 1, weeks: 1 }, breaks: 'Forgetting the empty team. In a single week nobody has to hand over anything, so there are two plans.', catches: ['Never allows the empty team'] },
    { name: 'One person, many weeks', in: { people: 1, weeks: 60 }, breaks: 'Going on with the empty team after the first week. The only plan is that the same person stays all the time.', catches: ['Lets everybody follow everybody'] },
    { name: 'Just two weeks', in: { people: 4, weeks: 2 }, breaks: 'Being off by one. From the first week to the second there is one change, not two.', catches: ['Makes one change too many'] },
    { name: 'Five people, 40 weeks', in: { people: 5, weeks: 40 }, breaks: 'Taking the remainder too late, or not for every product. The numbers leave the exact range after a few weeks.', catches: ['Loses digits in the products', 'Counts each size of a team once'] },
    { name: 'Weeks are a power of two', in: { people: 3, weeks: 33 }, breaks: 'Leaving out the last jump. There are 32 changes, in base two a one and five zeros.', catches: ['Makes one change too many', 'Counts each size of a team once'] },
    { name: 'Six people, twelve weeks', in: { people: 6, weeks: 12 }, breaks: 'Asking for teams that have nobody in common. That is the opposite, and for six people the two are far apart.', catches: ['Counts the teams that share nobody', 'Lets everybody follow everybody'] },
    { name: 'The whole club, a thousand weeks', size: 20, make: (r, n) => ({ people: Math.min(20, n), weeks: 1000 }), breaks: 'Comparing each team with each other one. With twenty people that is a trillion pairs for every single week.', catches: ['every-team-every-week', 'Counts each size of a team once'] },
    { name: 'Beyond 32 bits', size: 4294967297, make: (r, n) => ({ people: 4, weeks: n }), breaks: 'Cutting the number of weeks to 32 bits. 4,294,967,296 changes become none at all.', catches: ['Cuts the weeks to 32 bits', 'every-team-every-week', 'only-the-size-counts'] },
    { name: 'Largest size, three people', size: 1000000000000000, make: (r, n) => ({ people: 3, weeks: n }), breaks: 'Going from week to week. Even with the smallest table a quadrillion weeks take months.', catches: ['every-team-every-week', 'only-the-size-counts', 'Cuts the weeks to 32 bits'] },
    { name: 'Largest size, the whole club', size: 1000000000000000, make: (r, n) => ({ people: 20, weeks: n }), breaks: 'A table with one row for each team. For twenty people it has a trillion entries, and only the sizes make it small.', catches: ['every-team-every-week', 'only-the-size-counts', 'Loses digits in the products'] },
    { name: 'Largest size, by chance', size: 1000000000000000, make: (r, n) => ({ people: r.int(12, 19), weeks: n - r.int(0, Math.min(1000000, n - 1)) }), breaks: 'Any pattern that is right only for round numbers. Here jumps of all lengths have to be put together.', catches: ['every-team-every-week', 'only-the-size-counts', 'Makes one change too many'] },
  ],
  random: (r) => ({ people: r.int(1, 4), weeks: r.int(1, r.pick([3, 8, 8])) }),
  approaches: [{ code: { js: `
function hutPlans(people, weeks) {
  const MOD = 1000000007, size = people + 1;
  const times = (a, b) => (((a * (b >>> 15)) % MOD) * 32768 + a * (b & 32767)) % MOD;
  const comb = Array.from({ length: size }, () => new Array(size).fill(0));
  for (let n = 0; n < size; n++) {
    comb[n][0] = 1;
    for (let k = 1; k <= n; k++) comb[n][k] = comb[n - 1][k - 1] + comb[n - 1][k];
  }
  const all = comb[people];
  let jump = comb.map((_, s) => all.map((x, t) => x - comb[people - s][t]));  //@ begin
  let plans = new Array(size).fill(1), left = weeks - 1;  //@ begin
  while (left > 0) {
    const now = jump, old = plans;
    if (left % 2 === 1) {                        //@ ask
      plans = now.map((row) =>                   //@ use
        row.reduce((sum, x, t) => (sum + times(x, old[t])) % MOD, 0));  //@ use
    }
    left = Math.floor(left / 2);                 //@ double
    jump = now.map((row) => row.map((_, t) =>    //@ double
      row.reduce((sum, x, m) => (sum + times(x, now[m][t])) % MOD, 0)));  //@ double
  }
  return all.reduce((sum, x, s) => sum + x * plans[s], 0) % MOD;  //@ end
}
` } }],
}
