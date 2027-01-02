// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const SMALL = 'abcdefghijklmnopqrstuvwxyz'
const fibonacci = (n) => { let [a, b] = ['a', 'ab']; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
const SET = `
function differentPictures(flags, k) {
  const cards = new Set();                                //@ begin
  for (let i = 0; i + k <= flags.length; i++) {
    const picture = flags.slice(i, i + k);                //@ look
    cards.add(picture);                                   //@ look
  }
  return cards.size;                                      //@ end
}
`
export default {
  level: 'easy',
  sections: ['hashing', 'sliding-window'],
  call: {
    name: 'differentPictures',
    takes: {
      flags: { type: 'string', label: 'Flags', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'int', label: 'Flags in the frame', min: 1, max: 50, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { flags: 'banaban', k: 2 }, out: 4, why: 'The frame shows ba, an, na, ab, ba and an. The last two have cards already, so there are four.' },
    { in: { flags: 'rrrgrrr', k: 3 }, out: 4, why: 'The pictures are rrr, rrg, rgr, grr and once more rrr. Four of them are different.' },
    { in: { flags: 'sos', k: 5 }, out: 0, why: 'Only three flags hang there, so a frame for five is never full.' },
  ],
  hidden: [
    { name: 'One flag', in: { flags: 'w', k: 1 }, breaks: 'Running over the places with `<` where `<=` is needed. The first place is the last one here.', catches: ['Forgets the last place'] },
    { name: 'The frame is too wide', in: { flags: 'keel', k: 9 }, breaks: 'Cutting out what is left of the line and taking it for a picture, or returning a number below zero.', catches: ['Takes pictures that are not full', 'Counts the places'] },
    { name: 'The frame is as wide as the line', in: { flags: 'mast', k: 4 }, breaks: 'Forgetting the only place there is.', catches: ['Forgets the last place'] },
    { name: 'Something new at the very end', in: { flags: 'ababac', k: 2 }, breaks: 'Stopping one place too early. The picture ac is only at the end of the line.', catches: ['Forgets the last place'] },
    { name: 'The same flags in another order', in: { flags: 'stoptops', k: 4 }, breaks: 'Asking only which flags are in the frame. “stop” and “tops” have the same ones and are two pictures.', catches: ['Does not look at the order'] },
    { name: 'Equal flags all the way', in: { flags: 'yyyyyyyy', k: 3 }, breaks: 'Counting places. There are six of them, and all show the same.', catches: ['Counts the places'] },
    { name: 'Pictures that overlap', in: { flags: 'abcabcab', k: 3 }, breaks: 'Moving the frame on by its whole width. Then bca and cab are never seen.', catches: ['Moves the frame by its whole width'] },
    { name: '300 flags of two kinds', size: 300, make: (r, n) => ({ flags: r.word(n, 'ab'), k: 4 }), breaks: 'Losing a picture on the way. Of the 16 that are possible nearly all come.', catches: ['Does not look at the order'] },
    { name: 'Largest size, nearly all different', size: 100000, make: (r, n) => ({ flags: r.word(n, SMALL), k: Math.min(50, n) }), breaks: 'Going through all cards for each picture. There are nearly 100,000 of them in the end.', catches: ['a-list-of-cards'] },
    { name: 'Largest size, two kinds of flags', size: 100000, make: (r, n) => ({ flags: r.word(n, 'ab'), k: Math.min(30, n) }), breaks: 'Going through all cards for each picture. With thirty flags in the frame hardly any picture comes twice.', catches: ['a-list-of-cards', 'Moves the frame by its whole width'] },
    { name: 'Largest size, one kind of flag', size: 100000, make: (r, n) => ({ flags: 'a'.repeat(n), k: Math.min(50, n) }), want: () => 1, breaks: 'Counting places instead of pictures. All 99,951 places show the same.', catches: ['Counts the places'] },
    { name: 'Largest size, always nearly the same', size: 100000, make: (r, n) => ({ flags: fibonacci(n), k: Math.min(50, n) }), breaks: 'Forgetting pictures between two that are equal. This line repeats itself everywhere, but never with a fixed step.', catches: ['Counts the places'] },
  ],
  random(r, n = r.int(1, 8)) {
    return { flags: r.word(n, r.pick(['ab', 'ab', 'abc'])), k: n > 10 ? r.int(1, 50) : r.chance(0.12) ? n + r.int(1, 2) : r.int(1, Math.max(1, Math.min(4, n))) }
  },
  approaches: [{ code: { js: SET } }],
}
