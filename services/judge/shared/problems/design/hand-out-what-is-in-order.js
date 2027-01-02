// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays', 'hashing'],
  call: {
    kind: 'class',
    name: 'PlayInOrder',
    takes: { calls: { type: 'calls', label: 'Pieces in the order they arrive', min: 0, max: MOST, least: 1, upTo: 200000, most: 10 } },
    does: { arrive: { takes: { number: 'int', sound: 'int' }, gives: 'int[]' } },
    valid: ({ calls }) => (calls.every(([, number]) => number >= 1) ? undefined : 'The pieces are numbered from 1.'),
  },
  examples: [
    { in: { calls: [['arrive', 2, 40], ['arrive', 1, 70], ['arrive', 4, 10], ['arrive', 2, 40], ['arrive', 5, 30], ['arrive', 3, 90], ['arrive', 7, 20]] }, out: [[], [70, 40], [], [], [], [90, 10, 30], []], why: 'Piece 2 has to wait for piece 1, and then both go out. The second copy of piece 2 is thrown away. Pieces 4 and 5 wait until piece 3 has come. Piece 7 waits for piece 6.' },
    { in: { calls: [['arrive', 3, 5], ['arrive', 3, 8], ['arrive', 1, 6], ['arrive', 2, 4]] }, out: [[], [], [6], [4, 5]], why: 'Of the two copies of piece 3 the first one counts, so its sound is 5 and not 8.' },
  ],
  hidden: [
    { name: 'One piece, and not the first', in: { calls: [['arrive', 5, 3]] }, breaks: 'Handing out whatever arrives. Pieces 1 to 4 are missing, so the answer is an empty list.', catches: ['Hands out from the new piece on'] },
    { name: 'All in the right order', in: { calls: [['arrive', 1, 8], ['arrive', 2, 0], ['arrive', 3, 8], ['arrive', 4, 6]] }, breaks: 'Keeping a piece back until a later one has come. Here each one can go out at once, also the one with the sound 0.', catches: ['Takes a sound of 0 for a missing piece'] },
    { name: 'Backwards', in: { calls: [['arrive', 5, 11], ['arrive', 4, 12], ['arrive', 3, 13], ['arrive', 2, 14], ['arrive', 1, 15]] }, breaks: 'Handing out only the piece that was missing. When piece 1 comes at last, all five go out.', catches: ['Hands out one piece and stops', 'Hands out from the new piece on'] },
    { name: 'Old pieces come again', in: { calls: [['arrive', 1, 7], ['arrive', 2, 9], ['arrive', 3, 4], ['arrive', 1, 7], ['arrive', 3, 4], ['arrive', 4, 2]] }, breaks: 'Starting to play at any number that is not too large. Pieces 1 and 3 were heard already, and their copies give empty lists.', catches: ['Plays old pieces once more'] },
    { name: 'Two copies that differ', in: { calls: [['arrive', 2, 7], ['arrive', 2, 9], ['arrive', 1, 1]] }, breaks: 'Writing the later copy over the first one while it waits. Piece 2 came with the sound 7 first.', catches: ['Lets a later copy win'] },
    { name: 'A gap behind the gap', in: { calls: [['arrive', 2, 21], ['arrive', 3, 31], ['arrive', 5, 51], ['arrive', 6, 61], ['arrive', 1, 12], ['arrive', 4, 41]] }, breaks: 'Handing out everything that waits. Piece 1 frees 2 and 3, but 5 and 6 have to wait for 4.', catches: ['Hands out one piece and stops', 'Hands out from the new piece on'] },
    { name: 'Silence in the middle', in: { calls: [['arrive', 3, 6], ['arrive', 2, 0], ['arrive', 1, 5], ['arrive', 4, 0]] }, breaks: 'Testing the sound instead of the place. Piece 2 holds a 0 and is there, so 1, 2 and 3 go out together.', catches: ['Takes a sound of 0 for a missing piece', 'Hands out one piece and stops'] },
    { name: 'A number far away', in: { calls: [['arrive', 1000000000, 0], ['arrive', 1, 1000000000], ['arrive', 999999999, 3]] }, breaks: 'A list with one place for each number. It would need a billion places for three pieces.', catches: ['Hands out from the new piece on'] },
    { name: 'Largest size, nearly in order', size: 200000, make: (r, n) => ({ calls: range(0, n).map((i) => { const done = 8 * Math.floor(i / 9), k = i % 9; return ['arrive', k < 8 ? done + 8 - k : r.int(Math.max(1, done - 30), done + 8), r.int(0, 999)] }) }), breaks: 'Playing old pieces again. Each group of eight comes backwards, and then a copy of a piece that was heard shortly before.', catches: ['Plays old pieces once more', 'Hands out one piece and stops', 'Hands out from the new piece on'] },
    { name: 'Largest size, backwards', size: 200000, make: 'worst', want: ({ calls }) => calls.map((_, i) => (i < calls.length - 1 ? [] : calls.map((c) => c[2]).reverse())), breaks: 'Searching the pile for the next number. All 200,000 pieces wait until the last one comes, and each search reads the whole pile.', catches: ['search-the-pile', 'Hands out one piece and stops'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the pile for each arrival. Tens of thousands of pieces wait most of the time.', catches: ['search-the-pile', 'Hands out from the new piece on', 'Hands out one piece and stops', 'Lets a later copy win'] },
  ],
  random(r, n = r.int(3, 9)) {
    const small = n <= 9, kinds = Math.max(1, Math.round(n * (small ? 0.7 : 0.9)))
    const numbers = r.shuffle([...range(1, kinds + 1), ...r.list(n - kinds, () => r.int(1, kinds))])
    return { calls: numbers.map((number) => ['arrive', number, small ? r.int(0, 9) : r.int(0, 999)]) }
  },
  worst: (n) => ({ calls: range(0, n).map((i) => ['arrive', n - i, (i * 7) % 1000]) }),
  approaches: [{ code: { js: `
class PlayInOrder {
  constructor() {
    this.waiting = new Map();                    //@ begin
    this.next = 1;                               //@ begin
  }
  arrive(number, sound) {
    if (number < this.next || this.waiting.has(number)) return [];   //@ again
    this.waiting.set(number, sound);             //@ keep
    const ready = [];
    while (this.waiting.has(this.next)) {
      ready.push(this.waiting.get(this.next));   //@ hand
      this.waiting.delete(this.next);            //@ hand
      this.next++;                               //@ hand
    }
    return ready;                                //@ answer
  }
}
` } }],
}
