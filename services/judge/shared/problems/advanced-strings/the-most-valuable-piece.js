// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => `${n} letter${n === 1 ? '' : 's'}`
const bestOf = (n, places) => { let best = n; for (let k = 1; k <= n; k++) best = Math.max(best, k * places(k)); return best }
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'strings'],
  call: {
    name: 'bestWorth',
    takes: { melody: { type: 'string', label: 'Melody', least: 1, upTo: 100000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'long',
  },
  examples: [
    { in: { melody: 'geeeeec' }, out: 9, why: '“eee” begins at three places, 3 · 3 = 9. “eeee” has two places and is worth 8, the single e five places and is worth 5.' },
    { in: { melody: 'dadadad' }, out: 10, why: '“dadad” begins at the first and at the third note. That is 5 · 2, one more than “dad” with its three places.' },
    { in: { melody: 'solfa' }, out: 5, why: 'No note comes twice, so the whole melody is worth most: 5 · 1.' },
  ],
  hidden: [
    { name: 'One note', in: { melody: 'g' }, breaks: 'Looking only at motifs with two places or more. One note is the whole melody and worth 1.', catches: ['Forgets motifs with a single place'] },
    { name: 'All notes different', in: { melody: 'cdefgab' }, breaks: 'The same mistake in a longer melody. Nothing repeats, so the whole melody with its one place is worth 7.', catches: ['Forgets motifs with a single place'] },
    { name: 'Places that overlap', in: { melody: 'rumrumr' }, breaks: 'Going on behind a place that was found. “rumr” begins at two places with one note in common.', catches: ['Counts only places that do not overlap'] },
    { name: 'Four equal notes', in: { melody: 'eeee' }, breaks: 'Multiplying by the shaded lines instead of the places. Two shaded lines below each other belong to three places.', catches: ['Multiplies by the shaded lines instead of the places'] },
    { name: 'Seven equal notes', in: { melody: 'eeeeeee' }, breaks: 'Taking the longest motif that comes twice. It is worth 6 · 2, but four notes at four places are worth 16.', catches: ['Takes the longest motif that comes twice'] },
    { name: 'Neither long nor frequent', in: { melody: 'fagagagagagb' }, breaks: 'Opening a width at its own line when wider ones were closed. “agagag” with three places is worth 18, and its rectangle begins above them.', catches: ['Multiplies by the shaded lines instead of the places', 'Takes the longest motif that comes twice'] },
    { name: 'Two groups of equal notes', in: { melody: 'ccccxccc' }, breaks: 'Counting the places in one group only. “cc” has three of them in front of the x and two behind it, worth 10 in all.', catches: ['Takes the longest motif that comes twice'] },
    { name: '200 notes of two kinds', size: 200, make: (r, n) => { const piece = r.word(Math.max(2, n >> 4), 'ab'); return { melody: Array.from({ length: n }, (_, i) => (r.chance(0.02) ? 'b' : piece[i % piece.length])).join('') } }, breaks: 'Closing a rectangle too early or too late. A motif comes again and again here, with a wrong note now and then.', catches: ['Multiplies by the shaded lines instead of the places'] },
    { name: 'Largest size, one note all through', size: 100000, make: (r, n) => ({ melody: 'e'.repeat(n) }), want: ({ melody }) => bestOf(melody.length, (k) => melody.length - k + 1), breaks: 'Keeping the worth in 32 bits. Half of the notes at half of the places are worth 2,500,050,000.', catches: ['motif-by-motif', 'Keeps the worth in 32 bits'] },
    { name: 'Largest size, one wrong note', size: 100000, make: (r, n) => { const at = Math.min(300, n >> 1); return { melody: `${'e'.repeat(at)}f${'e'.repeat(n - 1 - at)}` } }, want: ({ melody }) => { const a = melody.indexOf('f'), b = melody.length - 1 - a; return bestOf(melody.length, (k) => Math.max(0, a - k + 1) + Math.max(0, b - k + 1)) }, breaks: 'The same in a melody that is not quite so even: the worth is a little under 2.5 billion.', catches: ['motif-by-motif', 'Keeps the worth in 32 bits'] },
    { name: 'Largest size, two notes in turns', size: 100000, make: (r, n) => ({ melody: 'do'.repeat(n).slice(0, n) }), want: ({ melody }) => bestOf(melody.length, (k) => Math.floor((melody.length - k) / 2) + 1), breaks: 'Comparing endings letter by letter. Neighbours in the sorted list agree for up to 99,998 notes.', catches: ['motif-by-motif'] },
    { name: 'Largest size, a refrain of 300 notes', size: 100000, make: (r, n) => { const p = Math.min(300, n >> 1), piece = `${r.word(p - 1, 'abc')}d`; return { melody: piece.repeat(Math.ceil(n / p)).slice(0, n) } }, want: ({ melody }) => { const p = melody.indexOf('d') + 1; return bestOf(melody.length, (k) => Math.floor((melody.length - k) / p) + 1) }, breaks: 'Cutting out every motif. Most of them are far longer than the refrain, and each comes again 300 notes later.', catches: ['motif-by-motif'] },
    { name: 'Largest size, notes by chance', size: 100000, make: 'random', breaks: 'Collecting all motifs of each length. There are 100,000 lengths, and nearly all motifs are different.', catches: ['motif-by-motif'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n <= 7) return { melody: r.word(n, r.pick(['ab', 'ab', 'aab', 'abc'])) }
    return { melody: r.word(n, 'abcde') }
  },
  worst: (n) => ({ melody: Array.from({ length: n }, (_, i) => (i % 3 ? 'a' : 'b')).join('') }),
  approaches: [{ code: { js: `
function bestWorth(melody) {
  const n = melody.length, keys = new Float64Array(n), packed = new Float64Array(n);
  let rank = Array.from(melody, (letter) => letter.charCodeAt(0));  //@ sort
  const order = new Int32Array(n);
  for (let size = 1, count = 0; count < n; size *= 2) {   //@ sort
    const half = size >> 1;
    for (let i = 0; i < n; i++) {
      const after = half && i + half < n ? rank[i + half] : 0;
      keys[i] = rank[i] * (n + 200) + after;              //@ sort
      packed[i] = keys[i] * n + i;
    }
    packed.sort();                                        //@ sort
    count = 0;
    for (let line = 0, before = -1; line < n; line++) {
      const i = packed[line] % n;
      if (keys[i] !== before) count++;
      before = keys[i];
      order[line] = i;
      rank[i] = count;                                    //@ sort
    }
  }

  const same = new Int32Array(n + 1);                     //@ share
  for (let i = 0, k = 0; i < n; i++) {                    //@ share
    k = Math.max(0, k - 1);
    if (rank[i] === 1) {
      k = 0;
      continue;
    }
    const above = order[rank[i] - 2];
    while (Math.max(i, above) + k < n && melody[i + k] === melody[above + k]) k++;
    same[rank[i] - 1] = k;
  }

  let best = n;                                           //@ share
  const starts = [], heights = [];                        //@ share
  for (let line = 1; line <= n; line++) {
    let start = line;                                     //@ next
    const height = same[line];                            //@ next
    while (heights.length && heights[heights.length - 1] >= height) {  //@ next
      start = starts.pop();                               //@ close
      best = Math.max(best, heights.pop() * (line - start + 1));  //@ close
    }
    if (height) {                                         //@ next
      starts.push(start);                                 //@ open
      heights.push(height);                               //@ open
    }
  }
  return best;                                            //@ end
}
` } }],
}
