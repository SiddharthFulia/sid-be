// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function depthsOf(text) {
  let open = 0
  return [...text].map((c) => { if (c === '[') open++; const here = open; if (c === ']') open--; return here })
}
function build(r, n, deep, top) {
  let out = '[', open = 1, first = true
  const put = (x) => { out += (first ? '' : ',') + x; first = false }
  while (out.length + open < n - 12) {
    const dice = r.int(1, 10)
    if (dice <= 3 && open < deep) { put('['); open++; first = true } else if (dice <= 6 && open > 1) { out += ']'; open--; first = false } else put(r.int(-top, top))
  }
  const fill = () => n - out.length - open
  if (first && fill() > 0) put('7')
  while (fill() > 0) out += fill() % 2 ? ',[]' : ',7'
  return out + ']'.repeat(open)
}
function small(r) {
  const list = (depth) => `[${r.list(r.int(depth > 1 ? 0 : 1, 3), () => (depth < 4 && r.chance(0.45) ? list(depth + 1) : r.int(-9, r.pick([9, 9, 25])))).join(',')}]`
  for (;;) { const text = list(1); if (text.length <= 18) return text }
}
export default {
  level: 'easy',
  sections: ['strings', 'design'],
  call: {
    name: 'deepSum',
    takes: { text: { type: 'string', label: 'Lists in lists', letters: '0-9,\\-\\[\\]', lettersSay: 'only digits, minus, commas and square brackets, no spaces', least: 2, upTo: 100000, most: 18 } },
    gives: 'long',
    valid({ text }) {
      let list
      try { list = JSON.parse(text) } catch { return 'Every bracket needs its partner, and a comma stands only between two things.' }
      if (!Array.isArray(list)) return 'The text has to be a list, in square brackets.'
      if ((text.match(/\d+/g) ?? []).some((x) => +x > 1000000)) return 'The numbers go from -1,000,000 to 1,000,000.'
      if (Math.max(...depthsOf(text).filter((_, i) => text[i] === '[')) > 5000) return 'At most 5,000 lists inside each other.'
    },
  },
  examples: [
    { in: { text: '[3,[4,[-2]],1]' }, out: 6, why: '3 and 1 count once, 4 counts twice, and −2 counts three times: 3 + 8 − 6 + 1.' },
    { in: { text: '[[5],[],[5]]' }, out: 20, why: 'Both fives lie in two lists each. The empty list adds nothing.' },
    { in: { text: '[10,-10]' }, out: 0, why: 'Both stand in the outermost list and cancel each other.' },
  ],
  hidden: [
    { name: 'An empty list', in: { text: '[]' }, breaks: 'Reading a number right behind the first bracket without looking. There is none, and the sum is 0.' },
    { name: 'Numbers with several digits', in: { text: '[12,[305]]' }, breaks: 'Taking each digit as a number of its own. 12 would count 3, and 305 would count 8.', catches: ['Takes every digit as a number'] },
    { name: 'Less than zero', in: { text: '[-5,[2,-3]]' }, breaks: 'Skipping the minus like a comma. Then −5 becomes 5, and −3 becomes 3.', catches: ['Overlooks the minus'] },
    { name: 'A card behind an envelope', in: { text: '[[4],6]' }, breaks: 'Counting opened brackets and never the closed ones. The 6 would still have the depth 2.', catches: ['Never comes back up'] },
    { name: 'Three lists, one card', in: { text: '[[[7]]]' }, breaks: 'Multiplying the sum of an inner list once more on the way out. 7 would count 1 · 2 · 3 times.', catches: ['Multiplies an inner sum again'] },
    { name: 'Nothing but brackets around it', in: { text: '[[],[[],[]],8,[[[]]]]' }, breaks: 'Taking how many lists were opened before the 8 for its depth. It lies in one list only.', catches: ['Never comes back up'] },
    { name: 'The last card of a list', in: { text: '[9,[1,1,20]]' }, breaks: 'Adding a number when a comma comes. Behind 20 stands a bracket, so it would be lost.', catches: ['Adds a number only at a comma'] },
    { name: 'Millions, fifty lists deep', in: { text: `${'['.repeat(50)}${Array(100).fill(1000000).join(',')}${']'.repeat(50)}` }, breaks: 'Adding up in 32 bits. A hundred millions times 50 are 5,000,000,000.', catches: ['Adds up in 32 bits'] },
    { name: 'Five thousand lists inside each other', size: 5000, make: (r, n) => ({ text: `${'[1000000,'.repeat(n - 1)}[-1000000]${']'.repeat(n - 1)}` }), want: ({ text }) => { const n = text.split('[').length - 1; return 1000000 * ((n * (n - 1)) / 2 - n) }, breaks: 'One open call for each open list. In Python that ends at about 1,000, and here are 5,000.', catches: ['a-call-for-each-list: python', 'Adds up in 32 bits'] },
    { name: 'Largest size, one flat list', size: 100000, make: (r, n) => ({ text: build(r, n, 1, 1000000) }), breaks: 'Cutting off the front of the text after each number. The rest would be copied more than ten thousand times.', catches: ['Begins to count at 0'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Anything that goes wrong only after many ups and downs, such as a sum beyond 32 bits.', catches: ['Adds up in 32 bits', 'Multiplies an inner sum again'] },
  ],
  random: (r, n) => ({ text: n ? build(r, n, 300, 1000000) : small(r) }),
  worst: (n) => ({ text: `[${Array.from({ length: Math.max(1, Math.floor((n - 1) / 4)) }, (_, i) => (i % 5 ? '[7]' : '100')).join(',')}]` }),
  approaches: [{ code: { js: `
function deepSum(text) {
  let total = 0, depth = 0;              //@ begin
  let number = 0, sign = 1;              //@ begin
  for (const letter of text) {
    if (letter === '[') {
      depth++;                           //@ open
    } else if (letter === '-') {
      sign = -1;                         //@ minus
    } else if (letter >= '0' && letter <= '9') {
      number = 10 * number + Number(letter);   //@ digit
    } else {
      total += sign * number * depth;    //@ add
      number = 0; sign = 1;              //@ add
      if (letter === ']') depth--;       //@ close
    }
  }
  return total;                          //@ end
}
` } }],
}
