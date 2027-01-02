// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'
const BACKWARDS = [...ALPHABET].reverse().join('')
export default {
  level: 'easy',
  sections: ['linked-lists', 'hashing'],
  call: {
    name: 'stampPlaces',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { text: 'goggles' }, out: [6, 14, 1, 0, 12, 7, 18], why: 'The g lies at place 6 and the o at place 14. Then o is in front and g behind it, at place 1. Now g is in front, so the next g is at place 0. The l was at place 11 at first, and the o has moved in front of it.' },
    { in: { text: 'eeee' }, out: [4, 0, 0, 0], why: 'After the first time the e always lies in front.' },
    { in: { text: 'cab' }, out: [2, 1, 2], why: 'When c is in front, a has moved back to place 1. Then the row begins with a, c, b.' },
  ],
  hidden: [
    { name: 'The last stamp', in: { text: 'z' }, breaks: 'Counting from 1. The z lies at place 25, because the front is place 0.' },
    { name: 'The same letter twice', in: { text: 'hh' }, breaks: 'Giving each letter a fixed number. The second h lies in front.', catches: ['Numbers the alphabet only once'] },
    { name: 'The front stamp moves back', in: { text: 'dab' }, breaks: 'Changing two stamps with each other. When d goes to the front, the a moves to place 1 and not to the gap at place 3.', catches: ['Swaps the stamp with the front one'] },
    { name: 'Two letters in turns', in: { text: 'bababa' }, breaks: 'Moving a stamp only when it is used for the first time. Here a and b change places with every letter, so each of them lies at place 1.', catches: ['Moves a stamp only the first time', 'Numbers the alphabet only once'] },
    { name: 'Always the first stamp', in: { text: 'aaa' }, breaks: 'Code that stumbles when the front stamp itself is taken. Nothing moves, and all places are 0.' },
    { name: 'A word with many letters', in: { text: 'wizardly' }, breaks: 'Moving too many stamps back. Only those before the stamp move, so the y still lies at place 24 at the end.', catches: ['Swaps the stamp with the front one'] },
    { name: '200 letters, four kinds', size: 200, make: (r, n) => ({ text: r.word(n, 'aemz') }), breaks: 'Every slip that adds up. The order of four letters changes again and again.', catches: ['Numbers the alphabet only once', 'Writes down the place after the move', 'Swaps the stamp with the front one', 'Moves a stamp only the first time'] },
    { name: 'Largest size, letters by chance', size: 50000, make: (r, n) => ({ text: r.word(n, ALPHABET) }), breaks: 'Any order that is wrong once. It would stay wrong for all letters behind it.', catches: ['Swaps the stamp with the front one', 'Moves a stamp only the first time'] },
    { name: 'Largest size, always the last stamp', size: 50000, make: (r, n) => ({ text: BACKWARDS.repeat(Math.ceil(n / 26)).slice(0, n) }), breaks: 'Nothing but slow code. Each letter was used longest ago, so its stamp lies at place 25 every time, and the whole row moves.', catches: ['Writes down the place after the move', 'Numbers the alphabet only once'] },
    { name: 'Largest size, one letter all through', size: 50000, make: (r, n) => ({ text: 'x'.repeat(n) }), breaks: 'Moving the front stamp as if it lay further back. Behind the first number, which is 23, come only zeros.', catches: ['Writes down the place after the move', 'Numbers the alphabet only once'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ text: r.word(n, r.pick(['abc', 'abcde', ALPHABET])) }),
  worst: (n) => ({ text: BACKWARDS.repeat(Math.ceil(n / 26)).slice(0, n) }),
  approaches: [{ code: { js: `
function stampPlaces(text) {
  const follower = Array.from({ length: 26 }, (_, i) => i + 1);  //@ begin
  const places = [];                                      //@ begin
  let front = 0;                                          //@ begin
  for (let i = 0; i < text.length; i++) {
    const wanted = text.charCodeAt(i) - 97;               //@ walk
    let place = 0, before = -1, here = front;             //@ walk
    while (here !== wanted) {                             //@ walk
      before = here;                                      //@ walk
      here = follower[here];                              //@ walk
      place++;                                            //@ walk
    }
    places.push(place);                                   //@ walk
    if (place > 0) {                                      //@ hook
      follower[before] = follower[here];                  //@ hook
      follower[here] = front;                             //@ hook
      front = here;                                       //@ hook
    }
  }
  return places;                                          //@ end
}
` } }],
}
