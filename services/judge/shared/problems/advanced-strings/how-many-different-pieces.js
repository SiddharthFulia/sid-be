// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  call: {
    name: 'countPieces',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 20000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'barbara' }, out: 21, why: 'There are 28 ways to cut out a piece. But a comes three times, b, r, “ba”, “ar” and “bar” come twice each. That leaves 28 − 7 = 21 different ones.' },
    { in: { text: 'kiwi' }, out: 9, why: 'Of the 10 pieces only the letter i comes twice.' },
    { in: { text: 'mmmmm' }, out: 5, why: 'All pieces of one length are equal here, so each of the lengths 1 to 5 gives one stamp.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'q' } },
    { name: 'Two equal letters', in: { text: 'oo' } },
    { name: 'All letters different', in: { text: 'mirage' } },
    { name: 'A word twice', in: { text: 'cancan' } },
    { name: 'Two letters in turn', in: { text: 'hahaha' } },
    { name: 'The same piece far apart', in: { text: 'plumxyzplum' } },
    { name: 'A piece three times', in: { text: 'tatatar' } },
    { name: 'The first line is shared by all others', in: { text: 'eeeeee' } },
    { name: 'All pieces twice but the longest', in: { text: 'abcabdabcabe' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(1, 7)) {
    const piece = r.word(r.int(1, n > 20 ? 200 : 3), n > 20 ? 'abcde' : 'abc')
    let text = ''
    while (text.length < n) text += r.chance(0.6) ? piece : r.word(r.int(1, n > 20 ? 60 : 3), 'abcd')
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function sortEndings(text) {
  const n = text.length;
  const rank = Array.from(text, (letter) => letter.charCodeAt(0));
  for (let size = 1; ; size *= 2) {
    const keys = rank.map((r, i) => {
      const after = i + size < n ? rank[i + size] : 0;
      return (r * (n + 200) + after) * n + i;
    });
    keys.sort((a, b) => a - b);
    let groups = 0, last = -1;
    for (const key of keys) {
      const pair = Math.floor(key / n);
      if (pair !== last) groups++;
      last = pair;
      rank[key % n] = groups;
    }
    if (groups === n) return keys.map((key) => key % n);
  }
}

function commonBeginnings(text, order) {
  const n = text.length, line = [], shared = new Array(n).fill(0);
  order.forEach((i, k) => { line[i] = k; });
  let same = 0;
  for (let i = 0; i < n; i++) {
    if (line[i] === 0) continue;
    const j = order[line[i] - 1];
    while (Math.max(i, j) + same < n && text[i + same] === text[j + same]) same++;
    shared[line[i]] = same;
    same = Math.max(0, same - 1);
  }
  return shared;
}

function countPieces(text) {
  const order = sortEndings(text);                        //@ sort
  const same = commonBeginnings(text, order);             //@ same
  let count = 0;
  for (let k = 0; k < order.length; k++) {
    count += text.length - order[k] - same[k];            //@ new
  }
  return count;                                           //@ end
}
` } }],
}
