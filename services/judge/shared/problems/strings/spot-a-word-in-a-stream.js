// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
const hears = (stream) => [...stream].map((x) => ['hear', x])
export default {
  level: 'medium',
  sections: ['advanced-strings', 'design'],
  call: {
    kind: 'class',
    name: 'Door',
    takes: {
      word: { type: 'string', label: 'Secret word', least: 1, upTo: 10000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      calls: { type: 'calls', label: 'Letters, one after the other', least: 1, upTo: 20000, most: 10 },
    },
    does: { hear: { takes: { letter: 'char' }, gives: 'bool' } },
    valid: ({ calls }) => (calls.some(([, x]) => !/^[a-z]$/.test(x)) ? 'Each letter is a small one from a to z.' : undefined),
  },
  examples: [
    { in: { word: 'mimosa', calls: hears('mimimosa') }, out: [false, false, false, false, false, false, false, true], why: 'The word begins with the third letter and is complete with the last one. After “mimi” it looked as if it had gone wrong.' },
    { in: { word: 'aha', calls: hears('ahaha') }, out: [false, false, true, false, true], why: 'The a in the middle ends the first copy and begins the second one.' },
    { in: { word: 'yes', calls: hears('yeas') }, out: [false, false, false, false], why: 'All three letters come in this order, but an a comes in between.' },
  ],
  cases: [
    { name: 'A word of one letter', in: { word: 'k', calls: hears('kok') } },
    { name: 'The word is longer than the stream', in: { word: 'open', calls: hears('ope') } },
    { name: 'All letters equal', in: { word: 'ooo', calls: hears('ooooo') } },
    { name: 'Two copies that touch', in: { word: 'go', calls: hears('gogo') } },
    { name: 'One letter too many at the start', in: { word: 'eel', calls: hears('eeel') } },
    { name: 'Two letters are shared', in: { word: 'nono', calls: hears('nononono') } },
    { name: 'Falling back twice at one letter', in: { word: 'aab', calls: hears('aacabaab') } },
    { name: 'After a hit comes a wrong letter', in: { word: 'aha', calls: hears('ahaxaha') } },
    { name: 'The wrong letter begins the word', in: { word: 'sun', calls: hears('susun') } },
    { name: 'A false start that keeps nothing', in: { word: 'aabaacd', calls: hears('aabaacabaacd') } },
    { name: 'The first letter is the whole word', in: { word: 'a', calls: [['hear', 'a']] } },
    { name: 'Three alike, then a wrong one', in: { word: 'oo', calls: hears('oooxo') } },
  ],
  large: [1000, 20000],
  random(r, n) {
    const long = n ?? r.int(1, 10), word = n ? r.word(n > 5000 ? 200 : 6, 'aab') : r.word(r.int(1, 4), r.pick(['ab', 'aab']))
    let stream = ''
    while (stream.length < long) stream += r.chance(0.6) ? word.slice(0, r.int(1, word.length)) : r.chance(0.5) ? word : r.word(1, 'ab')
    return { word, calls: hears(stream.slice(0, long)) }
  },
  worst: (n) => ({ word: `${'a'.repeat(Math.max(0, (n >> 1) - 1))}b`, calls: hears('a'.repeat(n)) }),
  approaches: [{ code: { js: `
class Door {
  constructor(word) {
    this.word = word;
    this.border = new Array(word.length).fill(0);
    this.k = 0;
    for (let i = 1, k = 0; i < word.length; i++) {
      while (k > 0 && word[i] !== word[k]) k = this.border[k - 1];
      if (word[i] === word[k]) k++;
      this.border[i] = k;                            //@ table
    }
  }

  hear(letter) {
    let k = this.k;
    if (k === this.word.length) {
      k = this.border[k - 1];                        //@ again
    }
    while (k > 0 && letter !== this.word[k]) {       //@ back
      k = this.border[k - 1];                        //@ back
    }
    if (letter === this.word[k]) k++;                //@ fit grow
    this.k = k;
    return k === this.word.length;                   //@ say
  }
}
` } }],
}
