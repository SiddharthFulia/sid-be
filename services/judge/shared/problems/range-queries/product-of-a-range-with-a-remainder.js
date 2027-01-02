// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const isPrime = (p) => { if (p < 2) return false; for (let d = 2; d * d <= p; d++) if (p % d === 0) return false; return true }
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'endFields',
    takes: {
      p: { type: 'int', label: 'Fields of the ring, a prime', min: 2, max: 1000000007 },
      cards: { type: 'int[]', label: 'Number on each card', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 8 },
      questions: { type: 'int[][]', label: 'First and last card', min: 0, max: 99999, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'int[]',
    valid({ p, cards, questions }) {
      if (!isPrime(p)) return `${p} is not a prime number.`
      for (const q of questions) {
        if (q.length !== 2) return 'Each question has two numbers: the first and the last card.'
        if (q[0] > q[1]) return 'The first card may not come after the last one.'
        if (q[1] >= cards.length) return `The last card has the place ${cards.length - 1}.`
      }
      return undefined
    },
  },
  examples: [
    { in: { p: 7, cards: [3, 5, 2, 14, 4, 6], questions: [[0, 2], [1, 4], [4, 5], [2, 2]] }, out: [2, 0, 3, 2], why: 'Cards 0 to 2: from 1 to 3, then 15 is field 1, then 2. Card 3 has a 14, and 14 steps of any size end on field 0. Cards 4 and 5: 4 · 6 = 24, and 24 = 3 · 7 + 3.' },
    { in: { p: 9973, cards: [9999, 8000, 1234], questions: [[0, 1], [2, 2], [0, 2]] }, out: [8540, 1234, 6872], why: 'A card with 9999 does the same as one with 26, because 9999 is one round and 26 more. 26 · 8000 = 208,000, and that is 20 rounds and 8540.' },
    { in: { p: 2, cards: [3, 4, 5], questions: [[0, 0], [0, 2], [2, 2]] }, out: [1, 0, 1], why: 'With two fields only one thing counts: whether there is an even number among the cards.' },
  ],
  hidden: [
    { name: 'One card, and it leads to 0', in: { p: 13, cards: [26], questions: [[0, 0]] }, breaks: 'Returning field 1 because the 26 is not a 0. It is twice round the ring of 13 fields.', catches: ['Leaves out the last card'] },
    { name: 'A zero between other cards', in: { p: 5, cards: [2, 0, 3, 4], questions: [[0, 0], [1, 1], [2, 3], [0, 3], [3, 3]] }, breaks: 'Dividing by a product that is 0. Behind the zero everything stays 0 then.', catches: ['Divides although there is a 0', 'Divides the two remainders'] },
    { name: 'A multiple between other cards', in: { p: 5, cards: [2, 10, 3, 4], questions: [[0, 0], [1, 1], [2, 3], [0, 3], [3, 3]] }, breaks: 'The same with a 10. For a ring of five fields it is a 0 as well.', catches: ['Only takes a 0 for a 0', 'Divides although there is a 0'] },
    { name: 'Two zeros and a gap', in: { p: 11, cards: [0, 7, 22, 9, 10], questions: [[1, 1], [0, 2], [3, 4], [1, 3], [2, 4]] }, breaks: 'Remembering only where the last zero was, or only the first one.', catches: ['Divides although there is a 0'] },
    { name: 'Just one field back each time', in: { p: 3, cards: [2, 2, 2, 2, 2], questions: [[0, 4], [0, 3], [1, 4], [4, 4], [2, 2]] }, breaks: 'Leaving out one end. With one card more or less the field is another one.', catches: ['Leaves out the last card'] },
    { name: 'The largest numbers', in: { p: 1000000007, cards: [999999999, 999999998, 1000000000, 999999999], questions: [[0, 3], [0, 2], [1, 3], [3, 3]] }, breaks: 'Products beyond 32 bits, and in JavaScript beyond 53 bits.', catches: ['Multiplies with 32 bits', 'Multiplies as plain numbers'] },
    { name: 'A thousand cards, by chance', size: 1000, make: (r, n) => ({ p: 1000000007, cards: r.ints(n, 0, 1000000000), questions: r.list(n, () => { const a = r.int(0, n - 1); return [a, r.int(a, n - 1)] }) }), breaks: 'Anything that is only right for small rings.', catches: ['Multiplies with 32 bits', 'Multiplies as plain numbers', 'Divides the two remainders'] },
    { name: 'Largest size, nearly all cards', size: 100000, make: (r, n) => ({ p: 1000000007, cards: r.ints(n, 2, 1000000000), questions: r.list(n, () => [r.int(0, Math.floor(n / 9)), n - 1 - r.int(0, Math.floor(n / 9))]) }), breaks: 'Following all cards for each question, almost 9 billion in all.', catches: ['card-after-card', 'Multiplies as plain numbers'] },
    { name: 'Largest size, back and forth', size: 100000, make: (r, n) => ({ p: 999999937, cards: Array(n).fill(999999936), questions: r.list(n, () => [r.int(0, Math.floor(n / 9)), n - 1 - r.int(0, Math.floor(n / 9))]) }), want: ({ p, questions }) => questions.map(([a, b]) => ((b - a) % 2 ? 1 : p - 1)), breaks: 'Following all cards again. The robot only jumps between field 1 and the last field.', catches: ['card-after-card', 'Leaves out the last card'] },
    { name: 'Largest size, zeros here and there', size: 100000, make: (r, n) => ({ p: 97, cards: r.list(n, (i) => (i % 150 === 75 ? 97 * r.int(0, 10) : r.int(1, 96))), questions: r.list(n, () => { const a = r.int(0, n - 1); return [a, Math.min(n - 1, a + r.int(0, 200))] }) }), breaks: 'Dividing by 0 after the first multiple of p. More than half of the questions have one in their range.', catches: ['Divides although there is a 0', 'Only takes a 0 for a 0'] },
  ],
  random: (r, n) => {
    const small = n === undefined, count = n ?? r.int(1, 8), p = r.pick(small ? [2, 3, 5, 7, 11, 13] : [1009, 1000003, 1000000007])
    return { p, cards: r.ints(count, 0, small ? 15 : 1000000000), questions: r.list(n ?? r.int(1, 5), () => { const a = r.int(0, count - 1), b = r.int(0, count - 1); return [Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ p: 1000000007, cards: Array(n).fill(3), questions: Array.from({ length: n }, () => [0, n - 1]) }),
  approaches: [{ code: { js: `
// a · b modulo p without a number above 2^53: b is split into two halves
function times(a, b, p) {
  return (((a * (b >> 15)) % p) * 32768 + a * (b & 32767)) % p;
}

function endFields(p, cards, questions) {
  const n = cards.length, zeros = [0], upto = [1], back = new Array(n + 1);  //@ begin
  for (let i = 0; i < n; i++) {
    const c = cards[i] % p;
    if (c === 0) {
      zeros.push(zeros[i] + 1);              //@ zero
      upto.push(upto[i]);                    //@ zero
    } else {
      zeros.push(zeros[i]);                  //@ multiply
      upto.push(times(upto[i], c, p));       //@ multiply
    }
  }
  back[n] = 1;
  for (let k = p - 2, x = upto[n]; k > 0; k >>= 1) {
    if (k & 1) back[n] = times(back[n], x, p);  //@ power
    x = times(x, x, p);                      //@ power
  }
  for (let i = n - 1; i >= 0; i--) {
    back[i] = times(back[i + 1], cards[i] % p || 1, p);  //@ backwards
  }
  return questions.map(([first, last]) => {  //@ done
    if (zeros[last + 1] > zeros[first]) return 0;  //@ count
    return times(upto[last + 1], back[first], p);  //@ divide
  });
}
` } }],
}
