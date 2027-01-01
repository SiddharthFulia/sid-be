// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['two-pointers', 'advanced-strings'],
  call: {
    name: 'smallestTrain',
    takes: { wagons: { type: 'string', label: 'Letters on the wagons', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 9 } },
    gives: 'string',
  },
  examples: [
    { in: { wagons: 'sesames' }, out: 'semases', why: 'The first letter is an s in any case. Taken from the right, it opens the way to an e and then to the m. From the left the third letter would be another s.' },
    { in: { wagons: 'camel' }, out: 'calem', why: 'The ends always differ here. Take c and a on the left, then l and e on the right, and the m is left.' },
    { in: { wagons: 'level' }, out: 'lelev', why: 'It reads the same from both sides, so it does not matter which l goes first. After it the e is free.' },
  ],
  time: 2000,
  hidden: [
    { name: 'A single wagon', in: { wagons: 'k' }, breaks: 'Taking the last wagon twice. It is the first and the last one at the same time, and it stands there only once.' },
    { name: 'Equal ends, the right one is better', in: { wagons: 'bcab' }, breaks: 'Taking the left b because both are equal. Only the b on the right sets the a free.', catches: ['Takes the left one when both are equal', 'Takes both wagons when they are equal', 'Chooses one side for the whole train'] },
    { name: 'The difference lies deeper', in: { wagons: 'cbdabc' }, breaks: 'Looking only one wagon further. There is a b on both sides, and behind it comes a d on the left and an a on the right.', catches: ['Takes the left one when both are equal', 'Looks only one wagon further', 'Takes both wagons when they are equal'] },
    { name: 'The better side is not better for long', in: { wagons: 'abcdba' }, breaks: 'Taking a, b and c from the left in one go, because c is less than d. The a on the right has to come before the b.', catches: ['Takes all equal wagons from the better side', 'Chooses one side for the whole train'] },
    { name: 'The same from both sides', in: { wagons: 'rotator' }, breaks: 'Running past the middle while looking for a difference. There is none here, and either side will do.', catches: ['Takes both wagons when they are equal'] },
    { name: 'The smallest letter at the right end', in: { wagons: 'mlkj' }, breaks: 'Beginning on the left in any case. All four have to be taken from the right.' },
    { name: 'Two letters, 300 wagons', size: 300, make: (r, n) => { const half = r.word(n >> 1, 'ab'), back = [...half].reverse(); back[Math.min(3, back.length - 1)] = 'c'; return { wagons: half + back.join('') } }, breaks: 'Deciding by the nearest letters. Both sides agree for over a hundred wagons, and the only c shows which one is worse.', catches: ['Takes the left one when both are equal'] },
    { name: 'Largest size, one letter only', size: 200000, make: 'worst', want: ({ wagons }) => wagons, breaks: 'Looking for the first difference again for each wagon. There is none, so each search goes to the middle: 10 billion comparisons.', catches: ['best-of-every-stretch', 'letter-by-letter'] },
    { name: 'Largest size, one a near the middle', size: 200000, make: (r, n) => ({ wagons: `${'z'.repeat(n >> 1)}a${'z'.repeat(n - (n >> 1) - 1)}` }), want: ({ wagons }) => { const a = wagons.indexOf('a'), less = Math.min(a, wagons.length - 1 - a); return `${'z'.repeat(less)}a${'z'.repeat(wagons.length - 1 - less)}` }, breaks: 'Taking the left z at every tie. On the right one wagon less stands before the a.', catches: ['best-of-every-stretch', 'letter-by-letter', 'Takes the left one when both are equal', 'Looks only one wagon further'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ wagons: r.word(n, 'abc') }), breaks: 'Finding the best train of every stretch. There are 20 billion stretches, although two ends nearly always differ after a few steps.', catches: ['best-of-every-stretch'] },
  ],
  random(r, n = r.int(1, 9)) {
    const letters = r.pick(['ab', 'abc', 'abcd'])
    if (n < 4 || r.chance(0.3)) return { wagons: r.word(n, letters) }
    const half = r.word(n >> 1, letters), all = [...half, ...(n % 2 ? r.word(1, letters) : ''), ...[...half].reverse()]
    if (r.chance(0.8)) all[r.int(1, n - 2)] = r.pick([...letters])
    return { wagons: all.join('') }
  },
  worst: (n) => ({ wagons: 'e'.repeat(n) }),
  approaches: [{ code: { js: `
const PRIMES = [67108859, 67108837], BASE = 1000003;

function smallestTrain(wagons) {
  const n = wagons.length, both = [...wagons, ...[...wagons].reverse()];   //@ mirror
  const tables = PRIMES.map((prime) => {                 //@ prints
    const prints = [0], power = [1];                     //@ prints
    for (let k = 0; k < 2 * n; k++) {                    //@ prints
      prints.push((prints[k] * BASE + both[k].charCodeAt(0)) % prime);   //@ prints
      power.push((power[k] * BASE) % prime);             //@ prints
    }
    return { prime, prints, power };                     //@ prints
  });
  const agree = (a, b, size) => tables.every(({ prime, prints, power }) => {   //@ probe
    const shift = (prints[a] - prints[b]) * power[size]; //@ probe
    return (prints[a + size] - prints[b + size] - shift) % prime === 0;   //@ probe
  });
  const train = [];
  let i = 0, j = n - 1;
  while (i <= j) {                                       //@ rest
    const back = 2 * n - 1 - j;                          //@ rest
    let same = 0, most = 0;                              //@ rest
    if (wagons[i] === wagons[j]) {                       //@ rest
      most = (j - i + 1) >> 1;                           //@ equal-ends
    }
    let size = most;                                     //@ rest
    while (same < most) {                                //@ probe
      if (agree(i, back, size)) {                        //@ probe
        same = size;                                     //@ agree
      } else {
        most = size - 1;                                 //@ differ
      }
      size = (same + most + 1) >> 1;                     //@ probe
    }
    if (wagons[i + same] <= wagons[j - same]) {          //@ decide
      train.push(wagons[i]);                             //@ left
      i++;                                               //@ left
    } else {
      train.push(wagons[j]);                             //@ right
      j--;                                               //@ right
    }
  }
  return train.join('');                                 //@ end
}
` } }],
}
