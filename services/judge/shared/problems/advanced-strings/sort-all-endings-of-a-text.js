// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['sorting'],
  call: {
    name: 'sortEndings',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 20000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'papaya' }, out: [5, 1, 3, 0, 2, 4], why: 'The order is “a”, “apaya”, “aya”, “papaya”, “paya”, “ya”. They start at 5, 1, 3, 0, 2 and 4.' },
    { in: { text: 'eee' }, out: [2, 1, 0], why: 'Each ending is the beginning of the next longer one, so the shortest comes first.' },
    { in: { text: 'pepper' }, out: [1, 4, 0, 3, 2, 5], why: 'The order is “epper”, “er”, “pepper”, “per”, “pper”, “r”. Between “epper” and “er” the second letter decides.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'q' } },
    { name: 'Two letters in order', in: { text: 'no' } },
    { name: 'All letters equal', in: { text: 'aaaaaaa' } },
    { name: 'All letters different, falling', in: { text: 'zigfed' } },
    { name: 'A piece again and again', in: { text: 'abababa' } },
    { name: 'The first two letters are not enough', in: { text: 'tatatar' } },
    { name: 'Equal for five letters', in: { text: 'seasideseasick' } },
    { name: 'The longest one comes first', in: { text: 'aaaab' } },
    { name: 'The last letter is the smallest', in: { text: 'bbbba' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 7)) {
    const piece = r.word(r.int(1, n > 20 ? 30 : 3), n > 20 ? 'abcd' : 'abc')
    let text = ''
    while (text.length < n) text += r.chance(0.7) ? piece : r.word(r.int(1, 3), 'abcdr')
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function seat(places, rank, most) {
  const start = new Array(most + 2).fill(0);
  for (const r of rank) start[r + 1]++;
  for (let r = 0; r <= most; r++) start[r + 1] += start[r];
  const order = new Array(rank.length);
  for (const i of places) {
    order[start[rank[i]]] = i;                            //@ seat
    start[rank[i]]++;                                     //@ seat
  }
  return order;
}

function sortEndings(text) {
  const n = text.length;
  let rank = Array.from(text, (letter) => letter.charCodeAt(0));
  let order = seat(rank.keys(), rank, 255);               //@ begin
  for (let size = 0; ; ) {
    const after = (i) => (i + size < n ? rank[i + size] : 0);
    const fresh = new Array(n).fill(1);
    for (let k = 1; k < n; k++) {
      const a = order[k - 1], b = order[k];
      const same = rank[a] === rank[b] && after(a) === after(b);
      fresh[b] = fresh[a] + (same ? 0 : 1);               //@ number
    }
    rank = fresh;
    const most = rank[order[n - 1]];
    if (most === n) return order;                         //@ end
    size = 2 * size || 1;
    const places = [];
    for (let i = n - size; i < n; i++) places.push(i);    //@ second
    for (const i of order) if (i >= size) places.push(i - size);   //@ second
    order = seat(places, rank, most);
  }
}
` } }],
}
