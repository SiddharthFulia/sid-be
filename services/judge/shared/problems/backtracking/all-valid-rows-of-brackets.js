// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'bracketRows',
    takes: { pairs: { type: 'int', label: 'Number of pairs', min: 1, max: 8, most: 4 } },
    gives: 'string[]',
  },
  examples: [
    { in: { pairs: 3 }, out: ['((()))', '(()())', '(())()', '()(())', '()()()'], why: 'Five rows. ())(() has three pairs too, but after its third bracket one more is closed than was opened.' },
    { in: { pairs: 2 }, out: ['(())', '()()'], why: 'The second pair stands either inside the first one or behind it.' },
    { in: { pairs: 1 }, out: ['()'], why: 'The other row would be )( and begins with a step down.' },
  ],
  hidden: [
    { name: 'Four pairs, 14 rows', in: { pairs: 4 }, breaks: 'Code that counts the brackets, but not in which order they come.', catches: ['Counts the brackets, but not in which order they come', 'Puts a pair around, before or behind the shorter rows', 'Inserts a pair everywhere and keeps the repeats'] },
    { name: 'Five pairs, 42 rows', in: { pairs: 5 }, breaks: 'Code that puts a pair around, before or behind the shorter rows.', catches: ['Counts the brackets, but not in which order they come', 'Puts a pair around, before or behind the shorter rows', 'Inserts a pair everywhere and keeps the repeats'] },
    { name: 'Six pairs, 132 rows', in: { pairs: 6 }, breaks: 'Code that inserts a pair everywhere and keeps the repeats.', catches: ['Counts the brackets, but not in which order they come', 'Puts a pair around, before or behind the shorter rows', 'Inserts a pair everywhere and keeps the repeats'] },
    { name: 'Seven pairs, 429 rows', in: { pairs: 7 }, breaks: 'Code that counts the brackets, but not in which order they come.', catches: ['Counts the brackets, but not in which order they come', 'Puts a pair around, before or behind the shorter rows', 'Inserts a pair everywhere and keeps the repeats'] },
    { name: 'Eight pairs, 1,430 rows', in: { pairs: 8 }, breaks: 'Code that puts a pair around, before or behind the shorter rows.', catches: ['Counts the brackets, but not in which order they come', 'Puts a pair around, before or behind the shorter rows', 'Inserts a pair everywhere and keeps the repeats'] },
  ],
  same: 'any order',
  random: (r) => ({ pairs: r.int(1, 4) }),
  approaches: [{ code: { js: `
function bracketRows(pairs) {
  const rows = [[""]];                                     //@ begin
  for (let n = 1; n <= pairs; n++) {
    const longer = [];
    for (let inside = 0; inside < n; inside++) {
      for (const a of rows[inside]) {
        for (const b of rows[n - 1 - inside]) {
          longer.push("(" + a + ")" + b);                  //@ join
        }
      }
    }
    rows.push(longer);                                     //@ store
  }
  return rows[pairs];                                      //@ end
}
` } }],
}
