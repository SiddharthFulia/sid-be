// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['design', 'search-trees'],
  call: {
    kind: 'class',
    name: 'LevelList',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 1000000000, least: 1, upTo: 90000, most: 14 } },
    does: {
      add: { takes: { x: 'int' }, gives: 'bool' },
      remove: { takes: { x: 'int' }, gives: 'bool' },
      has: { takes: { x: 'int' }, gives: 'bool' },
      atLeast: { takes: { x: 'int' }, gives: 'int' },
    },
  },
  examples: [
    { in: { calls: [['add', 20], ['add', 50], ['add', 35], ['add', 8], ['add', 35], ['has', 50], ['atLeast', 36], ['remove', 35], ['atLeast', 21]] }, out: [true, true, true, true, false, true, 50, true, 50], why: 'The second 35 is not put in again. The first number from 36 on is 50. When 35 is removed it is gone at once, so the first number from 21 on is 50 as well.' },
    { in: { calls: [['atLeast', 1], ['add', 7], ['atLeast', 7], ['atLeast', 8], ['remove', 9]] }, out: [-1, true, 7, -1, false], why: 'The store is empty at first. 7 is not smaller than 7, so it counts. Nothing from 8 on is there, and a 9 cannot be removed.' },
  ],
  hidden: [
    { name: 'Nothing to take out', in: { calls: [['remove', 5]] }, breaks: 'Following an arrow that leads nowhere. The store is empty, and removing a number that is not there has to answer `false`.', catches: ['Says true when nothing was there to remove'] },
    { name: 'Emptied again', in: { calls: [['add', 5], ['remove', 5], ['has', 5], ['atLeast', 5], ['remove', 5]] }, breaks: 'Reading the node behind the gap without asking whether there is one. After the only number has left, every question is a question to an empty store.', catches: ['Says true when nothing was there to remove'] },
    { name: 'Twice in, once out', in: { calls: [['add', 7], ['add', 7], ['remove', 7], ['has', 7]] }, breaks: 'Putting an equal number in once more. After one removal a second 7 would still be there.', catches: ['Puts equal numbers in twice'] },
    { name: 'Smaller every time', in: { calls: [['add', 9], ['add', 6], ['add', 3], ['atLeast', 1], ['remove', 3], ['atLeast', 1]] }, breaks: 'Code without a start node in front of the smallest number. Each new number becomes the first one here, and then the first one leaves.' },
    { name: 'The number itself counts', in: { calls: [['add', 4], ['atLeast', 4], ['atLeast', 5]] }, breaks: 'Walking on while the next number is smaller **or equal**. Then the search for 4 runs past the 4 itself.', catches: ['Looks for a larger number instead of one from x on'] },
    { name: 'Closer on the other side', in: { calls: [['add', 10], ['add', 20], ['atLeast', 11], ['atLeast', 19]] }, breaks: 'Answering with the nearest number. To 11 that is the 10, but it is too small. Only numbers from 11 on count.', catches: ['Answers with the nearest number'] },
    { name: 'A high one goes, others come', in: { calls: [['add', 20], ['add', 60], ['remove', 20], ['add', 30], ['atLeast', 10], ['has', 30]] }, breaks: 'Untying a number on the lowest level only. If the 20 was raised, an upper level still leads to it, and the 30 is tied behind a node that has left.', catches: ['Unties only the lowest level'] },
    { name: 'The last one goes, a larger one comes', in: { calls: [['add', 50], ['add', 10], ['remove', 50], ['add', 70], ['atLeast', 20], ['has', 50]] }, breaks: 'Arrows of the upper levels that stay. If the 50 was raised, the 70 is tied in behind it, and a search along the lowest level never gets there.', catches: ['Unties only the lowest level'] },
    { name: 'The smallest and the largest', in: { calls: [['add', 1000000000], ['add', 1], ['atLeast', 1], ['atLeast', 2], ['atLeast', 1000000000], ['remove', 1000000000], ['atLeast', 2]] }, breaks: 'A start node with the value 1, or an end node with the value 1,000,000,000. Both are ordinary numbers of this store.' },
    { name: 'Largest size, always to the far end', size: 90000, make: 'worst', breaks: 'Walking through one list. 67,500 numbers are in it, and the largest one is asked for 22,500 times: 1.5 billion steps.', catches: ['one-list'] },
    { name: 'Largest size, in rising order', size: 90000, make: (r, n) => ({ calls: range(0, n).map((i) => (i < n >> 1 ? ['add', 3 * i + 3] : i % 2 ? ['has', 3 * r.int(1, n >> 1)] : ['atLeast', 3 * r.int(1, n >> 1) - 1])) }), breaks: 'A search tree without balance, or one list. Sorted numbers turn both into a chain of 45,000, and every search walks along it.', catches: ['one-list'] },
    { name: 'Largest size, by chance', size: 90000, make: 'random', breaks: 'One list again, and every arrow that is forgotten when a number leaves: thousands are removed here while others come.', catches: ['one-list', 'Unties only the lowest level', 'Puts equal numbers in twice', 'Looks for a larger number instead of one from x on'] },
  ],
  random(r, n = r.int(1, 14)) {
    const small = n <= 14, top = 12, seen = []
    const calls = r.list(n, (i) => {
      const verb = r.pick(small ? ['add', 'add', 'add', 'remove', 'has', 'atLeast'] : ['add', 'add', 'add', 'add', 'remove', 'remove', 'has', 'atLeast', 'atLeast'])
      const old = seen.length && r.chance(verb === 'add' ? 0.15 : 0.7), x = old ? r.pick(seen) : small ? r.int(1, top) : Math.floor((700000000 * i) / n) + r.int(1, 300000000)
      if (verb === 'add') seen.push(x)
      return [verb, x]
    })
    return { calls }
  },
  worst: (n) => ({ calls: range(0, n).map((i) => (4 * i < 3 * n ? ['add', 2 * i + 2] : ['has', 2 * Math.ceil((3 * n) / 4)])) }),
  approaches: [{ code: { js: `
class LevelList {
  constructor() {
    this.start = { value: 0, next: Array(17).fill(null) };   //@ begin
    this.seed = 2083;                                  //@ begin
  }
  height() {
    let height = 1;                                    //@ coin
    while (height < 17) {                              //@ coin
      this.seed = this.seed * 48271 % 2147483647;      //@ coin
      if (this.seed % 2 === 0) break;                  //@ coin
      height++;
    }
    return height;                                     //@ coin
  }
  path(x) {
    const path = Array(17);                            //@ walk
    let node = this.start;                             //@ walk
    for (let level = 16; level >= 0; level--) {        //@ walk
      let after = node.next[level];                    //@ walk
      while (after && after.value < x) {               //@ walk
        node = after;                                  //@ right
        after = node.next[level];                      //@ right
      }
      path[level] = node;                              //@ walk
    }
    return path;                                       //@ walk
  }
  atLeast(x) {
    const found = this.path(x)[0].next[0];             //@ look
    return found ? found.value : -1;                   //@ look
  }
  has(x) {
    return this.atLeast(x) === x;                      //@ has
  }
  add(x) {
    const path = this.path(x), found = path[0].next[0];
    if (found && found.value === x) return false;      //@ twice
    const node = { value: x, next: Array(this.height()).fill(null) };   //@ coin
    for (let level = 0; level < node.next.length; level++) {   //@ tie
      node.next[level] = path[level].next[level];      //@ tie
      path[level].next[level] = node;                  //@ tie
    }
    return true;                                       //@ tie
  }
  remove(x) {
    const path = this.path(x), node = path[0].next[0];
    if (!node || node.value !== x) return false;       //@ missing
    for (let level = 0; level < node.next.length; level++) {   //@ untie
      path[level].next[level] = node.next[level];      //@ untie
    }
    return true;                                       //@ untie
  }
}
` } }],
}
