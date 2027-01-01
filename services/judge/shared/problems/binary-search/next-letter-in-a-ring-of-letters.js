// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const abc = 'abcdefghijklmnopqrstuvwxyz'
const inOrder = (letters) => [...letters].sort().join('')
export default {
  level: 'easy',
  call: {
    name: 'nextTurn',
    takes: {
      initials: { type: 'string', label: 'First letters, sorted', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 100000, most: 10 },
      last: { type: 'char', label: 'Letter of yesterday', letters: 'a-z', lettersSay: 'one small letter from a to z' },
    },
    gives: 'char',
    valid: ({ initials }) => (/^a*b*c*d*e*f*g*h*i*j*k*l*m*n*o*p*q*r*s*t*u*v*w*x*y*z*$/.test(initials) ? undefined : 'First letters: they have to be sorted from a to z.'),
  },
  examples: [
    { in: { initials: 'bbdfffkt', last: 'f' }, out: 'k', why: 'Three names begin with f, and they all had their turn yesterday. The first letter after f in the list is k.' },
    { in: { initials: 'ceggr', last: 'r' }, out: 'c', why: 'Nothing comes after r, so the round begins again with c. Nobody has an a or a b.' },
    { in: { initials: 'adhpw', last: 'e' }, out: 'h', why: 'No name begins with e today. The first later letter in the list is still h.' },
  ],
  hidden: [
    { name: 'One child alone', in: { initials: 'q', last: 'q' }, breaks: 'Going round until a later letter comes. There is none, so the turn goes back to the same q.', catches: ['Begins again at a'] },
    { name: 'Nobody has this letter', in: { initials: 'behmp', last: 'k' }, breaks: 'Looking for `last` in the list and taking its neighbour. There is no k, and the letter after it is m.', catches: ['Takes the neighbour of the letter itself'] },
    { name: 'Later than all letters', in: { initials: 'cdk', last: 'z' }, breaks: 'Leaving out the place behind the list. All letters come before z, so the round begins again with c.', catches: ['Ends at the last letter', 'Begins again at a'] },
    { name: 'Earlier than all letters', in: { initials: 'gkp', last: 'a' }, breaks: 'A range that shrinks past the first place. The very first letter is the answer here.' },
    { name: 'The same letter seven times', in: { initials: 'aaaaaaab', last: 'a' }, breaks: 'Stopping at the first a or at any other. Six more follow, and only the last letter is a later one.', catches: ['Takes an equal letter'] },
    { name: 'The middle is the answer', in: { initials: 'adhpw', last: 'f' }, breaks: 'Throwing the middle away when it comes later than `last`. The h stands just there and is the answer.', catches: ['Drops the middle when it goes left'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Long blocks of the same letter, thousands each. A search that lands in one of them has to go on to its end.' },
    { name: 'Largest size, one later letter', size: 100000, make: (r, n) => ({ initials: `${'a'.repeat(n - 1)}b`, last: 'a' }), want: () => 'b', breaks: 'Halving up to some a and taking the letter beside it. 99,999 equal letters stand in front of the b.', catches: ['Takes an equal letter'] },
    { name: 'Largest size, round the ring', size: 100000, make: 'worst', want: ({ initials }) => initials[0], breaks: 'Reading behind the end of the list. None of the 100,000 letters comes later, so the first one is meant.', catches: ['Ends at the last letter', 'Begins again at a'] },
  ],
  random(r, n = r.int(1, 10)) {
    const letters = r.chance(0.5) && n <= 10 ? abc.slice(0, 6) : abc, own = r.list(n, () => r.pick(letters))
    return { initials: inOrder(own), last: n > 10 ? r.pick(abc.slice(5, 20)) : r.chance(0.6) ? r.pick(own) : r.pick(letters) }
  },
  worst: (n) => ({ initials: range(0, n).map((i) => abc[1 + Math.floor((i * 24) / n)]).join(''), last: 'y' }),
  approaches: [{ code: { js: `
function nextTurn(initials, last) {
  let lo = 0, hi = initials.length;                   //@ begin
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (initials[middle] <= last) lo = middle + 1;    //@ right
    else hi = middle;                                 //@ left
  }
  return initials[lo % initials.length];              //@ done
}
` } }],
}
