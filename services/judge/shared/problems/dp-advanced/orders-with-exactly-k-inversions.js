// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const people = (line, who, tone = {}) => ({ cells: line, tone: { ...(who && { now: [line.indexOf(who)] }), ...tone } })
export default {
  level: 'hard',
  sections: ['number-theory'],
  call: {
    name: 'countLineUps',
    takes: {
      people: { type: 'int', label: 'People', min: 1, max: 1000, most: 5 },
      blocked: { type: 'int', label: 'Blocked views', min: 0, max: 1000, most: 11 },
    },
    gives: 'int',
  },
  examples: [
    { in: { people: 4, blocked: 4 }, out: 5, why: 'From front to back, by height: 2 4 3 1, 3 2 4 1, 3 4 1 2, 4 1 3 2 and 4 2 1 3.' },
    { in: { people: 5, blocked: 6 }, out: 20, why: 'Of all 120 orders of five people 20 have six blocked views.' },
    { in: { people: 5, blocked: 1 }, out: 4, why: 'Everybody stands sorted by height, only one pair of neighbours has changed places. There are 4 such pairs.' },
    { in: { people: 3, blocked: 4 }, out: 0, why: 'With the tallest in front and the smallest at the back there are 3 blocked views. More are not possible.' },
  ],
  hidden: [
    { name: 'One person', in: { people: 1, blocked: 0 }, breaks: 'Code that counts nothing when there is no pair: one person alone makes one order.' },
    { name: 'One person, one blocked view', in: { people: 1, blocked: 1 }, breaks: 'Code that also counts orders with fewer blocked views.', catches: ['Also counts orders with fewer blocked views'] },
    { name: 'Nobody is blocked', in: { people: 6, blocked: 0 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Everybody is blocked by all in front', in: { people: 5, blocked: 10 }, breaks: 'Code that only looks at the person right in front.', catches: ['Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'] },
    { name: 'As many blocked views as people', in: { people: 5, blocked: 5 }, breaks: 'Code that adds to the running sum and takes nothing away.', catches: ['Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'] },
    { name: 'The middle of six people', in: { people: 6, blocked: 8 }, breaks: 'Code that never lets the tallest stand at the very front.', catches: ['Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'] },
    { name: 'Two people, one blocked view', in: { people: 2, blocked: 1 }, breaks: 'Code that never lets the tallest stand at the very front, or that also counts orders with fewer blocked views.', catches: ['Never lets the tallest stand at the very front', 'Also counts orders with fewer blocked views'] },
    { name: 'More than four digits', in: { people: 9, blocked: 18 }, breaks: 'Code that only looks at the person right in front, or that adds to the running sum and takes nothing away.', catches: ['Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'] },
    { name: 'Five digits, past the middle', in: { people: 9, blocked: 23 }, breaks: 'Code that only looks at the person right in front, or that adds to the running sum and takes nothing away.', catches: ['Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Line them up in every order” and “Let the tallest one come last” run out of time here in some languages.', catches: ['every-order', 'Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'], near: ['the-tallest-comes-last: python'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: '“Line them up in every order” and “Let the tallest one come last” run out of time here in some languages.', catches: ['every-order', 'the-tallest-comes-last: python', 'Only looks at the person right in front', 'Never lets the tallest stand at the very front', 'Adds to the running sum and takes nothing away', 'Also counts orders with fewer blocked views'] },
  ],
  random: (r, n) => (n ? { people: n, blocked: r.int(Math.ceil(n / 2), n) } : { people: r.int(1, 5), blocked: r.int(0, 11) }),
  worst: (n) => ({ people: n, blocked: n }),
  approaches: [{ code: { js: `
function countLineUps(people, blocked) {
  let before = Array(blocked + 1).fill(0);
  before[0] = 1;                                     //@ start
  for (let n = 2; n <= people; n++) {
    const now = [];
    let ways = 0;
    for (let k = 0; k <= blocked; k++) {
      ways += before[k];                             //@ back
      if (k >= n) ways -= before[k - n];             //@ front
      now.push(ways % 10000);                        //@ keep
    }
    before = now;
  }
  return before[blocked];                            //@ end
}
` } }],
}
