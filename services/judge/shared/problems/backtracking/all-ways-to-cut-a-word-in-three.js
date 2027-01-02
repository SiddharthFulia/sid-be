// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'cutInThree',
    takes: { word: { type: 'string', label: 'Word', least: 3, upTo: 60, most: 7, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string[][]',
  },
  examples: [
    { in: { word: 'tulip' }, out: [['t', 'u', 'lip'], ['t', 'ul', 'ip'], ['t', 'uli', 'p'], ['tu', 'l', 'ip'], ['tu', 'li', 'p'], ['tul', 'i', 'p']], why: 'Three ways begin with “t”, two with “tu”, one with “tul”. With “tuli” on the first line there is only one letter left for two lines.' },
    { in: { word: 'sun' }, out: [['s', 'u', 'n']], why: 'Three letters for three lines: one letter each.' },
    { in: { word: 'noon' }, out: [['n', 'o', 'on'], ['n', 'oo', 'n'], ['no', 'o', 'n']], why: 'That letters repeat makes no difference. The cuts lie at other places, so these are three ways.' },
  ],
  hidden: [
    { name: 'The shortest word', in: { word: 'owl' }, breaks: 'Letting a cut lie in front of the first letter or behind the last one. Three letters have one single way.' },
    { name: 'Four letters', in: { word: 'frog' }, breaks: 'Beginning with the second cut behind the second letter every time. Behind “fr” the middle part would be empty.', catches: ['Begins the second cut at the same place each time'] },
    { name: 'Five letters', in: { word: 'bread' }, breaks: 'Moving the first cut in the inner loop. Then “br, e, ad” comes before “b, rea, d”.', catches: ['Lists by the second cut', 'Begins the second cut at the same place each time'] },
    { name: 'Two equal letters in front', in: { word: 'eel' }, breaks: 'Searching the word for the middle part. The first “e” is found, and the rest becomes “el” instead of “l”.', catches: ['Looks for the middle part by its letters'] },
    { name: 'One letter four times', in: { word: 'zzzz' }, breaks: 'Dropping ways that have the same parts in another order. One z, one z and two z can be written in three orders.', catches: ['Drops ways with the same parts', 'Looks for the middle part by its letters'] },
    { name: 'Two letters in turn', in: { word: 'yoyo' }, breaks: 'Comparing ways by their parts: “y, o, yo” and “yo, y, o” have the same three, but they are two ways.', catches: ['Drops ways with the same parts'] },
    { name: 'A part that comes twice', in: { word: 'cancan' }, breaks: 'Taking the first place where the middle part is found. In “ca, n, can” that works, in “can, c, an” it does not.', catches: ['Looks for the middle part by its letters', 'Lists by the second cut'] },
    { name: 'Sixty letters', size: 60, make: 'random', breaks: 'Deciding at each of the 59 gaps whether to cut, and counting the cuts at the end: that makes 2^59 rows.', catches: ['Lists by the second cut', 'Looks for the middle part by its letters'] },
    { name: 'Sixty equal letters', size: 60, make: (r, n) => ({ word: 'a'.repeat(n) }), breaks: 'Keeping the ways in a set of their parts. All 1,711 ways are asked for, and most share their parts with others.', catches: ['Drops ways with the same parts'] },
  ],
  random: (r, n = r.int(3, 7)) => ({ word: r.word(n, r.pick(n > 7 ? ['abcdefghijklmnopqrstuvwxyz'] : ['ab', 'abc', 'abcdefgh', 'abcdefghijklmnopqrstuvwxyz'])) }),
  worst: (n) => ({ word: 'abcdefghijklmnopqrstuvwxyz'.repeat(Math.ceil(n / 26)).slice(0, n) }),
  approaches: [{ code: { js: `
function cutInThree(word) {
  const ways = [], way = [];

  function cut(start, parts) {
    if (parts === 1) {
      ways.push([...way, word.slice(start)]);             //@ keep
      return;
    }
    for (let end = start + 1; end <= word.length - parts + 1; end++) {
      way.push(word.slice(start, end));                   //@ choose
      cut(end, parts - 1);                                //@ call
      way.pop();
    }
  }

  cut(0, 3);                                              //@ begin
  return ways;                                            //@ end
}
` } }],
}
