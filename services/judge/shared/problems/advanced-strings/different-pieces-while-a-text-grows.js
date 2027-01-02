// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['graph-search', 'strings'],
  call: {
    name: 'repertoire',
    takes: { sounds: { type: 'string', label: 'Sounds', least: 1, upTo: 150000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'long[]',
  },
  examples: [
    { in: { sounds: 'hallo' }, out: [1, 3, 6, 9, 14], why: 'The second l brings “hall”, “all” and “ll”. The l alone was known. The o at the end is new, and so are all five runs that end in it.' },
    { in: { sounds: 'papapa' }, out: [1, 3, 5, 7, 9, 11], why: 'From the third sound on each one brings two new runs: all that was heard, and the same without its first sound.' },
    { in: { sounds: 'ooo' }, out: [1, 2, 3], why: 'After three sounds the parrot knows “o”, “oo” and “ooo”. Each new o makes only the longest run longer.' },
  ],
  hidden: [
    { name: 'One sound', in: { sounds: 'q' }, breaks: 'Code that compares with an earlier sound without asking whether there is one.' },
    { name: 'A known sound in a new run', in: { sounds: 'mimo' }, breaks: 'Counting places instead of runs. The m and the i come twice, and after the third sound “m” counts once.', catches: ['Counts a run at every place again'] },
    { name: 'A pair comes again', in: { sounds: 'kokosk' }, breaks: 'Taking away only the last sound when it is known. With the second o the whole “ko” was known, not just the o.', catches: ['Asks only whether the last sound is known'] },
    { name: 'A run from the middle', in: { sounds: 'tralar' }, breaks: 'Comparing the end only with the beginning of the row. “ra” and “la” never stand in front.', catches: ['Compares only with the beginning of the row'] },
    { name: 'Two dots split', in: { sounds: 'abcbc' }, breaks: 'Turning a link to a dot that also stands for longer runs. “abc” and “bc” no longer end at the same places here.', catches: ['Never splits a dot'] },
    { name: 'The same sound all the time', in: { sounds: 'zzzzzz' }, breaks: 'Letting a run count as known only when its two places have no sound in common.', catches: ['Does not let the two places overlap'] },
    { name: 'Overlap of a longer run', in: { sounds: 'mamamam' }, breaks: 'The same with more sounds: “mamam” was heard from the first sound on and comes again from the third.', catches: ['Does not let the two places overlap'] },
    { name: '300 sounds of two kinds', size: 300, make: (r, n) => { const piece = r.word(Math.max(2, n >> 4), 'ab'); return { sounds: Array.from({ length: n }, (_, i) => (r.chance(0.05) ? 'b' : piece[i % piece.length])).join('') } }, breaks: 'Giving a twin the wrong arrows. Runs come again and again here, and dots split all the time.', catches: ['Never splits a dot', 'Compares only with the beginning of the row'] },
    { name: 'Largest size, one sound all through', size: 150000, make: (r, n) => ({ sounds: 'a'.repeat(n) }), want: ({ sounds }) => range(1, sounds.length + 1), breaks: 'Looking for the longest known ending from scratch. It is as long as the row without its last sound.', catches: ['all-runs-in-a-set', 'longest-known-ending'] },
    { name: 'Largest size, two sounds in turns', size: 150000, make: (r, n) => ({ sounds: 'ab'.repeat(n).slice(0, n) }), want: ({ sounds }) => range(0, sounds.length).map((i) => 2 * i + 1), breaks: 'Comparing every new sound with all earlier ones. That makes 11 billion comparisons for 299,999 runs.', catches: ['all-runs-in-a-set', 'longest-known-ending'] },
    { name: 'Largest size, half and half', size: 150000, make: (r, n) => ({ sounds: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)) }), want: ({ sounds }) => { const m = sounds.indexOf('b'); return range(0, sounds.length).map((i) => (i < m ? i + 1 : m + (i - m + 1) * (m + 1))) }, breaks: 'Keeping the total in 32 bits. Every b brings 75,001 new runs, 5.6 billion in the end, and each b but the first splits a dot.', catches: ['all-runs-in-a-set', 'longest-known-ending', 'Keeps the total in 32 bits'] },
    { name: 'Largest size, everything twice', size: 150000, make: (r, n) => { const half = r.word(n >> 1, 'abcd'); return { sounds: half + half + 'e'.repeat(n & 1) } }, breaks: 'Keeping the total in 32 bits, and letting the longest known ending start again at 0 in the second half.', catches: ['all-runs-in-a-set', 'longest-known-ending', 'Keeps the total in 32 bits'] },
    { name: 'Largest size, sounds by chance', size: 150000, make: 'random', breaks: 'Keeping the runs themselves. Nearly all of the 11 billion are different.', catches: ['all-runs-in-a-set', 'longest-known-ending', 'Keeps the total in 32 bits'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ sounds: r.word(n, n > 6 ? undefined : r.pick(['ab', 'ab', 'abc', 'abc'])) }),
  worst: (n) => ({ sounds: 'a'.repeat(n >> 1) + 'b'.repeat(n - (n >> 1)) }),
  approaches: [{ code: { js: `
function repertoire(sounds) {
  const most = 2 * sounds.length + 2;
  const arrows = new Int32Array(26 * most);               //@ begin
  const link = new Int32Array(most), longest = new Int32Array(most);  //@ begin
  let dots = 1, last = 0, total = 0;                      //@ begin
  const answer = [];                                      //@ begin
  link[0] = -1;                                           //@ begin
  for (let i = 0; i < sounds.length; i++) {
    const sound = sounds.charCodeAt(i) - 97, now = dots++;  //@ dot
    longest[now] = longest[last] + 1;                     //@ dot
    let dot = last;                                       //@ dot
    while (dot >= 0 && !arrows[26 * dot + sound]) {       //@ arrow
      arrows[26 * dot + sound] = now;                     //@ arrow
      dot = link[dot];                                    //@ arrow
    }
    if (dot >= 0) {
      const known = arrows[26 * dot + sound];
      if (longest[known] === longest[dot] + 1) {
        link[now] = known;                                //@ known
      } else {
        const twin = dots++;                              //@ twin
        arrows.copyWithin(26 * twin, 26 * known, 26 * known + 26);  //@ twin
        link[twin] = link[known];                         //@ twin
        longest[twin] = longest[dot] + 1;                 //@ twin
        link[known] = link[now] = twin;                   //@ twin
        while (dot >= 0 && arrows[26 * dot + sound] === known) {
          arrows[26 * dot + sound] = twin;                //@ twin
          dot = link[dot];                                //@ twin
        }
      }
    }
    total += longest[now] - longest[link[now]];           //@ count
    answer.push(total);                                   //@ count
    last = now;
  }
  return answer;                                          //@ end
}
` } }],
}
