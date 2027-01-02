// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const A_TO_Z = 'abcdefghijklmnopqrstuvwxyz'
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['search-trees', 'linked-lists'],
  call: {
    kind: 'class',
    name: 'SharedText',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 12 } },
    does: {
      type: { takes: { number: 'int', after: 'int', letter: 'char' } },
      erase: { takes: { number: 'int' } },
      letterAt: { takes: { place: 'int' }, gives: 'string' },
      text: { takes: {}, gives: 'string' },
    },
    valid({ calls }) {
      const known = new Set([0])
      let texts = 0
      for (const [verb, number, after, letter] of calls) {
        if (verb === 'type') {
          if (known.has(number)) return `Number ${number} is used twice.`
          if (!known.has(after)) return `Letter ${number} arrives before letter ${after}, behind which it was typed.`
          if (number <= after) return 'A letter has a larger number than the one it was typed behind.'
          if (!A_TO_Z.includes(letter)) return 'Letters are a to z.'
          known.add(number)
        }
        if (verb === 'erase' && (!number || !known.has(number))) return `There is no letter ${number} to erase yet.`
        if (verb === 'text' && ++texts > 5) return 'The whole text is asked for at most 5 times.'
      }
    },
  },
  examples: [
    { in: { calls: [['type', 1, 0, 'c'], ['type', 2, 1, 'a'], ['type', 5, 2, 'r'], ['type', 3, 2, 't'], ['letterAt', 3], ['erase', 1], ['type', 6, 1, 'h'], ['type', 4, 3, 's'], ['letterAt', 1], ['type', 7, 6, 'e'], ['text']] }, out: [null, null, null, null, 't', null, null, null, 'a', null, 'hearts'], why: 'The r and the t were both typed behind the a. The r has the larger number, so the t goes behind it, although it arrives later: cart. Then the c is erased, and the h takes its place.' },
    { in: { calls: [['type', 1, 0, 'c'], ['type', 6, 1, 'h'], ['erase', 1], ['type', 7, 6, 'e'], ['type', 2, 1, 'a'], ['type', 3, 2, 't'], ['type', 5, 2, 'r'], ['letterAt', 5], ['erase', 1], ['type', 4, 3, 's'], ['letterAt', 5], ['text']] }, out: [null, null, null, null, null, null, null, '', null, null, 's', 'hearts'], why: 'The same letters in another order. The a was typed behind the c like the h, but has a smaller number. So it goes behind the h and the e. The text is the same in the end.' },
  ],
  hidden: [
    { name: 'Nothing but questions', in: { calls: [['letterAt', 0], ['text'], ['letterAt', 7]] }, breaks: 'Going into an empty tree. Nothing has been typed, so each answer is an empty text.' },
    { name: 'A single letter', in: { calls: [['type', 1, 0, 'a']] }, breaks: 'Expecting a second letter somewhere, or an answer from a call that has none.' },
    { name: 'Three behind the same one', in: { calls: [['type', 3, 0, 'o'], ['type', 10, 3, 'n'], ['type', 30, 3, 'p'], ['type', 20, 3, 'e'], ['text'], ['letterAt', 2]] }, breaks: 'Going by the order of arrival. The 20 arrives last and belongs between the 30 and the 10.', catches: ['Puts it directly behind its letter', 'Puts the smallest number first'] },
    { name: 'Past a whole branch', in: { calls: [['type', 4, 0, 'b'], ['type', 9, 4, 'u'], ['type', 11, 9, 's'], ['type', 12, 11, 'y'], ['type', 7, 4, 'x'], ['text'], ['letterAt', 4]] }, breaks: 'Skipping only the letters that were typed behind the same one. All that hangs on them has to be skipped as well.', catches: ['Skips only letters typed behind the same one'] },
    { name: 'Two words at the same place', in: { calls: [['type', 2, 0, 'y'], ['type', 4, 2, 'e'], ['type', 6, 4, 's'], ['type', 1, 0, 'n'], ['type', 3, 1, 'e'], ['type', 5, 3, 'w'], ['text']] }, breaks: 'Mixing the letters of two words. Both are typed at the beginning, and each one has to stay in one piece.', catches: ['Skips only letters typed behind the same one', 'Puts the smallest number first'] },
    { name: 'Typed behind an erased letter', in: { calls: [['type', 2, 0, 'm'], ['type', 5, 2, 'a'], ['type', 6, 5, 'p'], ['erase', 5], ['type', 8, 5, 'o'], ['text'], ['type', 7, 5, 'i'], ['text']] }, breaks: 'Throwing an erased letter away. The person who typed behind it did not know that it was gone.', catches: ['Takes erased letters out of the chain'] },
    { name: 'Erased twice', in: { calls: [['type', 1, 0, 'a'], ['type', 2, 1, 'b'], ['type', 3, 2, 'c'], ['erase', 2], ['erase', 2], ['letterAt', 1], ['letterAt', 2], ['text']] }, breaks: 'Counting a letter down twice. Two people may have erased the same one without knowing.', catches: ['Counts down at each erasing'] },
    { name: 'Everything erased, and a new start', in: { calls: [['type', 8, 0, 'u'], ['type', 9, 8, 'p'], ['erase', 9], ['erase', 8], ['letterAt', 0], ['text'], ['type', 10, 8, 'o'], ['type', 12, 9, 'k'], ['letterAt', 0], ['letterAt', 1], ['text']] }, breaks: 'Counting places with the erased letters. There are four letters at the end, and only two can be seen.', catches: ['Counts erased letters as well', 'Takes erased letters out of the chain'] },
    { name: 'Five times the whole text', in: { calls: [['text'], ['type', 1, 0, 'i'], ['text'], ['type', 1000000000, 0, 'h'], ['text'], ['type', 500, 1, 't'], ['text'], ['erase', 1], ['text']] }, breaks: 'Changing something while the text is read out. And the largest number there is must not count as the end.' },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip in a longer life. Here many letters arrive late, and a tenth of them are erased.', catches: ['Puts it directly behind its letter', 'Skips only letters typed behind the same one', 'Counts erased letters as well', 'Counts down at each erasing'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Counting through the text for each question. It grows to more than 100,000 letters.', catches: ['read-it-all-out', 'skip-along-the-chain'] },
    {
      name: 'Largest size, one place again and again', size: 200000,
      make: (r, n) => { const half = n >> 1; return { calls: range(0, n).map((i) => (i < half ? ['type', i + 1, i, r.pick([...A_TO_Z])] : i % 2 ? ['erase', i - half + 1] : ['letterAt', Math.max(0, half - 1 - (i - half) - r.int(0, 9))])) } },
      breaks: 'Being quick only if nothing changes. Before each question a letter at the front goes, so all places behind it move.',
      catches: ['read-it-all-out', 'skip-along-the-chain'],
    },
    {
      name: 'Largest size, a long word comes first', size: 200000,
      make: (r, n) => { const half = n >> 1, big = 500000000; return { calls: range(0, n).map((i) => (i < half ? ['type', big + i, i ? big + i - 1 : 0, r.pick([...A_TO_Z])] : i > n - 4 ? ['letterAt', half + r.int(0, Math.max(0, half - 5))] : ['type', i - half + 1, 0, r.pick([...A_TO_Z])])) } },
      breaks: 'Skipping letter by letter. Each of the 100,000 older letters has to pass a word of 100,000 letters.',
      catches: ['skip-along-the-chain'],
    },
  ],
  random(r, n = r.int(5, 12)) {
    const calls = [], known = [0], used = new Set([0]), small = n <= 12
    let top = 0, texts = 0
    for (let i = 0; i < n; i++) {
      const roll = r.int(1, 100)
      if (known.length < 3 || roll <= 62) {
        const after = r.chance(small ? 0.4 : 0.8) ? known[known.length - 1] : r.pick(known)
        let number = after + r.int(1, small ? 4 : 9)
        if (used.has(number)) number = top + r.int(1, 3)
        used.add(number)
        known.push(number)
        top = Math.max(top, number)
        calls.push(['type', number, after, r.pick([...A_TO_Z])])
      } else if (roll <= 75) calls.push(['erase', known[r.int(small ? Math.max(1, known.length - 3) : 1, known.length - 1)]])
      else if (roll > 92 && small && texts < 5) { texts++; calls.push(['text']) } else calls.push(['letterAt', small ? r.int(0, known.length - 1) : Math.max(0, Math.floor(known.length * 0.8) - r.int(0, 9))])
    }
    if (n <= 1000) calls[n - 1] = ['text']
    return { calls }
  },
  worst: (n) => { const half = n >> 1; return { calls: range(0, n).map((i) => (i < half ? ['type', n + i, i ? n + i - 1 : 0, 'a'] : i % 2 ? ['letterAt', half - 1] : ['type', i - half + 1, 0, 'b'])) } },
  approaches: [{ code: { js: `
let EMPTY = null;
class Node {
  constructor(number, letter, luck) {
    this.number = this.low = number;
    this.letter = letter;
    this.luck = luck;
    this.seen = letter.length;
    this.left = this.right = this.up = EMPTY;
  }
}
EMPTY = new Node(Infinity, '', -1);

class SharedText {
  constructor() {
    this.end = new Node(-1, '', 2);              //@ begin
    const start = this.end.left = new Node(0, '', 0);   //@ begin
    start.up = this.end;                         //@ begin
    this.nodes = new Map([[0, start]]);          //@ begin
  }
  nextSmaller(node, number) {
    while (node.right.low > number) {            //@ find
      while (node.up.right === node) node = node.up;
      node = node.up;
      if (node.number < number) return node;
    }
    node = node.right;
    while (node.left.low < number || node.number > number) {
      node = node.left.low < number ? node.left : node.right;
    }
    return node;
  }
  type(number, after, letter) {
    let up = this.nextSmaller(this.nodes.get(after), number);   //@ find
    const fresh = new Node(number, letter, Math.random());   //@ hang
    this.nodes.set(number, fresh);               //@ hang
    if (up.left === EMPTY) up.left = fresh;
    else {
      for (up = up.left; up.right !== EMPTY;) up = up.right;
      up.right = fresh;
    }
    fresh.up = up;                               //@ hang
    for (; up !== EMPTY; up = up.up) {           //@ hang
      up.low = Math.min(up.low, number);         //@ hang
      up.seen++;                                 //@ hang
    }
    while (fresh.up.luck < fresh.luck) this.turn(fresh);   //@ turn
  }
  turn(node) {
    const below = node.up, top = below.up, left = below.left === node;   //@ turn
    const move = left ? node.right : node.left;  //@ turn
    if (left) below.left = move, node.right = below;
    else below.right = move, node.left = below;
    move.up = below;                             //@ turn
    below.up = node;                             //@ turn
    node.up = top;                               //@ turn
    if (top.left === below) top.left = node;
    else top.right = node;
    node.low = below.low;                        //@ turn
    node.seen = below.seen;                      //@ turn
    below.low = Math.min(below.number, below.left.low, below.right.low);   //@ turn
    below.seen = below.left.seen + below.letter.length + below.right.seen;   //@ turn
  }
  erase(number) {
    let node = this.nodes.get(number);           //@ erase
    const gone = node.letter.length;             //@ erase
    node.letter = '';                            //@ erase
    for (; node !== EMPTY; node = node.up) node.seen -= gone;   //@ erase
  }
  letterAt(place) {
    let node = this.end;
    if (place >= node.seen) return '';           //@ none
    while (place !== node.left.seen || !node.letter) {   //@ ask
      if (place < node.left.seen) node = node.left;
      else {
        place -= node.left.seen + node.letter.length;
        node = node.right;
      }
    }
    return node.letter;                          //@ found
  }
  text(node = this.end) {
    if (node === EMPTY) return '';
    return this.text(node.left) + node.letter + this.text(node.right);   //@ text
  }
}
` } }],
}
