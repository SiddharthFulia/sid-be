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
  hidden: [
    { name: 'No brackets at all', in: { row: 'abc' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Nothing is left', in: { row: '))((' }, breaks: 'Code that compares only how many are opened and closed.', catches: ['Compares only how many are opened and closed'] },
    { name: 'Only opening ones', in: { row: '((a(' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Equal neighbours', in: { row: '(()))())' }, breaks: 'Code that lists the same row several times.', catches: ['Lists the same row several times', 'Takes out only the bracket at which it breaks', 'Compares only how many are opened and closed', 'Also lists rows where more was taken out than needed'] },
    { name: 'Everything is wrong at the front', in: { row: '))a(b)' }, breaks: 'Code that also lists rows where more was taken out than needed.', catches: ['Compares only how many are opened and closed', 'Also lists rows where more was taken out than needed'] },
    { name: 'Everything is wrong at the end', in: { row: '(b)a((' }, breaks: 'Code that also lists rows where more was taken out than needed, or that compares only how many are opened and closed.', catches: ['Compares only how many are opened and closed', 'Also lists rows where more was taken out than needed'] },
    { name: 'Five must go', in: { row: '()())))((()()' }, breaks: 'Code that takes out only the bracket at which it breaks.', catches: ['Lists the same row several times', 'Takes out only the bracket at which it breaks', 'Compares only how many are opened and closed', 'Also lists rows where more was taken out than needed'] },
    { name: 'A single bracket', in: { row: '(' }, breaks: 'Code that says there is no repair when nothing is left. The empty row is one.' },
    { name: 'Random, size 20', size: 20, make: 'random', breaks: 'Code that lists the same row several times, or that takes out only the bracket at which it breaks.', catches: ['Lists the same row several times', 'Takes out only the bracket at which it breaks', 'Compares only how many are opened and closed', 'Also lists rows where more was taken out than needed'] },
    { name: 'Hardest, size 20', size: 20, make: 'worst', breaks: 'Code that lists the same row several times, or that takes out only the bracket at which it breaks.', catches: ['Lists the same row several times', 'Takes out only the bracket at which it breaks', 'Compares only how many are opened and closed', 'Also lists rows where more was taken out than needed'] },
  ],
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
