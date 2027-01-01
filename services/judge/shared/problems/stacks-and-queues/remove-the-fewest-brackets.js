// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function isRepair(got, want, { text }) {
  if (typeof got !== 'string' || got.length !== want.length) return false
  let open = 0, from = 0
  for (const c of got) {
    if (c === '(') open++
    if (c === ')' && --open < 0) return false
    from = text.indexOf(c, from) + 1
    if (!from) return false
  }
  return open === 0
}
export default {
  level: 'medium',
  call: {
    name: 'withoutLonely',
    takes: { text: { type: 'string', label: 'Message', least: 0, upTo: 100000, most: 10, letters: 'a-z()', lettersSay: 'only small letters and the brackets ( and\u00a0)' } },
    gives: 'string',
  },
  same: isRepair,
  examples: [
    { in: { text: '(a)b)(c(d)' }, out: '(a)bc(d)', why: 'One\u00a0) and one\u00a0( are too many. Here the ones at 4 and 5 are gone. “(ab)(cd)” loses two as well and is just as right.' },
    { in: { text: '((x)' }, out: '(x)', why: 'One of the two\u00a0( has to go. Both choices give the same text.' },
    { in: { text: 'no)way(' }, out: 'noway', why: 'There is one of each, but in the wrong order. Both go.' },
    { in: { text: 'a(b(c)d)e' }, out: 'a(b(c)d)e', why: 'Every bracket has its partner, so nothing is taken out.' },
  ],
  cases: [
    { name: 'Empty message', in: { text: '' } },
    { name: 'Only letters', in: { text: 'hello' } },
    { name: 'Everything has to go', in: { text: '))((' } },
    { name: 'A good pair before a lonely one', in: { text: '()u(' } },
    { name: 'The lonely one is in the middle', in: { text: '(a)((b)' } },
    { name: 'Too many closed, more than once', in: { text: 'a)(b))c)' } },
    { name: 'Deep, but one is not closed', in: { text: '((((k)))' } },
    { name: 'Lonely ones on both sides', in: { text: ')(z)(' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 10)) {
    const open = r.pick([0.5, 0.35, 0.65]), letters = n > 10 ? 0.5 : 0.25
    return { text: r.list(n, () => (r.chance(letters) ? r.pick([...'abc']) : r.chance(open) ? '(' : ')')).join('') }
  },
  worst: (n) => ({ text: '('.repeat(n >> 1) + ')'.repeat(n >> 2) + 'a'.repeat(n - (n >> 1) - (n >> 2)) }),
  approaches: [{ code: { js: `
function withoutLonely(text) {
  const lonely = [];                               //@ begin
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ")" && text[lonely.at(-1)] === "(") {   //@ pair
      lonely.pop();                                //@ pair
    } else if (text[i] === "(" || text[i] === ")") {
      lonely.push(i);                              //@ wait
    }
  }
  const out = new Set(lonely);                     //@ over
  return [...text].filter((_, i) => !out.has(i)).join("");   //@ end
}
` } }],
}
