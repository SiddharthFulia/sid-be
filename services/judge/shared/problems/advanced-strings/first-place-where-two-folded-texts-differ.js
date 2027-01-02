// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const M = 94906249, N = 94906247, NONE = { a: 0, b: 0, u: 1, v: 1, size: 0 }
const join = (x, y) => ({ a: (x.a * y.u + y.a) % M, b: (x.b * y.v + y.b) % N, u: (x.u * y.u) % M, v: (x.v * y.v) % N, size: x.size + y.size })
const copies = (x, times) => { let all = NONE; for (; times > 0; times = Math.floor(times / 2)) { if (times % 2) all = join(all, x); x = join(x, x) } return all }
const newPart = (times = 1) => ({ times, items: [], upTo: [NONE] })
const put = (part, item) => { part.items.push(item); part.upTo.push(join(part.upTo.at(-1), copies(item.one, item.times))) }
const letterItem = (sign, times) => ({ label: sign, one: { a: sign.charCodeAt(0), b: sign.charCodeAt(0), u: 7919, v: 104729, size: 1 }, times })
function fold(note) {
  const open = [newPart()], starts = []
  let number = 0
  for (const [i, sign] of [...note].entries()) {
    if (/\d/.test(sign)) { number = 10 * number + Number(sign); continue }
    if (sign === '[') { open.push(newPart(number)); starts.push(i) }
    else if (sign === ']') { const inner = open.pop(); put(open.at(-1), { label: note.slice(starts.pop(), i + 1), one: inner.upTo.at(-1), times: inner.times, inner }) }
    else put(open.at(-1), letterItem(sign, Math.max(number, 1)))
    number = 0
  }
  return open[0]
}
function beginning(part, m) {
  const short = (times, { label, inner }) => `${times > 1 || inner ? times : ''}${label}`
  let used = ''
  let all = NONE
  while (m > 0) {
    let k = 0
    while (k < part.items.length && part.upTo[k + 1].size <= m) k++
    all = join(all, part.upTo[k])
    m -= part.upTo[k].size
    used += part.items.slice(0, k).map((item) => short(item.times, item)).join('')
    if (!m) break
    const item = part.items[k], { one, inner } = item, times = Math.floor(m / one.size)
    if (times) { all = join(all, copies(one, times)); used += short(times, item) }
    m %= one.size
    part = inner
  }
  return { all, used }
}
const same = (x, y) => x.a === y.a && x.b === y.b && x.size === y.size
function place({ first, second }) {
  const one = fold(first), two = fold(second), sizes = [one, two].map((part) => part.upTo.at(-1).size)
  let low = 0, high = Math.min(...sizes)
  while (low < high) { const middle = Math.ceil((low + high) / 2); if (same(beginning(one, middle).all, beginning(two, middle).all)) low = middle; else high = middle - 1 }
  return low === sizes[0] && low === sizes[1] ? 0 : low + 1
}
function twins(r, n, most) {
  let one = r.word(2, 'ab'), two = one, size = 2
  for (let tries = 0; tries < 60; tries++) {
    const k = r.int(2, 4), x = r.pick(['a', 'b', 'c']), way = r.int(0, 3)
    const [a, b, long] = way === 0 ? [`${k}[${one}]`, k === 4 ? `2[2[${two}]]` : `${k}[${two}]`, size * k]
      : way === 1 ? [`${k}[${x}${one}]`, `${x}${k - 1}[${two}${x}]${two}`, (size + 1) * k]
        : way === 2 ? [`${one}${k}[${one}]`, `${k + 1}[${two}]`, size * (k + 1)] : [`${one}${x.repeat(k)}`, `${two}${k}${x}`, size + k]
    if (Math.max(a.length, b.length) > n || long > most) continue
    ;[one, two] = r.chance(0.5) ? [a, b] : [b, a]
    size = long
  }
  return [one, two]
}
const filled = (n, [one, two]) => { const d = n - two.length; return d > 0 && one.length + `${d}c`.length <= n ? [`${one}${d}c`, `${two}${'c'.repeat(d)}`] : [one, two] }
const thue = (n, x = 'a', y = 'b') => range(0, n).map((i) => (i.toString(2).replace(/0/g, '').length % 2 ? y : x)).join('')
const QUICK = `
const P = 1000000007, Q = 1000000009, B = 911382323, C = 972663749;
const NONE = [0, 0, 1, 1, 0];  // two fingerprints, two powers, number of letters

// (x * y) % prime without leaving the range of exact numbers
const times = (x, y, prime) => {
  const rest = (Math.imul(x, y) - Math.imul(Math.floor((x * y) / prime), prime)) | 0;
  return rest < 0 ? rest + prime : rest >= prime ? rest - prime : rest;
};
const join = (x, y) => [
  (times(x[0], y[2], P) + y[0]) % P,
  (times(x[1], y[3], Q) + y[1]) % Q,
  times(x[2], y[2], P),
  times(x[3], y[3], Q),
  x[4] + y[4],
];
const repeat = (x, copies) => {
  let all = NONE;
  for (; copies > 0; copies >>= 1) {                      //@ add
    if (copies & 1) all = join(all, x);                   //@ add
    x = join(x, x);                                       //@ add
  }
  return all;
};

const fold = (note) => {
  const open = [{ copies: 1, one: [], inner: [], upTo: [NONE] }];
  let number = 0;
  for (const sign of note) {
    if (sign >= '0' && sign <= '9') {
      number = 10 * number + Number(sign);
      continue;
    }
    if (sign === '[') {                                   //@ open
      open.push({ copies: number, one: [], inner: [], upTo: [NONE] });  //@ open
    } else {
      let inner = null, one = [sign.charCodeAt(0), sign.charCodeAt(0), B, C, 1];  //@ letter
      let copies = Math.max(number, 1);                   //@ letter
      if (sign === ']') {
        inner = open.pop();                               //@ close
        one = inner.upTo.at(-1);                          //@ close
        copies = inner.copies;                            //@ close
      }
      const part = open.at(-1);                           //@ add
      part.one.push(one);                                 //@ add
      part.inner.push(inner);                             //@ add
      part.upTo.push(join(part.upTo.at(-1), repeat(one, copies)));  //@ add
    }
    number = 0;
  }
  return open[0];
};

const beginning = (part, m) => {
  let all = NONE;
  while (m > 0) {                                         //@ walk
    let k = 0;                                            //@ walk
    while (k < part.one.length && part.upTo[k + 1][4] <= m) k++;  //@ walk
    all = join(all, part.upTo[k]);                        //@ walk
    m -= part.upTo[k][4];                                 //@ walk
    if (m > 0) {                                          //@ walk
      const one = part.one[k], size = one[4];
      all = join(all, repeat(one, Math.floor(m / size)));
      m %= size;
      part = part.inner[k];
    }
  }
  return all;
};

function firstDifference(first, second) {
  const one = fold(first), two = fold(second);
  const sizes = [one.upTo.at(-1)[4], two.upTo.at(-1)[4]];
  let low = 0, high = Math.min(...sizes);                 //@ begin
  while (low < high) {
    const middle = Math.floor((low + high + 1) / 2);      //@ half
    const x = beginning(one, middle), y = beginning(two, middle);
    if (x[0] === y[0] && x[1] === y[1]) low = middle;     //@ agree
    else high = middle - 1;                               //@ differ
  }
  return low === sizes[0] && low === sizes[1] ? 0 : low + 1;  //@ end
}
`
export default {
  level: 'very hard',
  sections: ['two-pointers', 'stacks-and-queues'],
  call: {
    name: 'firstDifference',
    takes: {
      first: { type: 'string', label: 'First note', least: 1, upTo: 5000, most: 10, letters: 'a-z0-9\\[\\]', lettersSay: 'only small letters, digits and the brackets [ ]' },
      second: { type: 'string', label: 'Second note', least: 1, upTo: 5000, most: 10, letters: 'a-z0-9\\[\\]', lettersSay: 'only small letters, digits and the brackets [ ]' },
    },
    gives: 'long',
    valid(input) {
      for (const [name, note] of [['First note', input.first], ['Second note', input.second]]) {
        if (/\d\]|\d$/.test(note)) return `${name}: after each number there must be a letter or an opening bracket.`
        if (/(^|\D)0/.test(note)) return `${name}: numbers begin with 1 to 9.`
        if (/(^|[^\d])\[/.test(note)) return `${name}: before each opening bracket there must be a number.`
        if (/\[\]/.test(note)) return `${name}: no pair of brackets may be empty.`
        if ((note.match(/\d+/g) ?? []).some((number) => Number(number) > 1e9)) return `${name}: each number is 1,000,000,000 at most.`
        let depth = 0
        for (const sign of note) { depth += sign === '[' ? 1 : sign === ']' ? -1 : 0; if (depth < 0) break }
        if (depth) return `${name}: each opening bracket needs a closing one.`
        if (fold(note).upTo.at(-1).size > MOST) return `${name}: written out it may have at most 1,000,000,000,000,000 letters.`
      }
    },
  },
  examples: [
    { in: { first: '2[ab2c]', second: 'abc2[cab]' }, out: 8, why: 'Written out they are abccabcc and abccabcab. Seven letters agree, then c meets a.' },
    { in: { first: '6[ok]', second: 'o5[ko]k' }, out: 0, why: 'Both stand for okokokokokok. The brackets begin at different places, but that is not seen in the light.' },
    { in: { first: '12x', second: '4[3x]x' }, out: 13, why: 'The first one is x for 12 seconds and then goes out, the second one for 13.' },
  ],
  hidden: [
    { name: 'One signal each', in: { first: 'a', second: 'a' }, breaks: 'Searching for a difference where there is none.' },
    { name: 'The first second', in: { first: 'x2y', second: 'y2x' }, breaks: 'Counting from 0. The very first signals differ, and that is second 1.', catches: ['Counts the seconds from 0'] },
    { name: 'A number before a single letter', in: { first: '3[a2b]', second: 'abbabba2b' }, breaks: 'Reading a number only if a bracket follows. `2b` stands for two b.', catches: ['Skips numbers before single letters', 'Compares the notes sign by sign'] },
    { name: 'Brackets at different places', in: { first: 'ab4[cab]c', second: '5[abc]' }, breaks: 'Comparing bracket with bracket. Both show abc five times.', catches: ['Compares the notes sign by sign', 'Leaves out what follows whole copies'] },
    { name: 'One is the beginning of the other', in: { first: '10[ab]', second: '5[abab]a' }, breaks: 'Saying 0 because nothing differs. The first lamp goes out after 20 seconds, the second one shines on.', catches: ['Forgets that one may end first', 'Takes only the last digit of a number'] },
    { name: 'Brackets inside brackets', in: { first: '2[2[2[ab]c]d]', second: 'ababcababcd2[2[ab]c]c' }, breaks: 'Mixing up which bracket is closed. 21 letters agree, then the outer d is missing.' },
    { name: '60 signs, the same text twice', size: 60, make: (r, n) => { const [first, second] = twins(r, n, 5000); return { first, second } }, want: () => 0, breaks: 'Any slip with the lengths or with copies that are cut off in the middle.', catches: ['Compares the notes sign by sign', 'Skips numbers before single letters'] },
    { name: '60 signs, a letter added', size: 60, make: (r, n) => { const [first, second] = twins(r, n - 1, 5000); return { first, second: `${second}x` } }, want: ({ first }) => fold(first).upTo.at(-1).size + 1, breaks: 'Forgetting the lengths. All seconds of the first program agree.', catches: ['Forgets that one may end first'] },
    { name: 'A billion times a million', size: 5000, make: () => ({ first: '1000000000[1000000x]', second: '1000000[1000000000x]' }), want: () => 0, breaks: 'Writing out, or going from letter to letter. There are 10^15 of them.', catches: ['letter-by-letter'] },
    { name: 'Only the very last second', size: 5000, make: () => ({ first: '1000000000[1000000x]', second: '999999999[1000000x]999999xy' }), want: () => MOST, breaks: 'Giving up after some time, or numbers of 32 bits. The lamps agree for 30 million years, except in the last second.', catches: ['letter-by-letter', 'Takes only the last digit of a number'] },
    { name: 'Made against overflow', size: 4096, make: (r, n) => ({ first: thue(n), second: thue(n, 'b', 'a') }), want: () => 1, breaks: 'Letting the fingerprints overflow. For these two texts they come out equal for many beginnings, for every base.', catches: ['Lets the fingerprints overflow'] },
    { name: 'Made against overflow, in brackets', size: 4096, make: (r, n) => { const long = 2 ** Math.floor(Math.log2(Math.max(1, n - 4))); return { first: `x3[${thue(long)}]`, second: `x3[${thue(long, 'b', 'a')}]` } }, want: () => 2, breaks: 'Letting the fingerprints overflow. The remainder of a prime number does not have this weakness.', catches: ['Lets the fingerprints overflow'] },
    { name: 'Largest size, folded in two ways', size: 5000, make: (r, n) => { const [first, second] = filled(n, twins(r, Math.max(2, n - 5), 1e13)); return { first, second } }, want: () => 0, breaks: 'Going from letter to letter. The texts are equal to the end, and the brackets hardly ever begin together.', catches: ['letter-by-letter'] },
    { name: 'Largest size, one letter in the middle', size: 5000, make: (r, n) => { const size = Math.max(5, (n >> 1) - 3), [a, b] = twins(r, size, 1e13), [c, d] = twins(r, size, 1e13); return { first: `${a}xy${c}`, second: `${b}2x${d}` } }, want: (input) => place(input), breaks: 'Going from letter to letter. Before and behind this one second all is equal.', catches: ['letter-by-letter', 'Skips numbers before single letters'] },
    { name: 'Largest size, deep brackets', size: 5000, make: (r, n) => { const two = Math.min(45, Math.max(0, Math.floor((n - 2) / 3))), rest = Math.max(0, Math.floor((n - 2 - 3 * two) / 3)), more = (n - 2 - 3 * two) - 3 * rest; return { first: `${'1['.repeat(rest)}${'2['.repeat(two)}ab${']'.repeat(rest + two)}${'c'.repeat(Math.max(0, more))}`, second: `${'2['.repeat(two)}ab${']'.repeat(two)}${'c'.repeat(Math.max(0, more))}` } }, want: () => 0, breaks: 'A function that calls itself for each bracket. Here more than 1,600 lie inside each other.', catches: ['letter-by-letter'] },
  ],
  random(r, n = r.int(2, 10)) {
    const [first, second] = twins(r, Math.max(5, n), 400)
    return r.chance(0.4) ? { first, second } : { first, second: second.replace(/[abc](?=[^abc]*$)/, r.pick(['a', 'b', 'c'])) }
  },
  approaches: [{ code: { js: QUICK } }],
}
