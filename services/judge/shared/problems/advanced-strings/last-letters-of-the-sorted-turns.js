// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'lastLetters',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 10000, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'murmur' }, out: 'rr$uumm', why: 'The sorted turns are “$murmur”, “mur$mur”, “murmur$”, “r$murmu”, “rmur$mu”, “ur$murm” and “urmur$m”. Their last letters are three pairs and the sign.' },
    { in: { text: 'tattoo' }, out: 'otot$ta', why: 'Here no equal letters come together. It works well for texts in which the same pieces return often.' },
    { in: { text: 'ooo' }, out: 'ooo$', why: 'The turns are “$ooo”, “o$oo”, “oo$o” and “ooo$”. Without the sign all of them would be equal.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two letters', in: { text: 'ba' }, breaks: 'Code that leaves out the turn that begins with the end mark.' },
    { name: 'Falling letters', in: { text: 'zyxw' }, breaks: 'Code that keeps the turns in the order in which it makes them. Sorted, they stand exactly the other way round.' },
    { name: 'Rising letters', in: { text: 'fghij' }, breaks: 'Code that sorts the end mark behind the letters. It has to come before all of them.' },
    { name: 'One piece three times', in: { text: 'rarara' }, breaks: 'Code that sorts the turns of the text without the sign.', catches: ['Sorts the turns of the text without the sign', 'Sorts by the first letter of each turn only', 'Puts the longer one first if one ending begins the other'] },
    { name: 'Three equal letters come together', in: { text: 'alabama' }, breaks: 'Code that sorts by the first letter of each turn only.', catches: ['Sorts by the first letter of each turn only', 'Puts the longer one first if one ending begins the other'] },
    { name: 'The front would go on well', in: { text: 'abaab' }, breaks: 'Code that puts the longer one first if one ending begins the other.', catches: ['Sorts the turns of the text without the sign', 'Sorts by the first letter of each turn only', 'Puts the longer one first if one ending begins the other'] },
    { name: 'The same words again and again', in: { text: 'shesellsseashellssheshellsseasells' }, breaks: 'Code that sorts the turns of the text without the sign, or that sorts by the first letter of each turn only.', catches: ['Sorts the turns of the text without the sign', 'Sorts by the first letter of each turn only', 'Puts the longer one first if one ending begins the other'] },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Code that puts the longer one first if one ending begins the other, or that sorts the turns of the text without the sign.', catches: ['Sorts the turns of the text without the sign', 'Sorts by the first letter of each turn only', 'Puts the longer one first if one ending begins the other'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Code that sorts by the first letter of each turn only, or that puts the longer one first if one ending begins the other.', catches: ['Sorts the turns of the text without the sign', 'Sorts by the first letter of each turn only', 'Puts the longer one first if one ending begins the other'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n <= 20) return { text: r.word(n, r.pick(['ab', 'abc', 'abcd'])) }
    const words = r.list(30, () => r.word(r.int(2, 8), 'abcdefgh'))
    let text = ''
    while (text.length < n) text += r.pick(words)
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function sortEndings(text) {
  const n = text.length;
  const rank = Array.from(text, (letter) => letter.charCodeAt(0));
  for (let size = 1; ; size *= 2) {
    const keys = rank.map((r, i) => {
      const after = i + size < n ? rank[i + size] : 0;
      return (r * (n + 200) + after) * n + i;
    });
    keys.sort((a, b) => a - b);
    let groups = 0, last = -1;
    for (const key of keys) {
      const pair = Math.floor(key / n);
      if (pair !== last) groups++;
      last = pair;
      rank[key % n] = groups;
    }
    if (groups === n) return keys.map((key) => key % n);
  }
}

function lastLetters(text) {
  const whole = text + '$';                               //@ sign
  const order = sortEndings(whole);                       //@ sort
  return order.map((i) => (i ? whole[i - 1] : '$')).join('');   //@ before
}
` } }],
}
