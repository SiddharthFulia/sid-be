// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = (text) => text || 'nothing'
export default {
  level: 'hard',
  call: {
    name: 'allRepairs',
    takes: { row: { type: 'string', label: 'Row', least: 1, upTo: 20, most: 10, letters: 'a-z()', lettersSay: 'only small letters and the brackets ( and )' } },
    gives: 'string[]',
  },
  same: 'any order',
  examples: [
    { in: { row: '(a)b)(c()' }, out: ['(ab)(c)', '(ab)c()', '(a)b(c)', '(a)bc()'], why: 'One ) and one ( have to go. There are two choices for each, and all four rows are different.' },
    { in: { row: '(x))' }, out: ['(x)'], why: 'Taking out the first ) or the second gives the same row. It is listed once.' },
    { in: { row: 'b(a)' }, out: ['b(a)'], why: 'It is valid already. Nothing has to go.' },
    { in: { row: ')y(' }, out: ['y'], why: 'As many are opened as closed, but in the wrong order. Both have to go.' },
  ],
  cases: [
    { name: 'No brackets at all', in: { row: 'abc' } },
    { name: 'Nothing is left', in: { row: '))((' } },
    { name: 'Only opening ones', in: { row: '((a(' } },
    { name: 'Equal neighbours', in: { row: '(()))())' } },
    { name: 'Everything is wrong at the front', in: { row: '))a(b)' } },
    { name: 'Everything is wrong at the end', in: { row: '(b)a((' } },
    { name: 'Five must go', in: { row: '()())))((()()' } },
    { name: 'A single bracket', in: { row: '(' } },
  ],
  large: [14, 20],
  random: (r, n) => {
    const length = n ?? r.int(1, 9), tilt = r.pick([35, 50, 65])
    return { row: Array.from({ length }, (_, i) => (r.int(1, 100) <= (n ? 6 : 15) ? r.pick([...'abc']) : r.int(1, 100) <= (i < length / 2 ? 100 - tilt : tilt) ? '(' : ')')).join('') }
  },
  worst: (n) => ({ row: n > 14 ? '()()))())()((x(()(()' : '))())(()(()()(' }),
  approaches: [{ code: { js: `
function allRepairs(row) {
  const found = [];

  function mend(text, start, first, up, down) {
    let count = 0;
    for (let i = start; i < text.length; i++) {
      if (text[i] === up) count++;
      if (text[i] === down) count--;            //@ read
      if (count >= 0) continue;
      for (let j = first; j <= i; j++) {        //@ break
        if (text[j] !== down || (j > first && text[j - 1] === down)) continue;
        mend(text.slice(0, j) + text.slice(j + 1), i, j, up, down);   //@ take
      }
      return;
    }
    const back = [...text].reverse().join('');
    if (up === '(') mend(back, 0, 0, ')', '(');   //@ turn
    else found.push(back);                      //@ note
  }

  mend(row, 0, 0, '(', ')');                    //@ begin
  return found;                                 //@ end
}
` } }],
}
