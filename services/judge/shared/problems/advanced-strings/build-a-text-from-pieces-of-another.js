// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const SMALL = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'hard',
  sections: ['greedy', 'strings'],
  call: {
    name: 'fewestPastes',
    takes: {
      page: { type: 'string', label: 'Old page', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      message: { type: 'string', label: 'New message', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { page: 'papertape', message: 'pepper' }, out: 3, why: '“pe”, “p” and “per” stand on the page. Two pastes are not enough, because no piece with “pp” in it stands there.' },
    { in: { page: 'cocoa', message: 'coacoco' }, out: 2, why: 'First “coa” from the end of the page, then “coco” from its beginning. Pieces may be taken in any order.' },
    { in: { page: 'papertape', message: 'taped' }, out: -1, why: 'There is no d on the page.' },
  ],
  hidden: [
    { name: 'One letter each', in: { page: 'q', message: 'q' }, breaks: 'Counting only the cuts between pieces. One piece has no cut, but it has to be pasted as well.', catches: ['Forgets the last piece'] },
    { name: 'A letter is missing at the end', in: { page: 'copper', message: 'peppery' }, breaks: 'Going on with the next letter, or returning what was counted so far. There is no y on the page: -1.', catches: ['Counts a missing letter as a piece'] },
    { name: 'The same piece again', in: { page: 'ha', message: 'hahaha' }, breaks: 'Counting different pieces. “ha” is pasted three times, and each time counts.', catches: ['Counts each piece only once'] },
    { name: 'Further back it goes on longer', in: { page: 'lilac', message: 'lac' }, breaks: 'Staying at the first l of the page. From there only “l” fits, and from the second l on the whole message.', catches: ['Stays at the first place that begins right'] },
    { name: 'Gaps are not allowed', in: { page: 'melon', message: 'mln' }, breaks: 'Picking single letters in the order of the page. Each of the three has to be pasted by itself, because no two are neighbours.', catches: ['Skips letters of the page'] },
    { name: 'The longest piece is a trap', in: { page: 'ottto', message: 'totto' }, breaks: 'Beginning with the longest piece of all. “ott” leaves a t and an o alone, but “to” and “tto” are enough.', catches: ['Begins with the longest piece of all'] },
    { name: 'The same trap once more', in: { page: 'papaa', message: 'aapap' }, breaks: 'Taking “apa” first, because it is as long as any other. It leaves one a in front and one p behind: three pieces, and “aa” and “pap” are two.', catches: ['Begins with the longest piece of all'] },
    { name: 'The page is used up to its end', in: { page: 'noon', message: 'onnoon' }, breaks: 'Reading on behind the end of the page. “on” and “noon” end exactly there.', catches: ['Stays at the first place that begins right'] },
    { name: '200 letters of three kinds', size: 200, make: (r, n) => ({ page: r.word(n, 'abc'), message: r.word(n, 'abc') }), breaks: 'Every way of choosing that is not the longest piece each time. Some dozen pieces with 3 to 7 letters are needed.', catches: ['Stays at the first place that begins right', 'Begins with the longest piece of all'] },
    { name: 'A short page, a long message', size: 100000, make: (r, n) => ({ page: 'ab', message: 'ba'.repeat(n).slice(0, n) }), want: ({ message }) => (message.length >> 1) + 1, breaks: 'Taking “ba” for a piece of the page. First a b alone, then “ab” again and again, and with an even length an a at the end.', catches: ['Counts each piece only once'] },
    { name: 'Largest size, the letters in blocks', size: 100000, make: (r, n) => { const each = Math.ceil(n / 26); return { page: [...SMALL].map((c) => c.repeat(each)).join('').slice(0, n), message: [...SMALL.slice(0, Math.ceil(n / each))].reverse().join('').repeat(n).slice(0, n) } }, want: ({ message }) => message.length, breaks: 'Searching the whole page for every piece. Here each letter is a piece of its own, and 100,000 searches are needed.', catches: ['try-every-beginning'] },
    { name: 'Largest size, one long run', size: 100000, make: (r, n) => { const k = Math.min(400, n >> 1); return { page: `${'a'.repeat(n - 1)}b`, message: `${'a'.repeat(k)}b`.repeat(n).slice(0, n) } }, want: ({ message }) => Math.ceil(message.length / (message.indexOf('b') + 1)), breaks: 'Comparing 400 equal letters at each place of the page before the b shows that it was the wrong one.', catches: ['try-every-beginning'] },
    { name: 'Largest size, letters by chance', size: 100000, make: 'random', breaks: 'Searching with a scan. Most pieces have 3 or 4 letters, so about 30,000 of them are needed.', catches: ['try-every-beginning: python'], near: ['try-every-beginning: js, java, cpp'] },
    { name: 'Largest size, a few changed letters', size: 100000, make: (r, n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; const text = [...b.slice(0, n)], page = text.join(''); for (let i = 0; i < 300; i++) { const k = r.int(0, n - 1); text[k] = text[k] === 'a' ? 'b' : 'a' } return { page, message: text.join('') } }, breaks: 'Sorting or comparing endings letter by letter. This page repeats itself at many distances, and most pieces are hundreds of letters long.', near: ['try-every-beginning'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n <= 8) return { page: r.word(n, r.pick(['ab', 'abc', 'abc'])), message: r.word(r.int(1, 8), r.pick(['ab', 'ab', 'abc'])) }
    return { page: r.word(n, SMALL), message: r.word(n, SMALL) }
  },
  worst: (n) => { const k = Math.max(1, Math.min(20, n >> 2)); return { page: `${'a'.repeat(n - 1)}b`, message: `${'a'.repeat(k)}b`.repeat(n).slice(0, n) } },
  approaches: [{ code: { js: `
function sortedEndings(page) {
  const n = page.length, keys = new Float64Array(n), packed = new Float64Array(n);
  const rank = Int32Array.from(page, (letter) => letter.charCodeAt(0));
  const order = new Int32Array(n);
  for (let half = 0, count = 0; count < n; half = Math.max(1, 2 * half)) {
    for (let i = 0; i < n; i++) {
      const after = half && i + half < n ? rank[i + half] : 0;
      keys[i] = rank[i] * (n + 200) + after;
      packed[i] = keys[i] * n + i;
    }
    packed.sort();
    count = 0;
    for (let line = 0, before = -1; line < n; line++) {
      const i = packed[line] % n;
      if (keys[i] !== before) count++;
      before = keys[i];
      order[line] = i;
      rank[i] = count;
    }
  }
  return order;
}

function fewestPastes(page, message) {
  const n = page.length, order = sortedEndings(page);     //@ sort
  const codes = new Uint8Array(n + 1);
  for (let i = 0; i < n; i++) codes[i] = page.charCodeAt(i);

  const first = (low, high, size, code) => {
    while (low < high) {
      const middle = (low + high) >> 1;
      if (codes[Math.min(n, order[middle] + size)] < code) low = middle + 1;
      else high = middle;
    }
    return low;
  };

  let low = 0, high = n, size = 0, pastes = 1;            //@ begin
  for (const letter of message) {
    const code = letter.charCodeAt(0);
    let start = first(low, high, size, code);             //@ narrow
    let end = first(start, high, size, code + 1);         //@ narrow
    if (start === end && size > 0) {                      //@ narrow
      size = 0;                                           //@ paste
      pastes++;                                           //@ paste
      start = first(0, n, 0, code);                       //@ paste
      end = first(start, n, 0, code + 1);                 //@ paste
    }
    if (start === end) return -1;                         //@ none
    low = start;                                          //@ keep
    high = end;                                           //@ keep
    size++;                                               //@ keep
  }
  return pastes;                                          //@ end
}
` } }],
}
