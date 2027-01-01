// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function arrows(last) {
  const next = Array(128).fill(0)
  for (let i = 0; i < last.length; i++) next[last.charCodeAt(i) + 1]++
  for (let c = 1; c < 128; c++) next[c] += next[c - 1]
  return Array.from(last, (x) => next[x.charCodeAt(0)]++)
}
function back(last) {
  const go = arrows(last), found = []
  for (let row = 0; last[row] !== '$'; row = go[row]) found.push(last[row])
  return found.length === last.length - 1 ? found.reverse().join('') : null
}
function forth(text) {
  const whole = `${text}$`, n = whole.length, rank = Array.from(whole, (x) => x.charCodeAt(0))
  for (let size = 1; ; size *= 2) {
    const keys = Float64Array.from(rank, (r, i) => (r * (n + 200) + (i + size < n ? rank[i + size] : 0)) * n + i).sort()
    let groups = 0, before = -1
    for (const key of keys) { const pair = Math.floor(key / n); if (pair !== before) groups++; before = pair; rank[key % n] = groups }
    if (groups === n) return Array.from(keys, (key) => whole[(key % n + n - 1) % n]).join('')
  }
}
export default {
  level: 'medium',
  call: {
    name: 'textFromLast',
    takes: { last: { type: 'string', label: 'Last letters', least: 2, upTo: 20000, most: 8, letters: 'a-z$', lettersSay: 'only small letters from a to z and one $' } },
    gives: 'string',
    valid: ({ last }) => (last.split('$').length !== 2 ? 'Last letters: there has to be exactly one $.' : back(last) === null ? 'Last letters: no text has these last letters. Swap some of them.' : undefined),
  },
  examples: [
    { in: { last: 'amnpaa$' }, out: 'panama', why: 'The sorted turns of “panama$” are “$panama”, “a$panam”, “ama$pan”, “anama$p”, “ma$pana”, “nama$pa” and “panama$”. Their last letters are a, m, n, p, a, a and the sign.' },
    { in: { last: 'oooccr$' }, out: 'rococo', why: 'Three times o and twice c, each side by side. In the text they stand apart.' },
    { in: { last: 'ww$' }, out: 'ww', why: 'The sorted turns are “$ww”, “w$w” and “ww$”.' },
  ],
  hidden: [
    { name: 'One letter', in: { last: 'q$' }, breaks: 'Code that gives back the end mark together with the text.' },
    { name: 'Two letters', in: { last: forth('hi') }, breaks: 'Code that returns the letters in the order in which they are found.', catches: ['Returns the letters in the order in which they are found'] },
    { name: 'All letters equal', in: { last: 'eeeee$' }, breaks: 'Code that numbers equal letters from the bottom in one column.', catches: ['Numbers equal letters from the bottom in one column'] },
    { name: 'The same from both sides', in: { last: forth('level') }, breaks: 'Code that always goes to the first line with this letter.', catches: ['Always goes to the first line with this letter', 'Numbers equal letters from the bottom in one column'] },
    { name: 'Falling letters', in: { last: forth('zyxw') }, breaks: 'Code that returns the letters in the order in which they are found.', catches: ['Returns the letters in the order in which they are found'] },
    { name: 'Rising letters', in: { last: forth('fghij') }, breaks: 'Code that returns the letters in the order in which they are found.', catches: ['Returns the letters in the order in which they are found'] },
    { name: 'One piece three times', in: { last: forth('dadada') }, breaks: 'Code that returns the letters in the order in which they are found.', catches: ['Returns the letters in the order in which they are found'] },
    { name: 'Two letters in turn, then a break', in: { last: forth('ababbab') }, breaks: 'Code that always goes to the first line with this letter, or that numbers equal letters from the bottom in one column.', catches: ['Always goes to the first line with this letter', 'Numbers equal letters from the bottom in one column', 'Returns the letters in the order in which they are found'] },
    { name: 'A longer text', in: { last: forth('shesellsseashellsbytheseashore') }, breaks: 'Code that always goes to the first line with this letter, or that numbers equal letters from the bottom in one column.', catches: ['Always goes to the first line with this letter', 'Numbers equal letters from the bottom in one column', 'Returns the letters in the order in which they are found'] },
    { name: 'Random, size 20,000', size: 20000, make: 'random', breaks: 'Ways that are right but too slow. “Rebuild the table, one column in each round” runs out of time here.', catches: ['rebuild-the-table', 'Always goes to the first line with this letter', 'Numbers equal letters from the bottom in one column', 'Returns the letters in the order in which they are found'], near: ['same-order-in-both-columns: js, python'] },
    { name: 'Hardest, size 20,000', size: 20000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Rebuild the table, one column in each round” runs out of time here.', catches: ['rebuild-the-table', 'Numbers equal letters from the bottom in one column'] },
  ],
  random(r, n = r.int(2, 8)) {
    if (n <= 20) return { last: forth(r.word(n - 1, r.pick(['ab', 'abc', 'abcd']))) }
    const words = r.list(30, () => r.word(r.int(2, 8), 'abcdefgh'))
    let text = ''
    while (text.length < n) text += r.pick(words)
    return { last: forth(text.slice(0, n - 1)) }
  },
  worst: (n) => ({ last: `${'a'.repeat(n - 1)}$` }),
  approaches: [{ code: { js: `
function textFromLast(last) {
  const next = new Array(128).fill(0);
  for (const letter of last) next[letter.charCodeAt(0) + 1]++;   //@ count
  for (let c = 1; c < 128; c++) next[c] += next[c - 1];   //@ start

  const go = Array.from(last, (letter) => next[letter.charCodeAt(0)]++);   //@ go

  const text = [];
  let row = 0;
  while (last[row] !== '$') {
    text.push(last[row]);                                 //@ walk
    row = go[row];                                        //@ walk
  }
  return text.reverse().join('');                         //@ end
}
` } }],
}
