// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'fewestPresses',
    takes: { start: { type: 'int', label: 'Number at the start', min: 1, max: 1000000, most: 30 } },
    gives: 'int',
  },
  examples: [
    { in: { start: 28 }, out: 4, why: '28, 27, 9, 3, 1. Halving first looks quicker, but 28, 14, 7, 6, 2, 1 takes five presses.' },
    { in: { start: 7 }, out: 3, why: '7, 6, 2, 1 or 7, 6, 3, 1. Nothing divides 7, so the first press has to be one less.' },
    { in: { start: 3 }, out: 1, why: 'A third of 3 is 1, so one press is enough.' },
  ],
  hidden: [
    { name: 'The goal at the start', in: { start: 1 }, breaks: 'Code that presses a key before it looks at the number. Here nothing has to be done.' },
    { name: 'A number nothing divides', in: { start: 5 }, breaks: 'Dividing although something is left over. 5 by 3 would be cut down to 1, but it takes 5, 4, 2, 1.', catches: ['Divides although something is left over'] },
    { name: 'One above a power of three', in: { start: 82 }, breaks: 'Halving 82 because it can be halved. One less leads to 81, and from there four thirds lead to 1.', catches: ['Divides whenever a key allows it'] },
    { name: 'Two small steps in between', in: { start: 46 }, breaks: 'Always dividing when it works. The best way is 46, 45, 15, 5, 4, 2, 1. Halving 46 leads to 23 and takes eight presses in all.', catches: ['Divides whenever a key allows it'] },
    { name: 'Half or a third', in: { start: 642 }, breaks: 'An `else` between the two divisions. 642 is the first number where that costs a press: a third is allowed, but half is better.', catches: ['Looks at only one of the two divisions'] },
    { name: 'One above a larger power of three', make: () => ({ start: 531442 }), want: () => 13, breaks: 'Halving at once. 531,442 is one more than 3 multiplied by itself twelve times, so one less and twelve thirds do it.', catches: ['Divides whenever a key allows it'] },
    { name: 'The one that takes longest', make: () => ({ start: 933119 }), breaks: 'Giving up after a fixed number of rounds, such as 20. This number needs 30, more than any smaller one.' },
    { name: 'Half or a third, far up', make: () => ({ start: 93192 }), want: () => 17, breaks: 'The same `else` on a large number. 93,192 needs 17 presses, and without the half at the right places it takes 19.', catches: ['Looks at only one of the two divisions'] },
    { name: 'The largest number', make: () => ({ start: 1000000 }), breaks: 'Recursion that first follows the key “one less” down to 1. It gets a million calls deep, and the stack does not hold that many.' },
  ],
  random: (r, n = r.int(1, 12)) => ({ start: n }),
  worst: (n) => ({ start: n }),
  approaches: [{ code: { js: `
function fewestPresses(start) {
  const seen = new Set([start]);                       //@ begin
  let ring = [start], rings = 0;                       //@ begin
  while (!seen.has(1)) {
    const next = [];
    for (const n of ring) {
      const options = [n - 1];                         //@ less
      if (n % 2 === 0) options.push(n / 2);            //@ half
      if (n % 3 === 0) options.push(n / 3);            //@ third
      for (const m of options) {
        if (seen.has(m)) continue;
        seen.add(m);                                   //@ new
        next.push(m);                                  //@ new
      }
    }
    ring = next;
    rings++;
  }
  return rings;                                        //@ end
}
` } }],
}
