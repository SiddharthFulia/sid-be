// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function memoryOf(size) {
  let leaves = 1
  while (leaves < size) leaves *= 2
  const longest = Array(2 * leaves).fill(0), taken = Array(size).fill(0), begin = Array(size + 1).fill(-1)
  const put = (start, length) => {
    let i = leaves + start
    longest[i] = length
    if (length) begin[start + length] = start
    while (i > 1) {
      i >>= 1
      const best = Math.max(longest[2 * i], longest[2 * i + 1])
      if (longest[i] === best) break
      longest[i] = best
    }
  }
  put(0, size)
  return {
    leaves, longest, taken,
    lend(count) {
      if (longest[1] < count) return -1
      let i = 1
      while (i < leaves) { i *= 2; if (longest[i] < count) i++ }
      const address = i - leaves, gap = longest[i]
      put(address, 0)
      if (gap > count) put(address + count, gap - count)
      taken[address] = count
      return address
    },
    giveBack(address) {
      if (address >= size || !taken[address]) return -1
      let start = address, end = address + taken[address]
      taken[address] = 0
      const behind = end < size ? longest[leaves + end] : 0
      if (behind) { put(end, 0); end += behind }
      const left = begin[address]
      if (left >= 0 && longest[leaves + left] === address - left) start = left
      put(start, end - start)
      return end - start
    },
  }
}
export default {
  level: 'hard',
  sections: ['design', 'range-queries'],
  call: {
    kind: 'class',
    name: 'Memory',
    takes: {
      size: { type: 'int', label: 'Places of the memory', min: 1, max: 1000000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000, least: 1, upTo: 60000, most: 12 },
    },
    does: { lend: { takes: { count: 'int' }, gives: 'int' }, giveBack: { takes: { address: 'int' }, gives: 'int' } },
    valid: ({ calls }) => (calls.some(([verb, x]) => verb === 'lend' && x < 1) ? 'A program has to ask for at least one place.' : undefined),
  },
  examples: [
    { in: { size: 8, calls: [['lend', 3], ['lend', 2], ['lend', 2], ['giveBack', 0], ['lend', 2], ['giveBack', 3], ['lend', 3], ['giveBack', 4], ['lend', 2]] }, out: [0, 3, 5, 3, 0, 3, 2, -1, -1], why: 'The fourth block takes places 0 and 1, so place 2 stays free. When the block at 3 comes back, 2, 3 and 4 are one gap of 3, and the next block fits into it. No block begins at 4, and at the end only place 7 is free.' },
    { in: { size: 5, calls: [['giveBack', 0], ['lend', 5], ['lend', 1], ['giveBack', 0], ['lend', 6], ['lend', 4]] }, out: [-1, 0, -1, 5, -1, 0], why: 'At first nothing is lent, so nothing can come back. A block of 5 fills the whole memory, and 6 places never fit.' },
  ],
  hidden: [
    { name: 'A memory of one place', in: { size: 1, calls: [['lend', 2], ['lend', 1], ['lend', 1], ['giveBack', 0], ['lend', 1]] }, breaks: 'Asking for a gap that is longer than the block. One place has to do for one place, and a tree of one node has to work.', catches: ['Wants a gap longer than the block'] },
    { name: 'Free on both sides', in: { size: 6, calls: [['lend', 2], ['lend', 2], ['lend', 2], ['giveBack', 0], ['giveBack', 4], ['giveBack', 2], ['lend', 6]] }, breaks: 'Joining a returned block with one neighbour only, or with none. All 6 places are one gap in the end.', catches: ['Leaves gaps side by side', 'Joins only with the gap behind'] },
    { name: 'More than there is', in: { size: 3, calls: [['lend', 4]] }, breaks: 'Handing out a block that runs over the end. 4 places do not fit into a memory of 3.' },
    { name: 'From the front to the back', in: { size: 7, calls: [['lend', 2], ['lend', 2], ['lend', 2], ['giveBack', 0], ['giveBack', 2], ['giveBack', 4], ['giveBack', 0]] }, breaks: 'Looking only behind the returned block. The free places lie before it each time, and the gap grows to 2, 4 and 7. Then a block comes back twice.', catches: ['Joins only with the gap behind', 'Takes a block back twice'] },
    { name: 'The end of the memory is tighter', in: { size: 6, calls: [['lend', 3], ['giveBack', 2], ['lend', 1], ['giveBack', 0], ['lend', 2], ['giveBack', 1], ['lend', 2]] }, breaks: 'Choosing the two places at the end, since they fit exactly. The gap of 3 at the front comes first.', catches: ['Takes the gap that fits best', 'Takes any address inside a block'] },
    { name: 'An address in the middle', in: { size: 5, calls: [['lend', 3], ['giveBack', 1], ['giveBack', 2], ['lend', 3], ['giveBack', 0]] }, breaks: 'Freeing the block that lies over the address. It has to **begin** there.', catches: ['Takes any address inside a block'] },
    { name: 'A tighter gap farther right', in: { size: 8, calls: [['lend', 3], ['lend', 1], ['lend', 2], ['lend', 2], ['giveBack', 0], ['giveBack', 4], ['lend', 2], ['lend', 2]] }, breaks: 'Choosing the gap with the fewest places left over. The gap at 4 fits exactly, but the one at 0 comes first.', catches: ['Takes the gap that fits best'] },
    { name: 'Three gaps to choose from', in: { size: 8, calls: [['lend', 3], ['lend', 1], ['lend', 2], ['lend', 1], ['giveBack', 0], ['giveBack', 4], ['lend', 1], ['lend', 2], ['lend', 2]] }, breaks: 'Any other order than from the left. Gaps of 3, 2 and 1 are there, and a single place is wanted: it comes from the gap of 3.', catches: ['Takes the gap that fits best'] },
    { name: 'The gap before it is used up', in: { size: 6, calls: [['lend', 2], ['lend', 2], ['giveBack', 0], ['lend', 2], ['giveBack', 2]] }, breaks: 'An old note about a gap. Places 0 and 1 were free once, but they are lent again, so the gap has 4 places and not 6.', catches: ['Believes an old note about a gap'] },
    { name: 'Addresses beyond the end', in: { size: 3, calls: [['giveBack', 3], ['giveBack', 1000000], ['lend', 1000000], ['lend', 2], ['giveBack', 2]] }, breaks: 'Reading behind the last place. Anybody may name any address, and the answer is -1.' },
    { name: '5,000 calls, by chance', size: 5000, make: 'random', breaks: 'Not noting that a block has come back, or freeing a block by an address in its middle. Some calls name addresses at which nothing begins.', catches: ['Takes a block back twice', 'Takes any address inside a block', 'Leaves gaps side by side'] },
    { name: 'Largest size, one place each', size: 60000, make: (r, n) => ({ size: 1000000, calls: range(0, n).map(() => ['lend', 1]) }), want: ({ calls }) => calls.map((_, i) => i), breaks: 'Walking past all blocks to the first gap. In the end 59,999 blocks lie before it, and all walks together have 1.8 billion steps.', catches: ['chain-of-blocks'] },
    { name: 'Largest size, gaps too small', size: 60000, make(r, n) {
      const blocks = Math.ceil(n / 2), back = Math.floor(n / 4)
      return { size: 1000000, calls: range(0, n).map((i) => (i < blocks ? ['lend', 3] : i < blocks + back ? ['giveBack', 6 * (i - blocks)] : ['lend', 4])) }
    }, breaks: 'Looking at the gaps one by one. 15,000 gaps of 3 places lie in front, and then blocks of 4 are wanted.', catches: ['chain-of-blocks'] },
    { name: 'Largest size, everything comes back', size: 60000, make(r, n) {
      const blocks = (n - 1) >> 1, longs = r.ints(blocks, 1, 33), memory = memoryOf(1000000), at = longs.map((x) => memory.lend(x)), rest = n - 1 - 2 * blocks
      return { size: 1000000, calls: [...longs.map((x) => ['lend', x]), ...r.shuffle(at).map((a) => ['giveBack', a]), ...range(0, rest).map(() => ['giveBack', 7]), ['lend', 1000000]] }
    }, breaks: 'A single gap that is not joined with its neighbour. At the very end one program wants the whole memory.', catches: ['chain-of-blocks', 'Leaves gaps side by side', 'Joins only with the gap behind'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Any wrong note: thousands of blocks come back in no order, and each later address depends on all gaps before it.', catches: ['chain-of-blocks', 'Leaves gaps side by side', 'Joins only with the gap behind', 'Takes a block back twice', 'Believes an old note about a gap'] },
  ],
  random(r, n = r.int(7, 12)) {
    const small = n <= 12, size = small ? r.int(4, 8) : 1000000, memory = memoryOf(size), lent = []
    let gone = 0
    const calls = r.list(n, () => {
      if (lent.length && r.chance(small ? 0.45 : 0.42)) {
        const i = r.int(0, lent.length - 1), address = lent[i]
        if (r.chance(0.15)) {
          const odd = r.chance(0.5) ? gone : r.int(0, size)
          return ['giveBack', lent.includes(odd) ? size : odd]
        }
        lent[i] = lent[lent.length - 1]
        lent.pop()
        memory.giveBack(address)
        gone = address
        return ['giveBack', address]
      }
      const count = small ? r.int(1, r.chance(0.5) ? 2 : 4) : r.chance(0.01) ? r.int(1000, 50000) : r.int(1, 120), address = memory.lend(count)
      if (address >= 0) lent.push(address)
      return ['lend', count]
    })
    return { size, calls }
  },
  worst: (n) => ({ size: 1000000, calls: range(0, n).map(() => ['lend', 1]) }),
  approaches: [{ code: { js: `
class Memory {
  constructor(size) {
    this.size = size;
    this.leaves = 1;
    while (this.leaves < size) this.leaves *= 2;
    this.longest = new Int32Array(2 * this.leaves);
    this.taken = new Int32Array(size);
    this.begin = new Int32Array(size + 1).fill(-1);
    this.put(0, size);                                        //@ begin
  }
  put(start, length) {
    const longest = this.longest;
    let i = this.leaves + start;
    longest[i] = length;
    if (length) this.begin[start + length] = start;
    while (i > 1) {
      i >>= 1;
      const best = Math.max(longest[2 * i], longest[2 * i + 1]);
      if (longest[i] === best) break;
      longest[i] = best;
    }
  }
  lend(count) {
    if (this.longest[1] < count) return -1;                   //@ none
    let i = 1;
    while (i < this.leaves) {
      i *= 2;                                                 //@ down
      if (this.longest[i] < count) i++;                       //@ down
    }
    const address = i - this.leaves, gap = this.longest[i];
    this.put(address, 0);                                     //@ take
    if (gap > count) this.put(address + count, gap - count);  //@ rest
    this.taken[address] = count;                              //@ take
    return address;                                           //@ take
  }
  giveBack(address) {
    if (address >= this.size || !this.taken[address]) return -1;   //@ stranger
    let start = address, end = address + this.taken[address];
    this.taken[address] = 0;                                  //@ free
    const behind = end < this.size ? this.longest[this.leaves + end] : 0;
    if (behind) {
      this.put(end, 0);                                       //@ behind
      end += behind;                                          //@ behind
    }
    const left = this.begin[address];
    if (left >= 0 && this.longest[this.leaves + left] === address - left) {
      start = left;                                           //@ before
    }
    this.put(start, end - start);                             //@ gap
    return end - start;                                       //@ gap
  }
}
` } }],
}
