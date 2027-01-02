// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'countTypable',
    takes: { last: { type: 'string', label: 'Last number', letters: '0-9', lettersSay: 'only digits from 0 to 9', least: 1, upTo: 100000, most: 4 } },
    gives: 'int',
    valid: ({ last }) => (last[0] === '0' ? 'The last number does not begin with a 0.' : undefined),
  },
  examples: [
    { in: { last: '347' }, out: 146, why: '9 numbers have one digit and 45 have two. Then come 45 that begin with 1, 36 that begin with 2, and 11 from 333 to 347.' },
    { in: { last: '52' }, out: 39, why: '9 numbers have one digit. 9, 8, 7 and 6 numbers begin with 1, 2, 3 and 4. Those with a 5 in front begin with 55, and that is too large.' },
    { in: { last: '2' }, out: 2, why: 'One digit can always be typed.' },
  ],
  hidden: [
    { name: 'Only the 1', in: { last: '1' }, breaks: 'Leaving out the last number itself. Here 1 is the only number there is.', catches: ['Leaves out the last number itself'] },
    { name: 'The first number that does not work', in: { last: '10' }, breaks: 'Adding 1 for the last number without looking at it. The arm cannot type 10.', catches: ['Goes on after the digits have fallen', 'Forgets the 0 when the walk ends early'] },
    { name: 'The same digit twice', in: { last: '88' }, breaks: 'Asking for digits that rise. 11, 22 and so on up to 88 need the same key twice.', catches: ['Wants every digit to be larger', 'Leaves out the last number itself'] },
    { name: 'Nothing but zeros behind', in: { last: '1000' }, breaks: 'Counting only numbers as long as the last one. None of them works, and still 219 shorter ones do.', catches: ['Forgets the shorter numbers', 'Goes on after the digits have fallen'] },
    { name: 'A fall, and then a 9', in: { last: '5293' }, breaks: 'Going on after the 5 and the 2. Every number that begins with 52 is lost, whatever follows.', catches: ['Goes on after the digits have fallen', 'Lets the arm go back to the 0'] },
    { name: 'The last one rises slowly', in: { last: '2335' }, breaks: 'Beginning with the key 0 at each place. Behind a 2 and a 3 only the keys from 3 on can be reached.', catches: ['Lets the arm go back to the 0', 'Wants every digit to be larger'] },
    { name: '12 digits', size: 12, make: (r, n) => ({ last: '9'.repeat(n) }), breaks: 'Testing one number after the other. Only 293,929 of these 999,999,999,999 numbers can be typed.', catches: ['test-every-number'] },
    { name: '40 digits by chance', size: 40, make: 'random', breaks: 'Writing down every number that works. With 39 digits and fewer there are more than a billion of them.', catches: ['test-every-number', 'type-them-all'] },
    { name: 'Largest size, only nines', size: 100000, make: (r, n) => ({ last: '9'.repeat(n) }), breaks: 'Any count without remainders, for this one has 40 digits. And typing the numbers one by one never ends.', catches: ['test-every-number', 'type-them-all', 'Wants every digit to be larger'] },
    { name: 'Largest size, never falls', size: 100000, make: (r, n) => ({ last: Array.from({ length: n }, (_, i) => 1 + Math.floor((i * 9) / n)).join('') }), breaks: 'Leaving the walk too early, or adding up keys from 0 on at one of 100,000 places.', catches: ['Lets the arm go back to the 0', 'Leaves out the last number itself', 'test-every-number', 'type-them-all'] },
    { name: 'Largest size, a 1 and zeros', size: 100000, make: (r, n) => ({ last: `1${'0'.repeat(n - 1)}` }), breaks: 'Forgetting the shorter numbers. All that can be typed here have at least one digit less than the last one.', catches: ['Forgets the shorter numbers', 'Goes on after the digits have fallen', 'test-every-number', 'type-them-all'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going on after the first fall. In digits by chance it comes after two or three places, and 99,990 follow.', catches: ['Goes on after the digits have fallen', 'test-every-number', 'type-them-all'] },
  ],
  random: (r, n = r.int(1, 4)) => ({ last: Array.from({ length: n }, (_, i) => r.int(i ? 0 : 1, 9)).join('') }),
  worst: (n) => ({ last: '9'.repeat(n) }),
  approaches: [{ code: { js: `
function countTypable(last) {
  const MOD = 1000000007, n = last.length, ways = [new Array(10).fill(1)];       //@ none
  for (let k = 1; k < n; k++) {
    const above = ways[k - 1], row = new Array(10).fill(1);
    for (let key = 8; key >= 0; key--) {
      row[key] = (row[key + 1] + above[key]) % MOD;          //@ cell
    }
    ways.push(row);
  }
  let count = 0, arm = 0;
  for (let place = 0; place < n; place++) {
    const limit = Number(last[place]), free = ways[n - 1 - place];
    for (let key = arm; key < limit; key++) {                //@ smaller
      count = (count + free[key]) % MOD;                     //@ smaller
    }
    if (limit < arm) return (count + MOD - 1) % MOD;         //@ back
    arm = limit;
  }
  return count;                                              //@ last
}
` } }],
}
