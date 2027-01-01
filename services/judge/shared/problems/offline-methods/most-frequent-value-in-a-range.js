// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
export default {
  level: 'very hard',
  sections: ['range-queries'],
  call: {
    name: 'favouriteWords',
    takes: {
      said: { type: 'int[]', label: 'Words, by their numbers', min: 1, max: 1000000, least: 1, upTo: 20000, most: 10 },
      spans: { type: 'int[][]', label: 'Questions: [first, last]', min: 0, max: 19999, least: 1, upTo: 20000, most: 5 },
    },
    gives: 'int[]',
    valid({ said, spans }) {
      for (const s of spans) {
        if (s.length !== 2) return 'Questions: each one needs two places, such as [1, 4].'
        if (s[0] > s[1]) return `Questions: ${s[0]} lies behind ${s[1]}.`
        if (s[1] >= said.length) return `Questions: there is no place ${s[1]}. The last one is ${said.length - 1}.`
      }
    },
  },
  examples: [
    { in: { said: [3, 1, 3, 2, 2, 1, 3, 3, 1, 3], spans: [[1, 9], [3, 8], [2, 5], [4, 6]] }, out: [3, 1, 2, 1], why: 'From place 1 to 9 word 3 comes four times. From 3 to 8 all three words come twice, so the smallest number counts, and that is 1.' },
    { in: { said: [7, 7, 5], spans: [[0, 2], [1, 2], [1, 1]] }, out: [7, 5, 7], why: 'With all three places 7 is ahead. In the last two 7 and 5 are level, and 5 is the smaller number.' },
  ],
  cases: [
    { name: 'A single word', in: { said: [9], spans: [[0, 0]] } },
    { name: 'All words the same', in: { said: [4, 4, 4, 4, 4, 4], spans: [[0, 5], [2, 3], [5, 5]] } },
    { name: 'All words different', in: { said: [6, 2, 9, 4, 8, 1, 7], spans: [[0, 6], [0, 4], [2, 3], [4, 4], [4, 6]] } },
    { name: 'Second in each block, first in all', in: { said: [1, 1, 5, 2, 2, 5, 3, 3, 5], spans: [[0, 8], [0, 5], [3, 8]] } },
    { name: 'The ends decide', in: { said: [8, 8, 1, 2, 1, 2, 3, 1, 8, 8, 5, 6], spans: [[1, 9], [0, 8], [2, 7], [0, 9]] } },
    { name: 'A late word draws level and is smaller', in: { said: [6, 6, 6, 2, 9, 2, 9, 2], spans: [[0, 7], [0, 6], [1, 7], [2, 7]] } },
    { name: 'An early word draws level and is smaller', in: { said: [2, 9, 2, 6, 6, 6, 9, 2, 9], spans: [[0, 8], [1, 8], [0, 7], [1, 1], [2, 7]] } },
    { name: 'The same question twice', in: { said: [1, 2, 2, 3, 3, 3, 1, 1], spans: [[3, 7], [0, 7], [3, 7], [1, 4]] } },
    { name: 'The largest number', in: { said: [1000000, 999999, 1000000, 999999, 1], spans: [[0, 4], [0, 2], [1, 3], [3, 4]] } },
  ],
  large: [1000, 20000],
  random(r, size) {
    const n = size ?? r.int(1, 10), kinds = size === undefined ? r.pick([2, 3, 5]) : r.pick([40, 400]), wide = size === undefined ? 1 : 997
    return {
      said: r.list(n, () => wide * r.int(1, kinds)),
      spans: r.list(size ?? r.int(1, 5), () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b)] }),
    }
  },
  worst: (n) => ({ said: range(0, n).map((i) => 1 + ((i * 7919) % 211)), spans: range(0, n).map((q) => [(q * 31) % (n >> 2), n - 1 - ((q * 17) % (n >> 2))]) }),
  approaches: [{ code: { js: `
function favouriteWords(said, spans) {
  const n = said.length, size = Math.floor(Math.sqrt(n)), places = new Map();
  const rank = said.map((w, i) => {
    if (!places.has(w)) places.set(w, []);
    return places.get(w).push(i) - 1;                    //@ places
  });
  const winner = [];
  for (let start = 0; start + size <= n; start += size) {
    const count = new Map(), row = [];
    let word = 0, times = 0;
    for (let i = start; i < n; i++) {
      const w = said[i], c = (count.get(w) ?? 0) + 1;    //@ table
      count.set(w, c);
      if (c > times || (c === times && w < word)) [word, times] = [w, c];
      if ((i + 1) % size === 0) row.push([word, times]);   //@ table
    }
    winner.push(row);
  }
  return spans.map(([first, last]) => {                  //@ end
    const b = Math.ceil(first / size), c = Math.floor((last + 1) / size);
    let word = 0, times = 0;                             //@ start
    if (b < c) [word, times] = winner[b][c - 1 - b];     //@ middle
    for (let i = first; i < Math.min(b * size, last + 1); i++) {
      const w = said[i], own = places.get(w);
      let k = rank[i] + times - (w < word ? 1 : 0);      //@ left
      for (; k < own.length && own[k] <= last; k++) {
        [word, times] = [w, k - rank[i] + 1];            //@ leftwin
      }
    }
    for (let i = Math.max(b, c) * size; i <= last; i++) {
      const w = said[i], own = places.get(w);
      let k = rank[i] - times + (w < word ? 1 : 0);      //@ right
      for (; k >= 0 && own[k] >= first; k--) {
        [word, times] = [w, rank[i] - k + 1];            //@ rightwin
      }
    }
    return word;                                         //@ read
  });
}
` } }],
}
