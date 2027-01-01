// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['sliding-window', 'advanced-strings'],
  call: {
    name: 'figuresThatReturn',
    takes: {
      dance: { type: 'string', label: 'Dance', least: 1, upTo: 100000, most: 10, letters: 'a-i', lettersSay: 'only the steps a to i' },
      k: { type: 'int', label: 'Steps in a figure', min: 1, max: 9, most: 5 },
    },
    gives: 'string[]',
  },
  examples: [
    { in: { dance: 'cacacbcacb', k: 3 }, out: ['cac', 'acb'], why: 'cac begins at the places 0, 2 and 6, acb at 3 and 7. All other figures of three steps come once.' },
    { in: { dance: 'aaaa', k: 2 }, out: ['aa'], why: 'aa begins at 0, 1 and 2. The copies share steps, and still the figure is named once.' },
    { in: { dance: 'abcdab', k: 3 }, out: [], why: 'The figures are abc, bcd, cda and dab. ab comes twice, but it has only two steps.' },
    { in: { dance: 'gh', k: 4 }, out: [], why: 'The whole dance is shorter than a figure.' },
  ],
  same: 'any order',
  cases: [
    { name: 'One step', in: { dance: 'e', k: 1 } },
    { name: 'Figures of one step', in: { dance: 'abcabca', k: 1 } },
    { name: 'Two copies share most steps', in: { dance: 'aaa', k: 2 } },
    { name: 'Two copies share one step', in: { dance: 'ababa', k: 3 } },
    { name: 'Two copies side by side', in: { dance: 'bcdbcd', k: 3 } },
    { name: 'The second copy ends the dance', in: { dance: 'fgabcfg', k: 2 } },
    { name: 'The whole dance is one figure', in: { dance: 'abab', k: 4 } },
    { name: 'All nine steps, k is 9', in: { dance: 'abcdefghiabcdefghi', k: 9 } },
    { name: 'Four copies of one figure', in: { dance: 'ihihihih', k: 2 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => (n > 10 ? { dance: r.word(n, 'abcdefghi'), k: r.int(4, 6) } : { dance: r.word(n, r.pick(['ab', 'abc'])), k: r.int(1, 4) }),
  worst: (n) => ({ dance: 'i'.repeat(n), k: 9 }),
  approaches: [{ code: { js: `
function figuresThatReturn(dance, k) {
  const times = new Map(), found = [];        //@ begin
  const top = 10 ** (k - 1);                  //@ begin
  let number = 0;
  for (let i = 0; i < dance.length; i++) {
    const digit = dance.charCodeAt(i) - 96;
    number = number % top * 10 + digit;       //@ move
    if (i < k - 1) continue;                  //@ wait
    const count = (times.get(number) ?? 0) + 1;
    times.set(number, count);                 //@ note
    if (count === 2) {
      found.push(dance.slice(i - k + 1, i + 1));   //@ second
    }
  }
  return found;                               //@ end
}
` } }],
}
