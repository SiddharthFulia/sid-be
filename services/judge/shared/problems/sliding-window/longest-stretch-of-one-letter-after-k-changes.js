// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'longestRow',
    takes: {
      flags: { type: 'string', label: 'Flags', letters: 'A-Z', lettersSay: 'only capital letters from A to Z', least: 1, upTo: 100000, most: 10 },
      k: { type: 'int', label: 'Spare flags k', min: 0, max: 100000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { flags: 'RYRBBGBRR', k: 1 }, out: 4, why: 'A new B in place of the G turns “BBGB” into four flags of one colour. R is the most frequent colour on the line, but with one spare flag it only comes to three.' },
    { in: { flags: 'YYYY', k: 2 }, out: 4, why: 'All flags have one colour already. The spare ones stay in the box, they cannot make the line longer.' },
    { in: { flags: 'GOOGOO', k: 1 }, out: 5, why: 'An O at place 3 joins two pairs. Using the spare flag right at the start, at place 0 or 1, would waste it.' },
    { in: { flags: 'WWVWWW', k: 0 }, out: 3, why: 'Without a spare flag, the longest row that hangs there already is the answer.' },
  ],
  cases: [
    { name: 'One flag, nothing to replace it', in: { flags: 'R', k: 0 } },
    { name: 'All colours different', in: { flags: 'ABCDEF', k: 2 } },
    { name: 'One foreign flag between two rows', in: { flags: 'RRRBRRR', k: 1 } },
    { name: 'The best row is at the end', in: { flags: 'ABCCDCC', k: 1 } },
    { name: 'Far more spare flags than flags', in: { flags: 'RGB', k: 100000 } },
    { name: 'The most frequent colour is spread out', in: { flags: 'RBRGRYRBBB', k: 1 } },
    { name: 'A new colour every two flags', in: { flags: 'AABBCCAADD', k: 1 } },
    { name: 'A long row early, short ones after it', in: { flags: 'TTTTSUSTSU', k: 1 } },
    { name: 'Two colours in turn', in: { flags: 'BRBRBRBR', k: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ flags: r.word(n, r.pick(['RB', 'RGB', 'RGB', 'RGBYO'])), k: n > 10 ? n >> 5 : r.int(0, 3) }),
  worst: (n) => ({ flags: Array.from({ length: n }, (_, i) => String.fromCharCode(65 + (i % 26))).join(''), k: n >> 1 }),
  approaches: [{ code: { js: `
function longestRow(flags, k) {
  const count = {};                                //@ begin
  let left = 0, most = 0;                          //@ begin
  for (let right = 0; right < flags.length; right++) {
    const flag = flags[right];
    count[flag] = (count[flag] ?? 0) + 1;          //@ count
    most = Math.max(most, count[flag]);            //@ count
    if (right - left + 1 - most > k) {             //@ count slide
      count[flags[left]]--;                        //@ slide
      left++;                                      //@ slide
    }
  }
  return flags.length - left;                      //@ end
}
` } }],
}
