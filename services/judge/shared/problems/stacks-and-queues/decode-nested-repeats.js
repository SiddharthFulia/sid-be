// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const digit = (c) => c >= '0' && c <= '9'
const MOST = 100000
function lengthOf(text) {
  const open = []
  let size = 0, number = ''
  for (const [i, c] of [...text].entries()) {
    if (digit(c)) { number += c; continue }
    if (c === '[') {
      if (!/^[1-9]/.test(number) || +number < 2 || +number > 1000) return `The bracket at place ${i} needs a number from 2 to 1,000 before it.`
      open.push([size, +number])
      size = 0
      number = ''
      continue
    }
    if (number) return `Behind the number ${number} there has to be an opening bracket.`
    if (c !== ']') { size++; continue }
    if (!open.length) return `The bracket at place ${i} closes nothing.`
    if (!size) return `There is nothing between the brackets that end at place ${i}.`
    const [before, times] = open.pop()
    size = before + size * times
    if (size > MOST) return 'The answer may have at most 100,000 letters.'
  }
  if (number) return `Behind the number ${number} there has to be an opening bracket.`
  return open.length ? 'A bracket is not closed.' : size
}
function make(r, n, room, most) {
  let text = '', size = 0
  while (text.length < n && size < room) {
    const left = n - text.length
    if (left >= 4 && room - size >= 4 && r.chance(0.55)) {
      const times = r.int(2, Math.min(most, (room - size) >> 1)), digits = String(times).length
      const [inside, letters] = make(r, r.int(1, Math.min(60, Math.max(1, left - 2 - digits))), Math.floor((room - size) / times), most)
      const piece = `${times}[${inside}]`
      if (piece.length <= left) { text += piece; size += times * letters; continue }
    }
    text += r.pick('abcdwxyz')
    size++
  }
  return [text, size]
}
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'writeOut',
    takes: { text: { type: 'string', label: 'Short form', least: 0, upTo: 100000, most: 16, letters: 'a-z0-9\\[\\]', lettersSay: 'only small letters, digits and the brackets [ ]' } },
    gives: 'string',
    valid: ({ text }) => { const n = lengthOf(text); return typeof n === 'string' ? n : undefined },
  },
  examples: [
    { in: { text: 'a2[b3[c]]d' }, out: 'abcccbcccd', why: 'The inner brackets give ccc. So the outer ones hold bccc, and that comes twice. The a and the d stand outside and come once.' },
    { in: { text: '10[z]' }, out: 'zzzzzzzzzz', why: 'The number is ten, not a one and a zero.' },
    { in: { text: '2[ab]3[c]' }, out: 'ababccc', why: 'Two pairs of brackets side by side. Each has its own number.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'Only letters', in: { text: 'drum' } },
    { name: 'Three inside each other', in: { text: '2[a2[b2[c]]]' } },
    { name: 'Letters behind an inner bracket', in: { text: '2[3[a]b]' } },
    { name: 'A bracket right inside a bracket', in: { text: '2[3[x]]' } },
    { name: 'Two brackets inside one', in: { text: 'k2[2[a]m2[b]]' } },
    { name: 'Two digits inside a bracket', in: { text: '2[12[a]b]' } },
    { name: 'Letters between brackets', in: { text: 'x2[y]z2[y]x' } },
    { name: 'An answer of 100,000 letters', in: { text: '10[1000[abcdefghij]]' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 16)) => ({ text: make(r, n, n > 16 ? MOST : 60, n > 16 ? 1000 : r.pick([3, 12, 15]))[0] }),
  worst: (n) => ({ text: '2[a]'.repeat(n >> 2) + 'a'.repeat(n % 4) }),
  approaches: [{ code: { js: `
function writeOut(text) {
  const waiting = [];                            //@ begin
  let part = "", count = 0;                      //@ begin
  for (const c of text) {
    if (c >= "0" && c <= "9") {
      count = count * 10 + Number(c);            //@ digit
    } else if (c === "[") {
      waiting.push([part, count]);               //@ open
      part = "";                                 //@ open
      count = 0;                                 //@ open
    } else if (c === "]") {
      const [before, times] = waiting.pop();     //@ close
      part = before + part.repeat(times);        //@ close
    } else {
      part += c;                                 //@ letter
    }
  }
  return part;                                   //@ end
}
` } }],
}
