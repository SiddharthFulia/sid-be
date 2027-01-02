// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const adds = (...list) => list.map((x) => ['add', x])
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    kind: 'class',
    name: 'Album',
    takes: {
      places: { type: 'int', label: 'Places in the first album', min: 1, max: 1000, most: 6 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 250000, most: 12 },
    },
    does: { add: { takes: { stamp: 'int' } }, giveAway: { gives: 'int' }, at: { takes: { place: 'int' }, gives: 'int' }, moved: { gives: 'int' } },
  },
  examples: [
    { in: { places: 2, calls: [['add', 30], ['add', 50], ['moved'], ['add', 10], ['moved'], ['giveAway'], ['at', 2], ['add', 80], ['at', 2], ['moved']] }, out: [null, null, 0, null, 2, 10, -1, null, 80, 2], why: 'Two stamps fill the first album, and nothing has to move yet. The third one does not fit: 30 and 50 move into an album with four places. There is still room when 80 comes, so the number stays 2.' },
    { in: { places: 1, calls: [['add', 6], ['add', 6], ['add', 4], ['add', 9], ['add', 5], ['moved'], ['at', 1]] }, out: [null, null, null, null, null, 7, 6], why: 'The albums have 1, 2, 4 and 8 places. First 1 stamp moves, then 2, then 4. Together that is 7.' },
  ],
  hidden: [
    { name: 'Nothing but a question', in: { places: 1, calls: [['moved']] }, breaks: 'Counting a move before there was one. Nobody has put a stamp in.' },
    { name: 'An empty album', in: { places: 3, calls: [['giveAway'], ['at', 0], ['add', 4], ['at', 0], ['giveAway'], ['giveAway'], ['moved']] }, breaks: 'Going below zero stamps when somebody asks an empty album. Then the 4 does not get place 0.', catches: ['Goes below zero stamps'] },
    { name: 'Just full', in: { places: 3, calls: [...adds(5, 1, 7), ['moved']] }, breaks: 'Buying the next album as soon as the last place is taken. Nobody needs it yet, and nothing is moved.', catches: ['Moves as soon as the last place is taken'] },
    { name: 'One more than full', in: { places: 3, calls: [...adds(5, 1, 7, 2), ['moved'], ['at', 3]] }, breaks: 'Counting the new stamp as well. Three stamps are moved, and the fourth only gets its place.', catches: ['Counts the new stamp as moved'] },
    { name: 'Full again and again', in: { places: 2, calls: [...adds(...range(11, 28)), ['moved'], ['at', 16]] }, breaks: 'Buying albums that are only a little larger. With 2, 4, 8, 16 and 32 places 30 stamps are moved, with 2, 4, 6 and so on it is 72.', catches: ['Buys only as many places as at first', 'Counts the new stamp as moved'] },
    { name: 'Back and forth at the edge', in: { places: 2, calls: [...adds(8, 3, 9), ['giveAway'], ...adds(1), ['giveAway'], ...adds(7), ['moved']] }, breaks: 'Forgetting that the album is large already. Two stamps are in it again and again, but only once was it full with two.', catches: ['Forgets that the album stays large'] },
    { name: 'The place behind the last stamp', in: { places: 4, calls: [...adds(6, 8), ['giveAway'], ['at', 1], ['at', 0], ['at', 4]] }, breaks: 'Reading a stamp that was given away. The 8 may still be written in the list, but place 1 is empty.', catches: ['Shows stamps that were given away'] },
    { name: 'Emptied and filled again', in: { places: 1, calls: [...adds(5, 0, 6), ['giveAway'], ['giveAway'], ['giveAway'], ['giveAway'], ...adds(0, 2), ['at', 1], ['at', 2], ['moved']] }, breaks: 'Beginning with a small album after all stamps are gone. It still has four places, and the 6 is not at place 2 any more.', catches: ['Shows stamps that were given away', 'Forgets that the album stays large', 'Goes below zero stamps'] },
    { name: 'A place far away', in: { places: 2, calls: [...adds(MOST), ['at', MOST], ['at', 1], ['at', 0]] }, breaks: 'Reading behind the end of the album. In some languages that ends the program, and the right answer is -1.' },
    { name: 'Largest size, stamp after stamp', size: 250000, make: 'worst', breaks: 'Walking from the front to the first empty place. For the last of 250,000 stamps that is a walk past all others.', catches: ['walk-to-the-gap', 'Buys only as many places as at first'] },
    { name: 'Largest size, at the edge', size: 250000, make: (r, n) => { const k = 2 ** Math.floor(Math.log2(n - 3)); return { places: 1, calls: [...range(0, k + 1).map((i) => ['add', i]), ...range(0, n - k - 2).map((i) => (i % 2 ? ['add', i] : ['giveAway'])), ['moved']] } }, breaks: 'An album that shrinks or is bought again at the same number of stamps. Here one stamp goes and comes 59,000 times at just that point.', catches: ['walk-to-the-gap', 'Forgets that the album stays large'] },
    { name: 'Ten thousand calls, by chance', size: 10000, make: 'random', breaks: 'Any number that is wrong by one. Stamps come and go, and places behind the end are asked for as well.', catches: ['Shows stamps that were given away', 'Counts the new stamp as moved'] },
  ],
  random(r, n = r.int(4, 12)) {
    const small = n <= 12
    let count = 0
    return { places: small ? r.int(1, 3) : 1000, calls: r.list(n, () => {
      const verb = r.pick(['add', 'add', 'add', 'add', 'giveAway', 'at', 'at', 'moved'])
      count += verb === 'add' ? 1 : verb === 'giveAway' && count ? -1 : 0
      return verb === 'add' ? [verb, small ? r.int(0, 9) : r.int(0, MOST)] : verb === 'at' ? [verb, r.chance(0.5) ? r.int(Math.max(0, count - 2), count + 1) : r.int(0, count)] : [verb]
    }) }
  },
  worst: (n) => ({ places: 1, calls: range(0, n).map((i) => (i < n - 1 ? ['add', i] : ['moved'])) }),
  approaches: [{ code: { js: `
class Album {
  constructor(places) {
    this.album = new Array(places).fill(-1);     //@ begin
    this.count = 0;                              //@ begin
    this.moves = 0;                              //@ begin
  }
  add(stamp) {
    if (this.count === this.album.length) {      //@ full
      const larger = new Array(2 * this.count).fill(-1);   //@ move
      for (let k = 0; k < this.count; k++) larger[k] = this.album[k];   //@ move
      this.album = larger;                       //@ move
      this.moves += this.count;                  //@ move
    }
    this.album[this.count] = stamp;              //@ put
    this.count++;                                //@ put
  }
  giveAway() {
    if (this.count === 0) return -1;             //@ none
    this.count--;                                //@ take
    return this.album[this.count];               //@ take
  }
  at(place) {
    return place < this.count ? this.album[place] : -1;   //@ read
  }
  moved() {
    return this.moves;                           //@ moved
  }
}
` } }],
}
