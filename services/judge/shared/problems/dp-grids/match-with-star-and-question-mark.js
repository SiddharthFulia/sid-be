// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'couldBe',
    takes: {
      name: { type: 'string', label: 'Name', least: 1, upTo: 1000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      label: { type: 'string', label: 'Label', least: 1, upTo: 1000, most: 6, letters: 'a-z?*', lettersSay: 'only small letters, ? and *' },
    },
    gives: 'bool',
  },
  examples: [
    { in: { name: 'potato', label: '*t*?o' }, out: true, why: 'The first star hides “po”, the second one an a, and the ? is a t: po, t, a, t, o.' },
    { in: { name: 'plum', label: 'plum*' }, out: true, why: 'The torn off piece was empty.' },
    { in: { name: 'corn', label: 'co?rn' }, out: false, why: 'The ? was a letter. With it the name on the label had five letters.' },
  ],
  hidden: [
    { name: 'A star and too many ?', in: { name: 'fig', label: '*????' }, breaks: 'Code that allows a question mark for no letter at all.', catches: ['Allows a question mark for no letter at all'] },
    { name: 'More stars than letters', in: { name: 'a', label: '***' }, breaks: 'Code that lets a star hide at least one letter.', catches: ['Lets a star hide at least one letter'] },
    { name: 'A star for nothing in the middle', in: { name: 'leek', label: 'le*ek' }, breaks: 'Code that lets a star hide at least one letter.', catches: ['Lets a star hide at least one letter'] },
    { name: 'One letter too many', in: { name: 'figs', label: 'fig' }, breaks: 'Code that is content if the label fits a part of the name.', catches: ['Is content if the label fits a part of the name'] },
    { name: 'No letter left for the ?', in: { name: 'fig', label: 'fig?' }, breaks: 'Code that allows a question mark for no letter at all.', catches: ['Allows a question mark for no letter at all'] },
    { name: 'The first fitting place is wrong', in: { name: 'banana', label: 'ba*na' }, breaks: 'Code that ends each star at the first letter that fits, and never goes back.', catches: ['Ends each star at the first letter that fits, and never goes back'] },
    { name: 'The end does not fit', in: { name: 'papaya', label: 'p*p?' }, breaks: 'Code that is content if the label fits a part of the name.', catches: ['Is content if the label fits a part of the name'] },
    { name: 'Stars at both ends', in: { name: 'lettuce', label: '*tt*' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One letter cannot count twice', in: { name: 'aba', label: 'ab*ba' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Five letters and only four ?', in: { name: 'dates', label: '????' }, breaks: 'Code that is content if the label fits a part of the name.', catches: ['Is content if the label fits a part of the name'] },
    { name: 'Only a question mark', in: { name: 'ab', label: '?' }, breaks: 'Code that is content when the label is used up, although a letter of the name is left.', catches: ['Is content if the label fits a part of the name'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Code that ends each star at the first letter that fits, and never goes back.', catches: ['Ends each star at the first letter that fits, and never goes back'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.', near: ['every-length-for-each-star: python'] },
  ],
  random: (r, n) => {
    const name = r.word(n ?? r.int(1, 7), n ? 'abcde' : r.pick(['ab', 'abc']))
    if (n) { const label = [...name].map((x) => (r.chance(0.08) ? '?' : r.chance(0.04) ? '*' : x)); if (r.chance(0.5)) label[n - 1] = 'z'; return { name, label: label.join('') } }
    let label = ''
    for (let i = 0; i < name.length;) {
      if (r.chance(0.3)) { label += '*'; i += r.int(0, 3) } else { label += r.chance(0.25) ? '?' : r.chance(0.08) ? 'a' : name[i]; i++ }
    }
    return { name, label: (r.chance(0.15) ? `${label}?` : label).slice(0, 6) || '*' }
  },
  worst: (n) => ({ name: 'a'.repeat(n), label: `*${'a'.repeat(Math.floor(n / 2))}*${'a'.repeat(Math.floor(n / 4))}b` }),
  approaches: [{ code: { js: `
function couldBe(name, label) {
  let i = 0, j = 0, mark = 0;
  let star = -1;                                 //@ begin
  while (i < name.length) {
    if (label[j] === '*') {
      star = j;                                  //@ star
      mark = i;                                  //@ star
      j++;
    } else if (label[j] === '?' || label[j] === name[i]) {
      i++;                                       //@ letter
      j++;
    } else if (star >= 0) {
      mark++;                                    //@ back
      i = mark;                                  //@ back
      j = star + 1;                              //@ back
    } else {
      return false;                              //@ stuck
    }
  }
  while (label[j] === '*') j++;                  //@ rest
  return j === label.length;                     //@ end
}
` } }],
}
