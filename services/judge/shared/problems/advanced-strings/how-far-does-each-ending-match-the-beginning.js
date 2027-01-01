// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'matchLengths',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'cocacococa' }, out: [10, 0, 1, 0, 3, 0, 4, 0, 1, 0], why: 'From place 4 on the text reads “cococa”. The start reads “cocaco”. The first three letters agree, the fourth does not.' },
    { in: { text: 'dodo' }, out: [4, 0, 2, 0], why: 'From place 2 on both letters agree, then the text is over.' },
    { in: { text: 'tulip' }, out: [5, 0, 0, 0, 0], why: 'The t does not come again, so nothing else begins like the text.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'k' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two equal letters', in: { text: 'ee' }, breaks: 'A comparison that runs past the end of the text, because no two letters ever differ.' },
    { name: 'All letters equal', in: { text: 'aaaaaa' }, breaks: 'Code that trusts the twin beyond the end of the stretch.', catches: ['Trusts the twin beyond the end of the stretch', 'Gives the border of each beginning instead'] },
    { name: 'One other letter at the end', in: { text: 'aaaaab' }, breaks: 'Code that gives the border of each beginning instead.', catches: ['Trusts the twin beyond the end of the stretch', 'Gives the border of each beginning instead'] },
    { name: 'The old number is too small', in: { text: 'aabaaac' }, breaks: 'Code that takes over the number of the twin and reads no further.', catches: ['Counts equal letters behind the first difference too', 'Takes over the number of the twin and reads no further', 'Gives the border of each beginning instead'] },
    { name: 'The old number is too large', in: { text: 'abababa' }, breaks: 'Code that trusts the twin beyond the end of the stretch, or that gives the border of each beginning instead.', catches: ['Trusts the twin beyond the end of the stretch', 'Gives the border of each beginning instead'] },
    { name: 'Agreement goes on behind a difference', in: { text: 'abcabdabc' }, breaks: 'Code that counts equal letters behind the first difference too.', catches: ['Counts equal letters behind the first difference too', 'Gives the border of each beginning instead'] },
    { name: 'A stretch inside a stretch', in: { text: 'aabxaabxcaabx' }, breaks: 'Code that counts equal letters behind the first difference too, or that gives the border of each beginning instead.', catches: ['Counts equal letters behind the first difference too', 'Gives the border of each beginning instead'] },
    { name: 'Capital letters and a space', in: { text: 'Go go Go' }, breaks: 'Code that counts equal letters behind the first difference too, or that gives the border of each beginning instead.', catches: ['Counts equal letters behind the first difference too', 'Gives the border of each beginning instead'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that takes over the number of the twin and reads no further, or that trusts the twin beyond the end of the stretch.', catches: ['Takes over the number of the twin and reads no further', 'Trusts the twin beyond the end of the stretch', 'Gives the border of each beginning instead'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare from every place” runs out of time here in some languages.', catches: ['from-every-place: js, python', 'Trusts the twin beyond the end of the stretch', 'Gives the border of each beginning instead'], near: ['from-every-place: java, cpp'] },
  ],
  random(r, n = r.int(1, 10)) {
    const piece = r.word(r.int(1, n > 20 ? 12 : 4), r.pick(['ab', 'abc']))
    let text = ''
    while (text.length < n) text += r.chance(0.75) ? piece : r.word(r.int(1, 3), 'abc')
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function matchLengths(text) {
  const n = text.length;
  const match = new Array(n).fill(0);
  match[0] = n;                                         //@ begin
  let left = 0, right = 0;
  for (let i = 1; i < n; i++) {
    let k = 0;
    if (i < right) k = Math.min(right - i, match[i - left]);   //@ twin
    while (i + k < n && text[k] === text[i + k]) k++;   //@ compare more
    match[i] = k;                                       //@ write
    if (i + k > right) {
      left = i;                                         //@ keep
      right = i + k;
    }
  }
  return match;                                         //@ end
}
` } }],
}
