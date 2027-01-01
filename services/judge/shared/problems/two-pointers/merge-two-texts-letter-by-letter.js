// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const SMALL = 'abcdefghijklmnopqrstuvwxyz'
const LANE = { letters: 'a-z', lettersSay: 'only small letters from a to z' }
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'mergeLanes',
    takes: {
      left: { type: 'string', label: 'Left lane', least: 0, upTo: 100000, most: 5, ...LANE },
      right: { type: 'string', label: 'Right lane', least: 0, upTo: 100000, most: 5, ...LANE },
    },
    gives: 'string',
  },
  examples: [
    { in: { left: 'tiger', right: 'owl' }, out: 'toiwgler', why: 't and o, i and w, g and l drive by turns. Then the right lane is empty, and e and r follow.' },
    { in: { left: 'sun', right: 'cloud' }, out: 'sculnoud', why: 'Now the left lane is the shorter one. After s c, u l and n o the cars u and d are left over in the right lane.' },
    { in: { left: '', right: 'fog' }, out: 'fog', why: 'There is no car in the left lane, so the right one begins and nobody waits.' },
  ],
  hidden: [
    { name: 'No cars at all', in: { left: '', right: '' }, breaks: 'Reading the first letter of a lane before looking whether there is one. Here the answer is the empty text.' },
    { name: 'One car on each side', in: { left: 'z', right: 'a' }, breaks: 'Letting the smaller letter go first, as when two sorted lists are merged. Here only the lane counts, so z drives before a.', catches: ['Lets the smaller letter go first'] },
    { name: 'Only the left lane', in: { left: 'rain', right: '' }, breaks: 'Stopping as soon as one lane is empty. That is so from the beginning here, and four cars still wait.', catches: ['Stops when one lane is empty', 'Leaves out the first car of the rest'] },
    { name: 'Only the right lane', in: { left: '', right: 'mist' }, breaks: 'Looking for a rest in the left lane only. All four cars stand in the right one.', catches: ['Stops when one lane is empty', 'Forgets the rest of the right lane', 'Leaves out the first car of the rest'] },
    { name: 'One car more on the right', in: { left: 'k', right: 'eb' }, breaks: 'Letting the longer lane begin. It is the left one that begins, however many cars wait on the right.', catches: ['Lets the longer lane begin', 'Forgets the rest of the right lane'] },
    { name: 'One car more on the left', in: { left: 'dog', right: 'at' }, breaks: 'Beginning the rest one car too late. Only the g is left over, and it is easy to lose.', catches: ['Stops when one lane is empty', 'Leaves out the first car of the rest'] },
    { name: 'One b among many a', in: { left: 'aaaa', right: 'aab' }, breaks: 'Losing count of the turns. The b is the sixth car on the road, with a single a behind it.', catches: ['Stops when one lane is empty', 'Lets the smaller letter go first'] },
    { name: 'The same number of cars', in: { left: 'moon', right: 'bear' }, breaks: 'Code that needs a rest. Both lanes are empty at the same moment, and nothing may come behind the last r.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Making a new text for every letter. With 200,000 letters that copies billions of them in Java and C++.', catches: ['Lets the smaller letter go first'] },
    { name: 'Largest size, almost all on the left', size: 100000, make: (r, n) => ({ left: r.word(n, SMALL), right: 'q' }), want: ({ left }) => `${left[0]}q${left.slice(1)}`, breaks: 'Going on by turns when nobody is left on the right. After a single round 99,999 cars follow each other.', catches: ['Stops when one lane is empty', 'Leaves out the first car of the rest', 'Lets the smaller letter go first'] },
    { name: 'Largest size, almost all on the right', size: 100000, make: (r, n) => ({ left: 'ab', right: r.word(n, SMALL) }), want: ({ right }) => `a${right[0]}b${right.slice(1)}`, breaks: 'Forgetting the rest of the right lane, or letting it begin because it is the longer one.', catches: ['Stops when one lane is empty', 'Forgets the rest of the right lane', 'Lets the longer lane begin', 'Leaves out the first car of the rest'] },
  ],
  random: (r, n) => (n ? { left: r.word(n, SMALL), right: r.word(n, SMALL) } : { left: r.word(r.int(0, 5), 'abcd'), right: r.word(r.int(0, 5), 'abcd') }),
  worst: (n) => ({ left: 'a'.repeat(n), right: 'b'.repeat(n) }),
  approaches: [{ code: { js: `
function mergeLanes(left, right) {
  const rounds = Math.min(left.length, right.length);  //@ rounds
  const road = [];                                  //@ rounds
  for (let k = 0; k < rounds; k++) {
    road.push(left[k]);                             //@ pair
    road.push(right[k]);                            //@ pair
  }
  road.push(left.slice(rounds));                    //@ rest
  road.push(right.slice(rounds));                   //@ rest
  return road.join('');                             //@ end
}
` } }],
}
