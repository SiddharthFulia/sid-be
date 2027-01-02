// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const allEqual = (n) => range(0, n + 1).reduce((sum, seam) => sum + Math.floor(seam / 2) * Math.floor((n - seam) / 2), 0)
const fibonacci = (n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
export default {
  level: 'very hard',
  sections: ['strings', 'arrays'],
  call: {
    name: 'countForms',
    takes: { dance: { type: 'string', label: 'Steps of the evening', least: 1, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'long',
  },
  examples: [
    { in: { dance: 'sssstctc' }, out: 3, why: 'The second figure “tc” is danced twice at the end. Before it stands “s” twice or “ss” twice. And the four s alone are “s” twice and “s” twice.' },
    { in: { dance: 'eeeeeee' }, out: 8, why: 'Four steps can be cut out at four places, with A and B of one step. Six steps can be cut out at two places, and each time in two ways: A = “e”, B = “ee”, or the other way round.' },
    { in: { dance: 'hophop' }, out: 0, why: 'There is one figure danced twice, but nothing is repeated behind it or in front of it.' },
  ],
  hidden: [
    { name: 'One step', in: { dance: 'p' }, breaks: 'Code that takes at least four steps for granted. Nothing can be cut out here.' },
    { name: 'The shortest dance', in: { dance: 'ttss' }, breaks: 'Looking for B at the last letter of the second A and not behind it.', catches: ['Lets B begin on the last step of A'] },
    { name: 'The same figure six times', in: { dance: 'bobobobobobo' }, breaks: 'Counting each run only once, or asking for two different figures. All twelve steps are “bo” and “bobo” or the other way round, and “bo” with “bo” counts too.', catches: ['Counts each run only once', 'Wants A and B to be different', 'Counts a stretch again at each post'] },
    { name: 'Figures of different length', in: { dance: 'xxpqrpqr' }, breaks: 'Looking only for figures of equal length. A has one step and B has three.', catches: ['Wants A and B to be equally long'] },

    { name: 'Two lengths on each side', in: { dance: 'aaaabbbb' }, breaks: 'Stopping at the shortest repeat. On both sides of the middle one or two steps can be the figure.', catches: ['Takes only the shortest repeat on each side'] },
    { name: 'The same dance again', in: { dance: 'rrttxrrtt' }, breaks: 'Putting what was found into a set. “rrtt” stands at two places, and both count.', catches: ['Counts equal dances only once'] },

    { name: '60 steps of two kinds', size: 60, make: (r, n) => ({ dance: r.word(n, 'ab') }), breaks: 'Every rule that leaves out some of the ways. Nearly all seams have a repeat on both sides.', catches: ['Takes only the shortest repeat on each side', 'Wants A and B to be equally long', 'Counts a stretch again at each post'] },
    { name: '5,000 equal steps', size: 5000, make: (r, n) => ({ dance: 'a'.repeat(n) }), want: ({ dance }) => allEqual(dance.length), breaks: 'Adding up in 32 bits. There are more than 5 billion ways here.', catches: ['Adds up in 32 bits', 'try-every-cut'] },
    { name: '6,000 steps, two in turn', size: 6000, make: (r, n) => ({ dance: 'ts'.repeat(n).slice(0, n) }), breaks: 'Adding up in 32 bits. Only figures with an even number of steps are repeated, and still there are more than 2 billion ways.', catches: ['Adds up in 32 bits', 'try-every-cut'] },
    { name: '6,000 steps, one of them different', size: 6000, make: (r, n) => ({ dance: `${'e'.repeat(n >> 1)}o${'e'.repeat(Math.max(0, n - (n >> 1) - 1))}` }), breaks: 'Stretches that run on over the one different step. On both sides of it there are more than a billion ways.', catches: ['Adds up in 32 bits', 'try-every-cut'] },
    { name: 'Largest size, equal steps', size: 50000, make: (r, n) => ({ dance: 'a'.repeat(n) }), want: ({ dance }) => allEqual(dance.length), breaks: 'Comparing step by step. Every repeat of every length fits, and for each one all of it has to be read.', catches: ['try-every-cut', 'one-walk-for-every-half: python'], near: ['one-walk-for-every-half: js, java, cpp'] },
    { name: 'Largest size, two steps by chance', size: 50000, make: (r, n) => ({ dance: r.word(n, 'ab') }), breaks: 'Walking over the whole evening for each of the 25,000 halves: about a billion comparisons.', catches: ['try-every-cut', 'one-walk-for-every-half: python, js, cpp'], near: ['one-walk-for-every-half: java'] },
    { name: 'Largest size, longer and longer runs', size: 50000, make: (r, n) => { let dance = ''; for (let k = 1; dance.length < n; k++) dance += `${'a'.repeat(k)}b`; return { dance: dance.slice(0, n) } }, breaks: 'Spreading step by step from each post. The runs of equal steps have up to 315 letters, and each has posts of many halves.', catches: ['try-every-cut', 'one-walk-for-every-half: python'], near: ['one-walk-for-every-half: js, java, cpp'] },
    { name: 'Largest size, repeats at many distances', size: 50000, make: (r, n) => ({ dance: fibonacci(n) }), breaks: 'Trying all lengths for A and B. This evening repeats itself after 1, 2, 3, 5, 8, 13 steps and so on.', catches: ['try-every-cut', 'one-walk-for-every-half: python'], near: ['one-walk-for-every-half: js, java, cpp'] },
    { name: 'Largest size, one figure of 3,000 steps', size: 50000, make: (r, n) => { const figure = r.word(Math.min(3000, Math.max(1, n >> 2)), 'ab'); return { dance: figure.repeat(Math.ceil(n / figure.length)).slice(0, n) } }, breaks: 'Comparing whole figures step by step. Repeats of 3,000 steps begin at almost every place.', catches: ['try-every-cut', 'one-walk-for-every-half: python, js'], near: ['one-walk-for-every-half: java, cpp'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n > 8) return { dance: r.word(n, 'ab') }
    return { dance: r.chance(0.4) ? r.word(r.int(1, 3), 'abc').repeat(n).slice(0, n) : r.word(n, r.pick(['ab', 'aab', 'abc'])) }
  },
  worst: (n) => ({ dance: 'a'.repeat(2 * n) }),
  approaches: [{ code: { js: `
function countForms(dance) {
  const n = dance.length, P = 1000000007, Q = 998244353;
  // (x * y) % prime without leaving the range of exact numbers
  const times = (x, y, prime) => {
    const rest = (Math.imul(x, y) - Math.imul(Math.floor((x * y) / prime), prime)) | 0;
    return rest < 0 ? rest + prime : rest >= prime ? rest - prime : rest;
  };
  const prepare = (prime, base) => {                      //@ begin
    const prints = new Int32Array(n + 1), powers = new Int32Array(n + 1).fill(1);  //@ begin
    for (let i = 0; i < n; i++) {                         //@ begin
      prints[i + 1] = (times(prints[i], base, prime) + dance.charCodeAt(i)) % prime;  //@ begin
      powers[i + 1] = times(powers[i], base, prime);      //@ begin
    }
    return (i, j, size) => {
      const before = prints[i] - prints[j], after = prints[i + size] - prints[j + size];
      const moved = times(before < 0 ? before + prime : before, powers[size], prime);
      return moved === (after < 0 ? after + prime : after);
    };
  };
  const one = prepare(P, 911382323), two = prepare(Q, 972663749);  //@ begin
  const equal = (i, j, size) => one(i, j, size) && two(i, j, size);

  let jump = 1;
  const reach = (i, j, most, back) => {
    let size = 0, step = jump, grow = true;
    while (step > 0) {
      const shift = back ? -size - step : size;
      if (size + step <= most && equal(i + shift, j + shift, step)) size += step;
      else grow = false;
      step = grow ? step * 2 : step >> 1;
    }
    return size;
  };

  const begins = Array(n + 2).fill(0), ends = Array(n + 2).fill(0);  //@ begin
  for (let half = 1; 2 * half <= n; half++) {
    const need = (half + 1) >> 1;                         //@ post
    if (2 * jump <= need) jump *= 2;
    for (let post = 0; post + half < n; post = (Math.floor(post / half) + 1) * half) {  //@ post
      const other = post + half;                          //@ post
      if (dance[post] !== dance[other]) continue;         //@ post
      if (!(other + need <= n && equal(post, other, need))
        && !(post >= need && equal(post - need, other - need, need))) continue;
      const right = reach(post, other, n - other, false);  //@ spread
      const left = reach(post, other, post, true);        //@ spread
      if (left + right >= half) {                         //@ spread
        const first = post - left, last = post + right - half;  //@ mark
        begins[first]++;                                  //@ mark
        begins[last + 1]--;                               //@ mark
        ends[first + 2 * half]++;                         //@ mark
        ends[last + 2 * half + 1]--;                      //@ mark
      }
      post += right;                                      //@ spread
    }
  }

  let total = 0;
  for (let seam = 0; seam <= n; seam++) {                 //@ sum
    if (seam > 0) {
      begins[seam] += begins[seam - 1];                   //@ sum
      ends[seam] += ends[seam - 1];                       //@ sum
    }
    total += ends[seam] * begins[seam];                   //@ sum
  }
  return total;                                           //@ end
}
` } }],
}
