// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'photoAt',
    takes: {
      n: { type: 'int', label: 'Number of photos', min: 1, max: 1000000000, most: 999 },
      place: { type: 'int', label: 'Place in the folder', min: 1, max: 1000000000, most: 120 },
    },
    gives: 'int',
    valid: ({ n, place }) => (place > n ? 'The place may not be larger than the number of photos.' : undefined),
  },
  examples: [
    { in: { n: 120, place: 17 }, out: 113, why: 'The folder begins with 1, 10, then 100 to 109, then 11, then 110, 111, 112 and 113. That is place 17.' },
    { in: { n: 25, place: 13 }, out: 20, why: 'First come 1 and the ten names 10 to 19. At place 12 stands 2, and then 20.' },
    { in: { n: 9, place: 4 }, out: 4, why: 'With one digit each, both orders are the same.' },
  ],
  cases: [
    { name: 'A single photo', in: { n: 1, place: 1 } },
    { name: 'The second place is 10', in: { n: 10, place: 2 } },
    { name: 'The last place of all', in: { n: 100, place: 100 } },
    { name: 'Last name of the first branch', in: { n: 120, place: 32 } },
    { name: 'First name of the second branch', in: { n: 120, place: 33 } },
    { name: 'Up two levels at once', in: { n: 250, place: 112 } },
    { name: 'Behind the branch that is cut off', in: { n: 250, place: 200 } },
    { name: 'Deep on the left', in: { n: 1000, place: 4 } },
    { name: 'Far on the right', in: { n: 999, place: 999 } },
    { name: 'Four digits, somewhere inside', in: { n: 1234, place: 600 } },
  ],
  large: [1000, 100000, 1000000000],
  random(r, size) {
    const n = size === undefined ? r.int(10, 400) : r.int(size >> 1, size)
    return { n, place: r.int(1, Math.min(n, size === undefined ? 60 : 10000000)) }
  },
  worst: (n) => ({ n, place: Math.min(n, 30000000) }),
  approaches: [{ code: { js: `
function photoAt(n, place) {
  let x = 1, left = place;
  while (true) {
    const size = namesWith(n, x);
    if (left > size) {
      left -= size;                              //@ skip
      x++;                                       //@ skip
    } else if (left === 1) {
      return x;                                  //@ found
    } else {
      left--;                                    //@ enter
      x *= 10;                                   //@ enter
    }
  }
}

function namesWith(n, x) {
  let size = 0;
  for (let first = x, behind = x + 1; first <= n; first *= 10, behind *= 10) {
    size += Math.min(behind, n + 1) - first;
  }
  return size;
}
` } }],
}
