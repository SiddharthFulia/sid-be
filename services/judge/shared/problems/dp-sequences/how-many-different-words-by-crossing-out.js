// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'countWords',
    takes: { train: { type: 'string', label: 'Letters on the wagons', least: 1, upTo: 100000, most: 5, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { train: 'papa' }, out: 11, why: 'One letter: p, a. Two: pp, pa, ap, aa. Three: ppa, pap, paa, apa. And papa itself. Each p alone shows the same word, so it counts once.' },
    { in: { train: 'zoo' }, out: 5, why: 'z, o, zo, oo and zoo. There are 7 ways to leave wagons, but zo and o each come up twice.' },
    { in: { train: 'lamp' }, out: 15, why: 'All letters differ, so each choice of wagons shows another word: 2 · 2 · 2 · 2, less the empty train.' },
  ],
  hidden: [
    { name: 'A single wagon', in: { train: 'x' }, breaks: 'Counting the train without wagons too. One wagon shows one word.' },
    { name: 'The same letter six times', in: { train: 'eeeeee' }, breaks: 'Counting choices and not words. 63 choices of wagons show just 6 words, one for each length.', catches: ['Counts every choice of wagons', 'Takes off one word for a letter that came before'] },
    { name: 'Two letters in a row', in: { train: 'ballon' }, breaks: 'Forgetting that a second l makes more than the word l again. bl, al and bal come up twice as well.', catches: ['Takes off one word for a letter that came before'] },
    { name: 'The same letter further away', in: { train: 'tea' + 'pot' }, breaks: 'Comparing a wagon only with the one in front of it. The two t stand far apart and still make the same word t.', catches: ['Looks only at the wagon in front'] },
    { name: 'A letter for the third time', in: { train: 'dadad' }, breaks: 'Taking off what the first d made. By the third d it is the second one whose words come up again, and it made more.', catches: ['Takes off what the first copy made'] },
    { name: 'A letter that comes back', in: { train: 'level' }, breaks: 'Taking off all words that were there after the last copy. Only those that end with this letter come up again.', catches: ['Takes off all words up to the last copy'] },
    { name: 'The whole alphabet', make: () => ({ train: LETTERS }), want: () => 67108863, breaks: 'Keeping all words in memory. 26 different letters already show 67 million of them.', catches: ['collect-them'] },
    { name: 'Ten letters, four times', make: () => ({ train: 'abcdefghij'.repeat(4) }), want: () => 455284834, breaks: 'A remainder below 0. After taking off, the number can be negative, and then 1,000,000,007 has to be added.', catches: ['collect-them', 'Lets the remainder fall below 0'] },
    { name: 'Nine letters, five times', make: () => ({ train: 'zyxwvutsr'.repeat(5) }), want: () => 172140846, breaks: 'The same slip at another place. In Java, C++ and JavaScript the remainder of a negative number is negative.', catches: ['collect-them', 'Lets the remainder fall below 0'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Taking the remainder only at the end. The count has tens of thousands of digits long before that.', catches: ['collect-them', 'Counts every choice of wagons'] },
    { name: 'Largest size, one letter', size: 100000, make: (r, n) => ({ train: 'o'.repeat(n) }), want: ({ train }) => train.length, breaks: 'Taking off too little. With each o all older words come up again, and only one is new. Writing out these 100,000 words takes 5 billion letters.', catches: ['collect-them', 'Counts every choice of wagons', 'Takes off one word for a letter that came before'] },
    { name: 'Largest size, alphabet after alphabet', size: 100000, make: (r, n) => ({ train: LETTERS.repeat(Math.ceil(n / 26)).slice(0, n) }), breaks: 'Keeping the number of the first copy. Each letter comes almost 4,000 times here, and only the copy before counts.', catches: ['collect-them', 'Takes off what the first copy made'] },
  ],
  random: (r, n = null) => ({ train: n ? r.word(n, LETTERS) : r.word(r.int(1, 5), r.pick(['ab', 'abc', 'nose'])) }),
  worst: (n) => ({ train: range(0, n).map((i) => LETTERS[i % 26]).join('') }),
  approaches: [{ code: { js: `
function countWords(train) {
  const MOD = 1000000007;
  let total = 0;                                       //@ begin
  const last = new Array(26).fill(0);                  //@ begin
  for (let i = 0; i < train.length; i++) {
    const letter = train.charCodeAt(i) - 97;
    const made = total + 1, again = last[letter];      //@ make
    total = (total + made - again + MOD) % MOD;        //@ add
    last[letter] = made;                               //@ add
  }
  return total;                                        //@ end
}
` } }],
}
