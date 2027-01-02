// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
function steep(r, n) { const names = r.shuffle([...LETTERS]), out = []; let a = 1, b = 1, i = 0; while (out.length < n && i < 26) { for (let k = 0; k < a && out.length < n; k++) out.push(names[i]); [a, b] = [b, a + b]; i++ } return r.shuffle(out).join('') }
export default {
  level: 'very hard',
  sections: ['binary-trees', 'design'],
  call: {
    name: 'sendText',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'referee' }, out: '100010001000000101111100', why: 'The first r is 10001, as r is number 17 if a is 0. Then e is 0 and 00100, and f is 00 and 00101. After that the codes are 11 for e, 11 for r, 0 for e and 0 for the last e.' },
    { in: { text: 'noon' }, out: '011010011100101', why: 'n is 01101 and o is 0 and 01110. The second o is 01. With that its leaf changes places with n, and so the last n is 01 as well.' },
    { in: { text: 'mmmm' }, out: '01100111', why: 'Once m is known, its leaf is right below the root, and 1 is enough.' },
  ],
  hidden: [
    { name: 'A single letter', in: { text: 'z' }, breaks: 'Expecting a way to "new" at the beginning. The tree is only this leaf, so five digits are all that is sent.' },
    { name: 'Sent before the change', in: { text: 'baa' }, breaks: 'Changing the tree and sending afterwards, or writing the way from the leaf upwards. The second a is 01.', catches: ['Changes the tree before sending', 'Reads the code from the leaf upwards'] },
    { name: 'A branch moves up', in: { text: 'acba' }, breaks: 'Changing only leaves. When b comes, the node above it has to change places too, and with it a whole branch.', catches: ['Never changes places', 'Only the letter changes places'] },
    { name: 'Past several others', in: { text: 'cbba' }, breaks: 'Changing places with the neighbour. Three nodes count 1 when the second b comes, and it has to go to the very first of them.', catches: ['Changes with the next one only'] },
    { name: 'Another way up', in: { text: 'cbbaa' }, breaks: 'Going on above the place where the leaf was before. Then the counts do not add up any more.', catches: ['Changes with the next one only'] },
    { name: 'Equal counts', in: { text: 'bacba' }, breaks: 'Building a best tree from the counts each time. Several trees are equally good here, but only one of them follows from the rule.', catches: ['Builds the best tree anew each time'] },
    { name: 'The whole alphabet backwards', in: { text: 'zyxwvutsrqponmlkjihgfedcba' }, breaks: 'Sending only five digits for a new letter. The other side would take them for the codes of known ones.', catches: ['Sends new letters without the way'] },
    { name: 'In turns', in: { text: 'abcdabcdabcdabcdabcd' }, breaks: 'A mistake with equal counts that shows only later. All four letters overtake each other again and again.', catches: ['Changes with the next one only', 'Never changes places'] },
    { name: 'A few hundred letters', size: 300, make: 'random', breaks: 'Whatever goes wrong only in larger trees. Both ways have to send the same digits.', catches: ['Never changes places', 'Changes with the next one only', 'Only the letter changes places', 'Builds the best tree anew each time'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => ({ text: range(0, n).map(() => LETTERS[r.int(0, 25)]).join('') }), breaks: 'Joining the whole result anew for each letter. It gets 480,000 digits long.' },
    { name: 'Largest size, very uneven', size: 100000, make: (r, n) => ({ text: steep(r, n) }), breaks: 'Codes in a fixed number of digits. The rarest letters here have ways of more than 15 digits.' },
    { name: 'Largest size, one letter only', size: 100000, make: (r, n) => ({ text: 'q'.repeat(n) }), breaks: 'Going through all that was read so far. Each of the 100,000 letters is a single 1, except for the first.' },
    { name: 'Largest size, in long stretches', size: 100000, make: (r, n) => { const names = r.shuffle([...LETTERS]); return { text: range(0, n).map((i) => names[Math.floor((i * 26) / n)]).join('') } }, breaks: 'Believing that a known letter stays near the root. Each one is overtaken by those that come later.' },
  ],
  random(r, n = r.int(1, 10)) { const k = n > 10 ? 26 : r.int(1, 4), from = r.int(0, 26 - k); return { text: range(0, n).map(() => LETTERS[from + (r.chance(0.5) ? r.int(0, k - 1) : r.int(0, (k - 1) >> 1))]).join('') } },
  worst: (n) => ({ text: range(0, n).map((i) => LETTERS[(i * 7) % 26]).join('') }),
  approaches: [{ code: { js: `
function sendText(text) {
  // 0 to 25 are the letters, 26 is "new", and 27 + j is the node above pair j
  const count = [0], inside = [26], where = [...Array(26).fill(-1), 0], sent = [];   //@ begin
  const above = (p) => (p > 0 ? where[27 + ((p - 1) >> 1)] : -1);   //@ begin
  for (const c of text) {
    const x = c.charCodeAt(0) - 97;
    let place = where[x] >= 0 ? where[x] : where[26], code = '';   //@ way
    for (let p = place; p > 0; p = above(p)) code = (p % 2) + code;   //@ way
    sent.push(code);                                   //@ way
    if (where[x] < 0) {
      sent.push(x.toString(2).padStart(5, '0'));
      inside[place] = where.length;                    //@ grow
      where.push(place);                               //@ grow
      place = count.length;                            //@ grow
      where[x] = place;                                //@ grow
      where[26] = place + 1;                           //@ grow
      count.push(0, 0);                                //@ grow
      inside.push(x, 26);                              //@ grow
    }
    while (place >= 0) {
      let front = place;
      while (front > 0 && count[front - 1] === count[place]) front--;
      if (front !== place && front !== above(place)) {
        const a = inside[place], b = inside[front];    //@ swap
        inside[place] = b;                             //@ swap
        inside[front] = a;                             //@ swap
        where[a] = front;                              //@ swap
        where[b] = place;                              //@ swap
        place = front;                                 //@ swap
      }
      count[place]++;                                  //@ count
      place = above(place);                            //@ count
    }
  }
  return sent.join('');                                //@ end
}
` } }],
}
