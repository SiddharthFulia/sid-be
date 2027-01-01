// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'favouriteWord',
    takes: { text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 36, letters: 'A-Za-z .,;', lettersSay: 'only letters from a to z, spaces, commas, semicolons and full stops' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'Up, up and UP. We sit and go.' }, out: 'up', why: '“up” is there three times, each time written in another way. “and” comes twice, all others once.' },
    { in: { text: 'to be or not to be' }, out: 'be', why: '“to” and “be” both come twice. In the alphabet, be is in front of to.' },
    { in: { text: 'tea.tea;milk milk, milk tea.tea' }, out: 'tea', why: 'A full stop or a semicolon ends a word too, also without a space behind it. That makes four times tea and three times milk.' },
    { in: { text: '. ,' }, out: '', why: 'There is no letter in it, so there is no word.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'One word', in: { text: 'Hello' } },
    { name: 'All words once', in: { text: 'one two three four five six' } },
    { name: 'Tie, the later one is first in line', in: { text: 'pear, apple, pear, apple' } },
    { name: 'A word inside another', in: { text: 'an ant and an ape can' } },
    { name: 'Signs at both ends', in: { text: '..;so, so; no, .' } },
    { name: 'One word in many spellings', in: { text: 'aB Ab ab AB ba ba ba' } },
    { name: 'A name that every JavaScript object has', in: { text: 'constructor and constructor' } },
    { name: 'The last word takes the lead', in: { text: 'a b b a c c c' } },
    { name: 'Capitals decide', in: { text: 'Go, stop. go, stop; GO' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 36)) {
    const few = n > 36 ? r.list(2000, () => r.word(r.int(2, 5), 'abcdefgh')) : ['so', 'no', 'on', 'cat', 'act', 'at']
    let text = r.chance(0.2) ? '. ' : ''
    while (text.length < n) {
      const word = r.pick(few), kind = r.int(0, 5)
      text += (kind === 0 ? word.toUpperCase() : kind === 1 ? word[0].toUpperCase() + word.slice(1) : word) + r.pick([' ', ' ', ' ', ', ', '. ', ';'])
    }
    return { text: text.slice(0, n) }
  },
  worst(n) {
    const abc = 'abcdefghijklmnopqrstuvwxyz', word = (i) => [17576, 676, 26, 1].map((k) => abc[Math.floor(i / k) % 26]).join('')
    return { text: range(0, Math.ceil(n / 5)).map(word).join(' ').padEnd(n, '.').slice(0, n) }
  },
  approaches: [{ code: { js: `
function favouriteWord(text) {
  const words = text.toLowerCase().match(/[a-z]+/g) || [];       //@ words
  const counts = new Map();
  let answer = "", best = 0;
  for (const word of words) {
    const count = (counts.get(word) || 0) + 1;                   //@ count
    counts.set(word, count);                                     //@ count
    if (count > best || (count === best && word < answer)) {
      answer = word;                                             //@ better
      best = count;                                              //@ better
    }
  }
  return answer;                                                 //@ end
}
` } }],
}
