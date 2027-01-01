// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const guests = (n) => `${n} ${n === 1 ? 'guest' : 'guests'}`
export default {
  level: 'medium',
  sections: ['dp-advanced'],
  call: {
    name: 'nobodyHasOwn',
    takes: { guests: { type: 'int', label: 'Guests', min: 1, max: 10000, most: 5 } },
    gives: 'int',
  },
  examples: [
    { in: { guests: 4 }, out: 9, why: 'There are 24 ways to hand out four umbrellas. In 15 of them at least one guest has the right one.' },
    { in: { guests: 3 }, out: 2, why: 'The umbrellas can only go round in a circle, one way or the other. If two guests swap, the third one has their own.' },
    { in: { guests: 2 }, out: 1, why: 'The two have to swap.' },
    { in: { guests: 1 }, out: 0, why: 'Only one umbrella is there, and it is the right one.' },
  ],
  cases: [
    { name: 'Five guests', in: { guests: 5 } },
    { name: 'Six guests', in: { guests: 6 } },
    { name: 'Seven guests', in: { guests: 7 } },
    { name: 'Eight guests', in: { guests: 8 } },
    { name: 'The first number with six digits', in: { guests: 9 } },
  ],
  large: [100, 1001, 10000],
  random: (r, n) => ({ guests: n ? r.int(n >> 1, n) : r.int(1, 5) }),
  worst: (n) => ({ guests: n }),
  approaches: [{ code: { js: `
function nobodyHasOwn(guests) {
  let before = 1, now = 0;                   //@ start
  for (let m = 2; m <= guests; m++) {
    [before, now] = [now, (m - 1) * (before + now) % 100000];   //@ step
  }
  return now;                                //@ end
}
` } }],
}
