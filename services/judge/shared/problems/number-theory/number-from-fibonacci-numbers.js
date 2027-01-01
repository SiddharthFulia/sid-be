// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'planksFor',
    takes: { n: { type: 'long', label: 'Length of the jetty', min: 1, max: 1000000000000000, most: 30 } },
    gives: 'long[]',
  },
  examples: [
    { in: { n: 17 }, out: [13, 3, 1], why: '13 + 3 + 1 = 17. The planks 8, 5, 3 and 1 make 17 too, but the lengths 5 and 8 follow each other, and so do 3 and 5.' },
    { in: { n: 21 }, out: [21], why: 'There is a plank with this length. 13 and 8 are neighbours in the list.' },
    { in: { n: 10 }, out: [8, 2], why: '5 + 3 + 2 is 10 as well, but these three lengths stand side by side in the list.' },
    { in: { n: 1 }, out: [1], why: 'The shortest plank is enough.' },
  ],
  cases: [
    { name: 'Two metres', in: { n: 2 } },
    { name: 'One less than a plank', in: { n: 12 } },
    { name: 'Five metres are one plank', in: { n: 5 } },
    { name: 'Every second plank', in: { n: 33 } },
    { name: 'A plank of 89 metres', in: { n: 89 } },
    { name: 'One hundred metres', in: { n: 100 } },
    { name: 'One less than a Fibonacci number', in: { n: 986 } },
    { name: 'One less than a long plank', in: { n: 10945 } },
  ],
  large: [1000, 1000000, 1000000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.floor(n / 2), n) : r.int(1, 30) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function planksFor(n) {
  let plank = 1, longer = 2;
  while (longer <= n) [plank, longer] = [longer, plank + longer];   //@ climb
  const taken = [];
  while (n > 0) {
    if (plank <= n) {
      taken.push(plank);                     //@ lay
      n -= plank;
    }
    [plank, longer] = [longer - plank, plank];   //@ down
  }
  return taken;                              //@ end
}
` } }],
}
