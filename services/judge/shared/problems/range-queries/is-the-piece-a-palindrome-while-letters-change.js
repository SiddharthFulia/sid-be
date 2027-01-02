// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const turned = (text) => [...text].reverse().join('')
export default {
  level: 'hard',
  sections: ['advanced-strings', 'strings'],
  call: {
    kind: 'class',
    name: 'Fence',
    takes: {
      planks: { type: 'string', label: 'Colours of the planks', least: 1, upTo: 200000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 199999, least: 1, upTo: 100000, most: 7 },
    },
    does: { paint: { takes: { i: 'int', colour: 'char' } }, alike: { takes: { first: 'int', last: 'int' }, gives: 'bool' } },
    valid({ planks, calls }) {
      for (const [verb, a, b] of calls) {
        if (a < 0 || a >= planks.length || (verb === 'alike' && b >= planks.length)) return `Calls: the planks go from 0 to ${planks.length - 1}.`
        if (verb === 'alike' && a > b) return `Calls: alike ${a} ${b} ends before it begins.`
        if (verb === 'paint' && !/^[a-z]$/.test(b)) return 'Calls: a colour is one small letter.'
      }
      return undefined
    },
  },
  examples: [
    { in: { planks: 'rgbbgr', calls: [['alike', 0, 5], ['paint', 1, 'b'], ['alike', 0, 5], ['alike', 1, 3], ['paint', 4, 'b'], ['alike', 0, 5]] }, out: [true, null, false, true, null, true], why: 'After the first brush the fence is rbbbgr, and from the other side rgbbbr. The piece of planks 1 to 3 is bbb. When plank 4 is blue as well, the whole fence is alike again.' },
    { in: { planks: 'abab', calls: [['alike', 0, 3], ['alike', 0, 2], ['alike', 2, 3], ['alike', 2, 2]] }, out: [false, true, false, true], why: 'aba is the same from both sides, ab is not. A single plank always is.' },
  ],
  hidden: [
    { name: 'A single plank', in: { planks: 'q', calls: [['alike', 0, 0]] }, breaks: 'Code that needs a pair to compare. One plank is the same from both sides, whatever its colour is.' },
    { name: 'Two planks', in: { planks: 'ab', calls: [['alike', 0, 1], ['paint', 1, 'a'], ['alike', 0, 1]] }, breaks: 'A loop that ends when the two ends are neighbours. They still have to be compared.', catches: ['Leaves out the two planks in the middle', 'Forgets the new colours'] },
    { name: 'Equal ends, different inside', in: { planks: 'abca', calls: [['alike', 0, 3], ['alike', 1, 2]] }, breaks: 'Being content when the first and the last plank agree.', catches: ['Looks only at the two ends'] },
    { name: 'An even number of each colour', in: { planks: 'abcabc', calls: [['alike', 0, 5], ['alike', 0, 4], ['alike', 1, 4]] }, breaks: 'Counting colours. Each of them could be arranged in pairs here, but the planks stand where they stand.', catches: ['Only counts the colours'] },
    { name: 'A piece at the edge of the fence', in: { planks: 'deedxyz', calls: [['alike', 0, 3], ['alike', 1, 2], ['alike', 4, 6]] }, breaks: 'Mirroring around the middle of the whole fence. The piece has a middle of its own.', catches: ['Mirrors around the middle of the whole fence'] },
    { name: 'Painted there and back', in: { planks: 'abcba', calls: [['paint', 0, 'c'], ['paint', 4, 'c'], ['alike', 0, 4], ['paint', 0, 'a'], ['alike', 0, 4], ['paint', 0, 'c'], ['alike', 0, 4]] }, breaks: 'Adding a new colour without taking the old one out. After a few rounds the sums no longer belong to the planks.' },
    { name: 'Painted in the colour it had', in: { planks: 'aza', calls: [['paint', 1, 'z'], ['alike', 0, 2], ['paint', 0, 'z'], ['alike', 0, 2], ['alike', 0, 1]] }, breaks: 'Sums that change although nothing did. Also the first and the last letter of the alphabet are in here.', catches: ['Forgets the new colours'] },
    { name: 'Five hundred planks, painted in pairs', size: 500, make: 'random', breaks: 'Any slip with the weights, at any place of the fence.', catches: ['Forgets the new colours', 'Looks only at the two ends'] },
    { name: 'A fence made to fool 64 bits', size: 2048, make: (r, n) => { const k = 2 ** (2 * Math.floor((Math.log2(n) - 1) / 2) + 1); return { planks: range(0, k).map((i) => 'ab'[(i.toString(2).split('1').length - 1) % 2]).join(''), calls: [['alike', 0, k - 1], ['alike', 0, k / 2 - 1], ['alike', 0, Math.max(0, k / 4 - 1)]] } }, want: () => [false, true, false], breaks: 'Leaving out the prime because the numbers run over by themselves. For this row of a and b the sums agree then, with every odd base.', catches: ['Lets the numbers run over'] },
    { name: 'Largest size, all planks equal', size: 200000, make: (r, n) => ({ planks: 'a'.repeat(n), calls: range(0, Math.min(n, 100000)).map((i) => ['alike', i % Math.min(50, n >> 1), n - 1 - (i % Math.min(50, n >> 1))]) }), want: ({ calls }) => calls.map(() => true), breaks: 'Comparing from both ends. Nothing ever differs, so each question takes all 100,000 pairs.', catches: ['from-both-ends'] },
    { name: 'Largest size, one odd plank inside', size: 200000, make: (r, n) => ({ planks: 'z'.repeat(n), calls: range(0, Math.min(n, 100000)).map((i) => (i % 2 ? ['alike', 0, n - 1] : ['paint', (n >> 1) + 1, i % 4 ? 'z' : 'a'])) }), want: ({ calls }) => calls.map((c, i) => (i % 2 ? i % 4 === 3 : null)), breaks: 'Comparing from both ends, where the difference comes last. And working out new fingerprints after each brush.', catches: ['from-both-ends: js, python, java'], near: ['from-both-ends: cpp'] },
    { name: 'Largest size, painted in pairs', size: 200000, make: 'random', breaks: 'Sums that grow beyond 64 bits, or beyond the 53 bits of JavaScript, after many calls.', near: ['from-both-ends'] },
  ],
  random: (r, n = 0) => {
    if (!n) {
      const planks = r.word(r.int(1, 8), r.pick(['ab', 'abc'])), last = planks.length - 1
      return { planks, calls: r.list(r.int(1, 7), () => (r.chance(0.35) ? ['paint', r.int(0, last), r.pick(['a', 'b'])] : ['alike', ...[r.int(0, last), r.int(0, last)].sort((a, b) => a - b)])) }
    }
    const half = r.word(n >> 1, 'ab')
    let open = null
    const calls = r.list(Math.min(n, 100000), () => {
      if (open && r.chance(0.5)) { const again = open; open = null; return again }
      if (!open && r.chance(0.4)) { const i = r.int(0, n - 1), colour = r.pick(['a', 'b', 'z']); open = ['paint', n - 1 - i, colour]; return ['paint', i, colour] }
      const d = r.int(0, (n >> 1) - 1)
      return ['alike', d, n - 1 - d]
    })
    return { planks: half + (n % 2 ? 'm' : '') + turned(half), calls }
  },
  worst: (n) => ({ planks: 'a'.repeat(n), calls: range(0, Math.min(n, 100000)).map(() => ['alike', 0, n - 1]) }),
  approaches: [{ code: { js: `
// a and b are smaller than 2^30, and a * b would be too long for a number
const times = (a, b, p) => (((a * (b >> 15)) % p) * 32768 + a * (b & 32767)) % p;

class Print {
  constructor(digits, base, prime) {
    const n = digits.length;
    this.prime = prime;
    this.power = [1];
    for (let i = 1; i < n; i++) this.power.push(times(this.power[i - 1], base, prime));  //@ weigh
    this.left = [0, ...digits.map((d, i) => d * this.power[i])];           //@ build
    this.right = [0, ...digits.map((d, i) => d * this.power[n - 1 - i])];  //@ build
    for (let i = 1; i <= n; i++) {                                         //@ build
      const up = i + (i & -i);                                             //@ build
      if (up > n) continue;                                                //@ build
      this.left[up] += this.left[i];                                       //@ build
      this.right[up] += this.right[i];                                     //@ build
    }
  }
  add(i, more) {
    const n = this.power.length;
    const ahead = more * this.power[i], back = more * this.power[n - 1 - i];  //@ differ
    for (let cell = i + 1; cell <= n; cell += cell & -cell) {              //@ pass
      this.left[cell] += ahead;                                            //@ pass
      this.right[cell] += back;                                            //@ pass
    }
  }
  alike(first, last) {
    const { left, right, power, prime } = this;
    let ahead = 0, back = 0;
    for (let cell = last + 1; cell > 0; cell -= cell & -cell) {            //@ sum
      ahead += left[cell];                                                 //@ sum
      back += right[cell];                                                 //@ sum
    }
    for (let cell = first; cell > 0; cell -= cell & -cell) {               //@ sum
      ahead -= left[cell];                                                 //@ sum
      back -= right[cell];                                                 //@ sum
    }
    ahead = times(((ahead % prime) + prime) % prime, power[power.length - 1 - last], prime);  //@ match
    back = times(((back % prime) + prime) % prime, power[first], prime);   //@ match
    return ahead === back;                                                 //@ match
  }
}

class Fence {
  constructor(planks) {
    this.digits = Array.from(planks, (letter) => letter.charCodeAt(0) - 96);
    this.prints = [[739201846, 998244353], [315740923, 1000000007]].map(
      ([base, prime]) => new Print(this.digits, base, prime),
    );
  }
  paint(i, colour) {
    const digit = colour.charCodeAt(0) - 96;
    for (const print of this.prints) print.add(i, digit - this.digits[i]);  //@ differ
    this.digits[i] = digit;                                                //@ differ
  }
  alike(first, last) {
    return this.prints.every((print) => print.alike(first, last));         //@ match
  }
}
` } }],
}
