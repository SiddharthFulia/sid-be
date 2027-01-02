// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LIMIT = 1000000007
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function withAll(n, k) {
  const big = (a, e) => { let x = 1n; for (let i = 0; i < e; i++) x *= BigInt(a); return x }
  let sum = 0n, choose = 1n
  for (let out = 0; out <= k; out++) { sum += (out % 2 ? -1n : 1n) * choose * big(26 - out, n); choose = (choose * BigInt(k - out)) / BigInt(out + 1) }
  return Number(sum % BigInt(LIMIT))
}
const piecesOf = (run, size, k) => range(0, k).map((i) => run.slice(i, i + size))
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'bits'],
  call: {
    name: 'countStrips',
    takes: {
      boxes: { type: 'int', label: 'Boxes', min: 1, max: 25, most: 4 },
      words: { type: 'string[]', label: 'Words', least: 1, upTo: 8, most: 3 },
    },
    gives: 'int',
    valid({ words }) {
      if (words.some((word) => !/^[a-z]{1,10}$/.test(word))) return 'Words: each one needs 1 to 10 small letters from a to z.'
    },
  },
  examples: [
    { in: { boxes: 3, words: ['on', 'no'] }, out: 2, why: '“non” and “ono” hold both words. They share the letter in the middle.' },
    { in: { boxes: 4, words: ['oak', 'a'] }, out: 52, why: 'Every strip with “oak” has an a already. “oak” begins in the first or in the second box, and one box is free for 26 letters.' },
    { in: { boxes: 2, words: ['i', 'i'] }, out: 51, why: 'The i is given twice, but one is enough: 26 strips begin with i, 26 end with it, and “ii” must not count twice.' },
    { in: { boxes: 4, words: ['fig', 'plum'] }, out: 0, why: '“plum” takes all four boxes, and there is no “fig” in it.' },
  ],
  hidden: [
    { name: 'One box', in: { boxes: 1, words: ['x'] }, breaks: 'A start or an end that is off by one box. Only the strip “x” counts.' },
    { name: 'Too long for the strip', in: { boxes: 3, words: ['snow'] }, breaks: 'Counting before asking whether the word fits. It needs four boxes, and there are three: 0.' },
    { name: 'At the end of another word', in: { boxes: 4, words: ['card', 'ard', 'rd'] }, breaks: 'Looking only at the longest word that ends here, or only one step further. With the last letter of “card” both “ard” and “rd” are complete too.', catches: ['Misses a word that ends inside another', 'Looks only one step to the shorter beginnings'] },
    { name: 'In the middle of another word', in: { boxes: 5, words: ['plane', 'lan', 'an'] }, breaks: 'Looking for words only where a word of the list ends. After “plan” two shorter ones are complete.', catches: ['Misses a word that ends inside another', 'Looks only one step to the shorter beginnings'] },
    { name: 'Four words that end together', in: { boxes: 6, words: ['tuned', 'ned', 'ed', 'd'] }, breaks: 'Going only one step to the shorter beginnings. The last letter of “tuned” completes four words.', catches: ['Looks only one step to the shorter beginnings'] },
    { name: 'The same letter again', in: { boxes: 3, words: ['a', 'b'] }, breaks: 'Counting how many words were complete. “aab” has both, “aaa” has one of them three times.', catches: ['Counts finished words, not which ones'] },
    { name: 'One word, many places', in: { boxes: 4, words: ['ee'] }, breaks: 'Adding up the strips for each place of the word. “eeee” has it at three places and counts once.', catches: ['Puts the words side by side and fills the gaps'] },
    { name: 'A wrong letter that still helps', in: { boxes: 4, words: ['aab'] }, breaks: 'Beginning from nothing after a letter that does not fit. In “aaab” the third a is wrong, but the last two still count.', catches: ['Begins again after a letter that does not fit'] },
    { name: 'Words that share letters', in: { boxes: 4, words: ['ada', 'dad'] }, breaks: 'Beginning from nothing when a word is complete. “adad” and “dada” hold both words with two letters in common.', catches: ['Begins again after a complete word', 'Puts the words side by side and fills the gaps'] },
    { name: 'Three letters, all in', in: { boxes: 4, words: ['u', 'v', 'w'] }, breaks: 'Counting strips that hold at least one of the words. Here all three letters have to be there.', catches: ['Is content with one of the words', 'Counts finished words, not which ones'] },
    { name: '25 boxes, one word of 10 letters', size: 25, make: (r, n) => ({ boxes: Math.min(25, n), words: ['abcdefghij'.slice(0, Math.min(10, n))] }), breaks: 'Keeping the last nine letters of every strip: there are far too many different endings.', catches: ['Puts the words side by side and fills the gaps', 'Takes the remainder only at the end', 'remember-the-last-letters'] },
    { name: '25 boxes, eight single letters', size: 25, make: (r, n) => ({ boxes: Math.min(25, n), words: [...'stuvwxyz'] }), want: ({ boxes, words }) => withAll(boxes, words.length), breaks: 'Taking the remainder only at the end. The numbers on the way have up to 36 digits.', catches: ['Takes the remainder only at the end', 'Is content with one of the words'] },
    { name: '25 boxes, eight short words', size: 25, make: (r, n) => ({ boxes: Math.min(25, n), words: range(0, 8).map(() => r.word(3, 'abc')) }), breaks: 'Losing what a wrong letter or a complete word leaves behind. Over three letters that happens all the time.', catches: ['Begins again after a letter that does not fit', 'Begins again after a complete word', 'Takes the remainder only at the end'] },
    { name: '25 boxes, eight pieces of one run', size: 25, make: (r, n) => { const size = Math.max(1, Math.min(10, n >> 1)); return { boxes: Math.min(25, n), words: piecesOf(r.word(size + 7, 'abc'), size, 8) } }, breaks: 'Beginning from nothing when a word is complete. Each word shares nine of its ten letters with the next one.', catches: ['Begins again after a complete word', 'Puts the words side by side and fills the gaps', 'remember-the-last-letters'] },
  ],
  random(r, n = r.int(1, 4)) {
    const letters = r.pick(['ab', 'ab', 'abc'])
    return { boxes: Math.min(25, n), words: range(0, r.int(1, 3)).map(() => r.word(r.int(1, 3), letters)) }
  },
  approaches: [{ code: { js: `
function countStrips(boxes, words) {
  const limit = 1000000007;
  const letters = [...new Set(words.join(''))].map((letter) => letter.charCodeAt(0) - 97);
  const go = [new Int32Array(26)], seen = [0], link = [0];  //@ tree
  words.forEach((word, k) => {                            //@ tree
    let at = 0;                                           //@ tree
    for (const letter of word) {                          //@ tree
      const c = letter.charCodeAt(0) - 97;                //@ tree
      if (!go[at][c]) {                                   //@ tree
        go[at][c] = go.length;                            //@ tree
        go.push(new Int32Array(26));
        seen.push(0);
        link.push(0);
      }
      at = go[at][c];                                     //@ tree
    }
    seen[at] |= 1 << k;                                   //@ tree
  });

  const queue = [0];                                      //@ links
  for (const at of queue) {                               //@ links
    for (const c of letters) {                            //@ links
      const via = at ? go[link[at]][c] : 0, kid = go[at][c];  //@ links
      if (kid) {                                          //@ links
        link[kid] = via;                                  //@ links
        seen[kid] |= seen[via];                           //@ links
        queue.push(kid);                                  //@ links
      } else go[at][c] = via;                             //@ links
    }
  }

  const sets = 1 << words.length, others = 26 - letters.length;
  let ways = go.map(() => new Float64Array(sets));        //@ start
  ways[0][0] = 1;                                         //@ start
  for (let box = 0; box < boxes; box++) {
    const after = go.map(() => new Float64Array(sets));   //@ step
    for (let at = 0; at < go.length; at++) {              //@ step
      for (let have = 0; have < sets; have++) {           //@ step
        const count = ways[at][have];                     //@ step
        if (count === 0) continue;
        after[0][have] = (after[0][have] + count * others) % limit;  //@ step
        for (const c of letters) {                        //@ step
          const to = go[at][c], now = have | seen[to];    //@ step
          after[to][now] = (after[to][now] + count) % limit;  //@ step
        }
      }
    }
    ways = after;                                         //@ step
  }
  return ways.reduce((sum, row) => (sum + row[sets - 1]) % limit, 0);  //@ end
}
` } }],
}
