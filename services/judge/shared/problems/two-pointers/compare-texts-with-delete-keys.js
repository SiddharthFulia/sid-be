// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['stacks-and-queues'],
  call: {
    name: 'sameText',
    takes: {
      first: { type: 'string', label: 'First record', least: 0, upTo: 100000, most: 9, letters: 'a-z#', lettersSay: 'only small letters and #' },
      second: { type: 'string', label: 'Second record', least: 0, upTo: 100000, most: 9, letters: 'a-z#', lettersSay: 'only small letters and #' },
    },
    gives: 'bool',
  },
  examples: [
    { in: { first: 'cot##at', second: '#cab#t' }, out: true, why: 'Both screens show “cat”. The first person took away the t and the o, the second one the b. Their very first # came too early to delete anything.' },
    { in: { first: 'lamp#', second: 'lam#p' }, out: false, why: 'The same keys, but the # hits the p in one record and the m in the other. The screens show “lam” and “lap”.' },
    { in: { first: 'on##', second: 'x#' }, out: true, why: 'Both people took everything away again, so both screens are empty.' },
  ],
  cases: [
    { name: 'No key was pressed', in: { first: '', second: '' } },
    { name: 'Only the delete key', in: { first: '###', second: '' } },
    { name: 'More deletes than letters', in: { first: 'ab###c', second: 'c' } },
    { name: 'One letter more at the front', in: { first: 'xab', second: 'ab' } },
    { name: 'They differ at the front only', in: { first: 'ba#c', second: 'ca#c' } },
    { name: 'A detour at the front', in: { first: 'x#ab', second: 'ab' } },
    { name: 'A delete between two deletes', in: { first: 'abc#d##', second: 'a' } },
    { name: 'One screen is empty', in: { first: 'a#', second: 'b' } },
    { name: 'The first key is a delete', in: { first: '#ab', second: 'b' } },
    { name: 'Two deletes, not one', in: { first: 'abc##', second: 'ab' } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (n === undefined && r.chance(0.25)) return { first: r.word(r.int(0, 6), 'ab#'), second: r.word(r.int(0, 6), 'ab#') }
    const word = r.word(n === undefined ? r.int(1, 3) : Math.floor(n / 4), n === undefined ? 'ab' : 'abcdefgh')
    // Types the word with detours: letters that are taken away again right after
    const type = (text, most) => {
      let left = most - text.length, out = ''
      for (const c of text) {
        const k = Math.min(Math.floor(left / 2), r.chance(0.6) ? r.int(1, n === undefined ? 2 : 4) : 0)
        out += r.word(k, 'abc') + '#'.repeat(k) + c
        left -= 2 * k
      }
      return n === undefined ? out : '#'.repeat(left) + out
    }
    const at = r.int(0, word.length - 1), other = r.chance(0.55) ? word : `${word.slice(0, at)}${word[at] === 'a' ? 'b' : 'a'}${word.slice(at + 1)}`
    return { first: type(word, n ?? 7), second: type(other, n ?? 7) }
  },
  worst: (n) => ({ first: 'a'.repeat(Math.ceil(n / 2)) + '#'.repeat(Math.floor(n / 2)), second: 'b'.repeat(Math.ceil(n / 2)) + '#'.repeat(Math.floor(n / 2)) }),
  approaches: [{ code: { js: `
function lastLetter(keys, i) {
  let skip = 0;
  for (; i >= 0; i--) {
    if (keys[i] === '#') skip++;                   //@ key
    else if (skip > 0) skip--;                     //@ drop
    else return i;                                 //@ keep
  }
  return -1;
}

function sameText(first, second) {
  let i = first.length - 1, j = second.length - 1; //@ begin
  while (true) {
    i = lastLetter(first, i);
    j = lastLetter(second, j);
    if (i < 0 || j < 0) return i === j;            //@ end
    if (first[i] !== second[j]) return false;      //@ differ
    i--; j--;                                      //@ same
  }
}
` } }],
}
