// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const dotted = (n) => (n === 0 ? 'no dot' : n === 1 ? 'one dot' : `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] ?? n} dots`)
const people = (text) => (text.match(/\.*\d+/g) ?? []).map((t) => { const number = t.replace(/^\.+/, ''); return [t.length - number.length, Number(number)] })
function typed(r, n, pick) {
  const calls = [[]], deep = [0]
  let left = n - 1
  for (let k = 0; k < calls.length; k++) {
    for (let c = Math.max(pick(k), k === calls.length - 1 ? 1 : 0); c > 0 && left >= deep[k] + 2; c--) { calls[k].push(calls.length); calls.push([]); deep.push(deep[k] + 1); left -= deep[k] + 2 }
  }
  // Signs that are left over become further digits.
  const digits = calls.map(() => 1), words = [], open = [0]
  for (const k of r.shuffle(range(0, calls.length))) while (left && digits[k] < 6) { digits[k]++; left-- }
  while (open.length) {
    const k = open.pop(), low = digits[k] === 1 ? 0 : 10 ** (digits[k] - 1)
    words.push('.'.repeat(deep[k]) + r.int(low, 10 ** digits[k] - 1))
    open.push(...[...calls[k]].reverse())
  }
  return words.join('')
}
export default {
  level: 'medium',
  sections: ['stacks-and-queues', 'strings'],
  call: {
    name: 'phoneChain',
    takes: { text: { type: 'string', label: 'The note', least: 1, upTo: 200000, most: 24, letters: '0-9.' } },
    gives: 'tree',
    valid({ text }) {
      if (!/^\d+(\.+\d+)*$/.test(text)) return 'The note begins and ends with a number, and between two numbers stand dots.'
      if (/(^|\.)0\d/.test(text)) return 'A number has no 0 in front.'
      if (/\d{7}/.test(text)) return 'The numbers have at most six digits.'
      const calls = []
      for (const [d, v] of people(text)) {
        if (d > calls.length) return `Nobody is there who could call ${v}: it has ${dotted(d)}, and the one before it only ${dotted(calls.length - 1)}.`
        if (d && ++calls[d - 1] > 2) return `${v} would get the third call of the same person.`
        calls.length = d
        calls.push(0)
      }
      return undefined
    },
  },
  examples: [
    { in: { text: '5.21..4..30.7..12...3' }, out: [5, 21, 7, 4, 30, 12, null, null, null, null, null, 3], why: '5 calls 21 and 7, they have one dot. 21 calls 4 and 30. 7 calls only 12, and 12 calls only 3, so both hang on the left.' },
    { in: { text: '9.40..8...15.3' }, out: [9, 40, 3, 8, null, null, null, 15], why: '9 calls 40, who calls 8, who calls 15. The 3 has a single dot again, so it hangs below the 9, on the right.' },
    { in: { text: '80' }, out: [80], why: 'Without dots there is only the first person, and 80 is a single number.' },
  ],
  hidden: [
    { name: 'Office 0 alone', in: { text: '0' }, breaks: 'Code that takes a 0 for nothing. The first person sits in office 0 and calls nobody.' },
    { name: 'Office 0 gets the first call', in: { text: '4.0.6' }, breaks: 'Asking for the number when you mean the person. The left side of 4 is taken, by somebody in office 0.', catches: ['Takes office 0 for an empty side'] },
    { name: 'Long numbers', in: { text: '10.200..3000.45' }, breaks: 'Reading one digit at a time as a person of its own.', catches: ['Takes every digit for a person'] },
    { name: 'All the way back', in: { text: '8.5..2...9....4.7' }, breaks: 'Going back by one person only. After 4, with four dots, comes the second call of the very first person.', catches: ['Goes back by one person at most'] },
    { name: 'Two calls and the end', in: { text: '1.2.3' }, breaks: 'Forgetting the second side. 2 and 3 both have one dot, and only one of them can hang on the left.', catches: ['Writes the second call over the first one'] },
    { name: 'One office for all', in: { text: '7.7..7..7.7..7' }, breaks: 'Finding people by their number. Six people sit in office 7, and each has a place of its own.', catches: ['Looks for people by their number'] },
    { name: 'Up and down', in: { text: '9.1..2...3...4..5.6..0' }, breaks: 'Keeping one person too many on the way back. Then 4 would hang below 3 and 5 below 4.', catches: ['Keeps one person too many'] },
    { name: 'Largest size, one line', size: 200000, make: (r, n) => ({ text: typed(r, n, () => 1) }), breaks: 'A way of more than 600 people that only gets longer. Whoever searches it from the front for each new one needs patience.' },
    { name: 'Largest size, two calls each', size: 200000, make: (r, n) => ({ text: typed(r, n, () => 2) }), breaks: 'Many thousand people with few dots. The way is cut back for every second one, often by many places at once.', catches: ['Goes back by one person at most', 'Writes the second call over the first one'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Ways back of every length, and numbers of up to six digits in between.', catches: ['Keeps one person too many', 'Looks for people by their number'] },
    { name: 'Largest size, first call far down', size: 200000, make: (r, n) => ({ text: typed(r, n, (k) => (k === 0 || k % 2 ? 2 : 0)) }), breaks: 'All first calls come before the second ones. In the second half of the text every person is one level higher than the one before.', catches: ['Goes back by one person at most'] },
  ],
  random: (r, n = r.int(1, 24)) => ({ text: n > 24 ? typed(r, n, () => r.pick([0, 1, 1, 2, 2, 2])) : typed(r, n, () => r.pick([0, 1, 1, 2, 2])) }),
  worst: (n) => { let text = '1'; for (let d = 1; text.length + d + 1 <= n; d++) text += '.'.repeat(d) + (d % 10); return { text } },
  approaches: [{ code: { js: `
function phoneChain(text) {
  const way = [];
  let i = 0;
  while (i < text.length) {
    let dots = 0, number = 0;
    for (; text[i] === "."; i++) dots++;                     //@ read dots
    for (; i < text.length && text[i] !== "."; i++) {        //@ read
      number = number * 10 + Number(text[i]);                //@ read
    }
    const person = new TreeNode(number);
    way.length = dots;                                       //@ cut
    const caller = way[dots - 1];
    if (caller && !caller.left) {
      caller.left = person;                                  //@ left
    } else if (caller) {
      caller.right = person;                                 //@ right
    }
    way.push(person);                                        //@ hang
  }
  return way[0];                                             //@ end
}
` } }],
}
