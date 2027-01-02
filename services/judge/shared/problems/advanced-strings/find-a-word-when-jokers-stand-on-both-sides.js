// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['number-theory', 'strings'],
  call: {
    name: 'whereItFits',
    takes: {
      book: { type: 'string', label: 'Book', least: 1, upTo: 150000, most: 10, letters: 'a-z?', lettersSay: 'only small letters, and ? for one that is washed out' },
      note: { type: 'string', label: 'Note', least: 1, upTo: 75000, most: 6, letters: 'a-z?', lettersSay: 'only small letters, and ? for one that is washed out' },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { book: 'be?dbad?e', note: 'b?d' }, out: [0, 4], why: 'At place 0 the b agrees, and the other two meet a washed out letter. At place 4 stands “bad”. At place 6 the d of the book is no b.' },
    { in: { book: 'sail?r', note: '?a' }, out: [0, 3], why: 'At place 0 the a agrees. At place 3 the l meets the washed out letter of the note, and the a meets the one of the book.' },
    { in: { book: 'fog', note: 'f?ggy' }, out: [], why: 'The note has five signs and the book only three.' },
  ],
  hidden: [
    { name: 'One washed out sign', in: { book: '?', note: 'w' }, breaks: 'Comparing a washed out letter of the book like any other sign.', catches: ['Takes ? in the book for a letter'] },
    { name: 'The note is longer', in: { book: '??', note: '???' }, breaks: 'Reading over the end of the book. Nothing there speaks against the note, but it does not fit in.' },
    { name: 'As long as the book', in: { book: 'anch?r', note: 'an?hor' }, breaks: 'Forgetting the last place. Here it is the first one as well.', catches: ['Forgets the last place', 'Takes ? on the note for a letter'] },
    { name: 'Agreeing is not handed on', in: { book: 't?o?', note: 'tot' }, breaks: 'The search with borders. What agreed with the note need not agree with a piece of the note further in front.', catches: ['Searches with borders'] },
    { name: 'The differences cancel out', in: { book: 'mnnm', note: 'nm' }, breaks: 'Adding up differences that are not squared. At place 0 they are −1 and +1, which makes 0.', catches: ['Adds the differences without squares'] },
    { name: 'The same backwards', in: { book: 'tubebut', note: 'but' }, breaks: 'Forgetting to turn the note round, or turning it where it is not needed. “tub” at place 0 is the note read backwards.', catches: ['Reads the note backwards'] },
    { name: 'Places that overlap', in: { book: 'aaaaa', note: 'a?a' }, breaks: 'Going on behind the end of a place that fits. The next one begins one letter later.', catches: ['Jumps on by the whole note'] },
    { name: '200 signs of few kinds', size: 200, make: (r, n) => ({ book: r.word(n, 'ab??'), note: r.word(Math.min(4, n), 'ab?') }), breaks: 'Every rule that treats ? as a letter on one side, or trusts what agreed before.', catches: ['Searches with borders', 'Takes ? in the book for a letter', 'Takes ? on the note for a letter', 'Jumps on by the whole note'] },
    { name: 'Largest size, one wrong letter at last', size: 150000, make: (r, n) => ({ book: 'z'.repeat(n), note: `${'z'.repeat(Math.max(0, (n >> 1) - 1))}y` }), want: () => [], breaks: 'Comparing letter by letter: 75,000 letters agree at each place before the last one does not. And the sum of squares is 1 everywhere, while its parts are near 50 million.', catches: ['place-by-place: python, js, cpp'], near: ['place-by-place: java'] },
    { name: 'Largest size, nothing left on the note', size: 150000, make: (r, n) => ({ book: 'a'.repeat(n), note: '?'.repeat(n >> 1) }), want: ({ book, note }) => range(0, book.length - note.length + 1), breaks: 'Comparing letter by letter, because every place fits to the end. All 75,001 places are right.', catches: ['place-by-place: python, js, cpp'], near: ['place-by-place: java'] },
    { name: 'Largest size, two letters in turn', size: 150000, make: (r, n) => ({ book: 'qr'.repeat(n).slice(0, n), note: 'q?'.repeat(n).slice(0, n >> 1) }), breaks: 'Comparing letter by letter. Every second place fits, and there all 75,000 signs have to be read.', catches: ['place-by-place: python, js'], near: ['place-by-place: java, cpp'] },
    { name: 'Largest size, copied from the book', size: 150000, make(r, n) { const book = r.word(n, 'abcdefghijklmnopqrstuvwxyz'), m = n >> 1, at = r.int(0, n - m), wet = (text) => [...text].map((c) => (r.chance(0.3) ? '?' : c)).join(''); return { book: wet(book), note: wet(book.slice(at, at + m)) } }, breaks: 'Taking a washed out letter for a wrong one. There is exactly one place, and about half of all pairs meet a ? there.' },
    { name: 'Largest size, a short note', size: 150000, make: (r, n) => ({ book: r.word(n, 'ab????'), note: r.word(Math.min(5, n), 'ab?') }), breaks: 'Going on by more than one place. Many places fit, and they overlap.' },
  ],
  random(r, n = r.int(1, 8)) {
    return { book: r.word(n, r.pick(['ab?', 'ab??', 'abc?'])), note: r.word(Math.max(1, n > 8 ? n >> 1 : r.int(1, r.chance(0.1) ? 6 : Math.min(4, n))), r.pick(['ab?', 'abc?'])) }
  },
  worst: (n) => ({ book: 'z'.repeat(n), note: `${'z'.repeat(Math.max(0, (n >> 1) - 1))}y` }),
  approaches: [{ code: { js: `
function whereItFits(book, note) {
  const n = book.length, m = note.length;
  if (m > n) return [];                                   //@ long
  const number = (x) => (x === '?' ? 0 : x.charCodeAt(0) - 96);
  const a = Array.from(book, number), b = Array.from(note, number).reverse();  //@ numbers
  let size = 1;
  while (size < n) size *= 2;
  const half = size >> 1, cos = new Float64Array(half), sin = new Float64Array(half);
  for (let t = 0; t < half; t++) {
    cos[t] = Math.cos((2 * Math.PI * t) / size);
    sin[t] = Math.sin((2 * Math.PI * t) / size);
  }
  const waves = (row, power) => {
    const re = new Float64Array(size), im = new Float64Array(size);
    row.forEach((x, i) => { re[i] = x ? x ** power : 0; });
    for (let gap = half, step = 1; gap > 0; gap >>= 1, step *= 2) {
      for (let i = 0; i < size; i++) {
        if (i & gap) continue;
        const j = i + gap, t = (i & (gap - 1)) * step, x = re[i] - re[j], y = im[i] - im[j];
        re[i] += re[j];
        im[i] += im[j];
        re[j] = x * cos[t] + y * sin[t];
        im[j] = y * cos[t] - x * sin[t];
      }
    }
    return [re, im];
  };

  const re = new Float64Array(size), im = new Float64Array(size);
  for (const [p, q, times] of [[2, 0, 1], [1, 1, -2], [0, 2, 1]]) {  //@ product
    const [u, v] = waves(a, p), [x, y] = waves(b, q);     //@ product
    for (let i = 0; i < size; i++) {                      //@ product
      re[i] += times * (u[i] * x[i] - v[i] * y[i]);       //@ product
      im[i] += times * (u[i] * y[i] + v[i] * x[i]);       //@ product
    }
  }
  for (let gap = 1, step = half; gap < size; gap *= 2, step >>= 1) {  //@ read
    for (let i = 0; i < size; i++) {                      //@ read
      if (i & gap) continue;
      const j = i + gap, t = (i & (gap - 1)) * step;
      const x = re[j] * cos[t] - im[j] * sin[t], y = re[j] * sin[t] + im[j] * cos[t];
      re[j] = re[i] - x;
      im[j] = im[i] - y;
      re[i] += x;
      im[i] += y;
    }
  }
  const found = [];                                       //@ read
  for (let place = 0; place + m <= n; place++) {          //@ read
    if (re[place + m - 1] / size < 0.5) found.push(place);  //@ read
  }
  return found;                                           //@ end
}
` } }],
}
