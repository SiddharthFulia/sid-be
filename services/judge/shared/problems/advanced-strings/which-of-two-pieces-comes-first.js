// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => `${n} ${n === 1 ? 'letter' : 'letters'}`
const anyPiece = (r, n) => { const a = r.int(0, n - 1); return [a, r.int(a, n - 1)] }
const anyQuestions = (r, n, q) => Array.from({ length: q }, () => [...anyPiece(r, n), ...anyPiece(r, n)])
const longQuestions = (r, n, q, apart) => Array.from({ length: q }, () => {
  const a = r.int(0, Math.min(40, n >> 3)), c = a + apart, far = n - 1 - c, cut = r.int(0, Math.min(40, n >> 3))
  const ends = [a + Math.max(0, far - cut), c + Math.max(0, far - r.int(0, Math.min(40, n >> 3)))]
  return r.chance(0.5) ? [a, ends[0], c, ends[1]] : [c, ends[1], a, ends[0]]
})
const mirrored = (n) => { const out = ['a']; for (let i = 1; i < n; i++) out.push(i % 2 ? (out[i >> 1] === 'a' ? 'b' : 'a') : out[i >> 1]); return out.join('') }
export default {
  level: 'hard',
  sections: ['binary-search', 'strings'],
  call: {
    name: 'whichFirst',
    takes: {
      tape: { type: 'string', label: 'Tape', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      questions: { type: 'int[][]', label: 'Questions', min: 0, max: 99999, least: 1, upTo: 90000, most: 4 },
    },
    gives: 'int[]',
    valid({ tape, questions }) {
      if (questions.some((q) => q.length !== 4)) return 'Questions: each needs the two ends of both labels, such as [0, 2, 4, 5].'
      const odd = questions.find(([a, b, c, d]) => a > b || c > d)
      if (odd) return `Questions: in [${odd.join(', ')}] a label ends before it begins.`
      if (questions.some((q) => Math.max(...q) >= tape.length)) return `Questions: the last place of the tape is ${tape.length - 1}.`
    },
  },
  examples: [
    { in: { tape: 'gogogos', questions: [[2, 6, 0, 4], [2, 5, 0, 3], [3, 3, 1, 5]] }, out: [2, 0, 1], why: '“gogos” and “gogog” differ only in their last letter, and g comes before s. “gogo” from place 2 and from place 0 is the same. “o” is the beginning of “ogogo”, so the shorter one goes in front.' },
    { in: { tape: 'pampelmus', questions: [[3, 5, 0, 2], [4, 5, 5, 7]] }, out: [2, 1], why: '“pam” goes before “pel”, because a comes before e. “el” goes before “lmu”. That both use the same l of the tape does no harm.' },
    { in: { tape: 'zebra', questions: [[0, 0, 1, 4], [1, 3, 1, 1]] }, out: [2, 2], why: 'A single z goes behind “ebra”, for the letter counts before the length. “ebr” goes behind “e”.' },
  ],
  hidden: [
    { name: 'One letter', in: { tape: 'm', questions: [[0, 0, 0, 0]] }, breaks: 'Code that always names a winner. A label is equal to itself.' },
    { name: 'The short one goes in front', in: { tape: 'hopshop', questions: [[4, 6, 0, 3], [0, 3, 4, 6]] }, breaks: 'Going on behind the end of the shorter label. “hop” is the beginning of “hops”, and behind it the tape is over.', catches: ['Puts the longer one in front when one begins the other'] },
    { name: 'The long one goes in front', in: { tape: 'yakoo', questions: [[0, 0, 1, 4], [1, 3, 2, 2]] }, breaks: 'Comparing the lengths before the letters. “akoo” has four letters and goes before “y”.', catches: ['Puts the shorter one in front in any case'] },
    { name: 'Only the last letters differ', in: { tape: 'catcan', questions: [[0, 2, 3, 5], [3, 5, 0, 2]] }, breaks: 'Leaving out the letter at the end. “cat” and “can” agree in all letters but that one.', catches: ['Leaves out the last letter of each label'] },
    { name: 'The same labels, other neighbours', in: { tape: 'tintinto', questions: [[0, 2, 3, 5], [3, 4, 6, 7]] }, breaks: 'Comparing the rest of the tape. “tin” and “tin” are equal, whatever is printed behind them.', catches: ['Compares the rest of the tape'] },
    { name: 'The larger number, the smaller word', in: { tape: 'bazaar', questions: [[1, 2, 2, 3], [0, 1, 1, 2], [3, 5, 0, 2]] }, breaks: 'Comparing fingerprints by size. They tell only whether two labels are equal, not which one is smaller.', catches: ['Compares the fingerprints by size'] },
    { name: 'Two words with one fingerprint', in: { tape: 'toadsmoke', questions: [[0, 4, 4, 8]] }, breaks: 'A prime that is too small. With base 31 and the prime 1,009, “toa” and “smo” get the same fingerprint.', catches: ['Takes a prime that is too small'] },
    { name: '400 letters that repeat', size: 400, make: (r, n) => { const piece = r.word(Math.max(2, n >> 5), 'ab'); return { tape: Array.from({ length: n }, (_, i) => (r.chance(0.01) ? 'b' : piece[i % piece.length])).join(''), questions: [...longQuestions(r, n, n >> 1, piece.length), ...anyQuestions(r, n, n >> 1)] } }, breaks: 'Halving that is off by one. Most of these labels differ somewhere deep inside.', catches: ['Leaves out the last letter of each label', 'Compares the rest of the tape', 'Compares the fingerprints by size'] },
    { name: 'Largest size, letters by chance', size: 100000, make: (r, n) => ({ tape: r.word(n, 'ab'), questions: anyQuestions(r, n, Math.floor(n * 0.9)) }), breaks: 'A prime that is too small. Each question compares about 17 pairs of fingerprints, so a wrong match comes up hundreds of times.', catches: ['Takes a prime that is too small'] },
    { name: 'Largest size, one letter all through', size: 100000, make: (r, n) => ({ tape: 'a'.repeat(n), questions: longQuestions(r, n, Math.floor(n * 0.9), 1) }), want: ({ questions }) => questions.map(([a, b, c, d]) => (b - a === d - c ? 0 : b - a < d - c ? 1 : 2)), breaks: 'Comparing letter by letter. The labels have about 99,960 letters, and no letter ever differs.', catches: ['letter-by-letter'] },
    { name: 'Largest size, one other letter', size: 100000, make: (r, n) => ({ tape: `${'a'.repeat(n - 30 > 5 ? n - 30 : n - 2)}b${'a'.repeat(n - 30 > 5 ? 29 : 1)}`, questions: longQuestions(r, n, Math.floor(n * 0.9), 2) }), breaks: 'Comparing letter by letter. The only difference comes behind nearly 100,000 letters.', catches: ['letter-by-letter'] },
    { name: 'Largest size, one piece many times', size: 100000, make: (r, n) => { const long = Math.max(2, Math.min(300, n >> 2)), piece = r.word(long, 'abcd'); return { tape: piece.repeat(Math.ceil(n / long)).slice(0, n), questions: longQuestions(r, n, Math.floor(n * 0.9), long) } }, breaks: 'Comparing letter by letter. The second label begins one piece later, so both agree up to the end of the shorter one.', catches: ['letter-by-letter'] },
    { name: 'Largest size, a tape of mirror images', size: 100000, make: (r, n) => ({ tape: mirrored(n), questions: Array.from({ length: Math.floor(n * 0.9) }, () => { let size = 1; while (size * 8 <= n && (size < 1024 || r.chance(0.5))) size *= 2; const a = r.int(0, (n >> 1) / size - 1 | 0) * size, c = r.int(0, (n >> 1) / size - 1 | 0) * size; return [a, a + size - 1 + r.int(0, size - 1), c, c + size - 1 + r.int(0, size - 1)] }) }), breaks: 'Letting the fingerprint run over 32 bits. On this tape a stretch of 1,024 letters and the same with a and b changed round get one fingerprint, for every base.', catches: ['Lets the fingerprints run over 32 bits'], near: ['letter-by-letter: python, java'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ tape: r.word(n, r.pick(['ab', 'ab', 'abc', 'a'])), questions: anyQuestions(r, n, n > 20 ? Math.max(1, Math.floor(n * 0.9)) : r.int(1, 4)) }),
  worst: (n) => ({ tape: 'a'.repeat(n), questions: Array.from({ length: Math.max(1, Math.floor(n * 0.9)) }, () => [0, n - 2, 1, n - 1]) }),
  approaches: [{ code: { js: `
// Two primes just below 2 ** 26: every product stays below 2 ** 53 and is exact.
const PRIMES = [67108859, 67108837];

function whichFirst(tape, questions) {
  const n = tape.length;
  const tables = PRIMES.map((prime) => {
    const base = 1000 + Math.floor(Math.random() * 60000000);
    const prints = new Int32Array(n + 1), power = new Int32Array(n + 1).fill(1);  //@ begin
    for (let i = 0; i < n; i++) {                         //@ build
      prints[i + 1] = (prints[i] * base + tape.charCodeAt(i)) % prime;  //@ build
      power[i + 1] = (power[i] * base) % prime;           //@ build
    }
    return { prime, prints, power };
  });
  // Both fingerprints are subtracted at once, so that one product is enough.
  const equal = (a, c, size) => tables.every(({ prime, prints, power }) => {  //@ half
    const moved = (prints[a] - prints[c]) * power[size];  //@ half
    return (prints[a + size] - prints[c + size] - moved) % prime === 0;  //@ half
  });

  return questions.map(([a, b, c, d]) => {                //@ end
    const one = b - a + 1, two = d - c + 1, most = Math.min(one, two);
    let low = 0, high = most;
    while (low < high) {                                  //@ half
      const middle = (low + high + 1) >> 1;               //@ half
      if (equal(a, c, middle)) low = middle;              //@ half same
      else high = middle - 1;                             //@ other
    }
    if (low < most) return tape[a + low] < tape[c + low] ? 1 : 2;  //@ differ
    return one === two ? 0 : one < two ? 1 : 2;           //@ length
  });
}
` } }],
}
