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
  cases: [
    { name: 'A star and too many ?', in: { name: 'fig', label: '*????' } },
    { name: 'More stars than letters', in: { name: 'a', label: '***' } },
    { name: 'A star for nothing in the middle', in: { name: 'leek', label: 'le*ek' } },
    { name: 'One letter too many', in: { name: 'figs', label: 'fig' } },
    { name: 'No letter left for the ?', in: { name: 'fig', label: 'fig?' } },
    { name: 'The first fitting place is wrong', in: { name: 'banana', label: 'ba*na' } },
    { name: 'The end does not fit', in: { name: 'papaya', label: 'p*p?' } },
    { name: 'Stars at both ends', in: { name: 'lettuce', label: '*tt*' } },
    { name: 'One letter cannot count twice', in: { name: 'aba', label: 'ab*ba' } },
    { name: 'Five letters and only four ?', in: { name: 'dates', label: '????' } },
    { name: 'Only a question mark', in: { name: 'ab', label: '?' } },
  ],
  large: [200, 1000],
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
