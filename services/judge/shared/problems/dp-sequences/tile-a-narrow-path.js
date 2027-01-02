// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-grids', 'dp-advanced'],
  call: {
    name: 'waysToLay',
    takes: { length: { type: 'int', label: 'Length of the path in metres', min: 1, max: 75, most: 6 } },
    gives: 'long',
  },
  examples: [
    { in: { length: 6 }, out: 13, why: 'In one way all six slabs lie across, in another one all six lie along. The other eleven ways mix both.' },
    { in: { length: 5 }, out: 8, why: 'All five slabs across is one way. Four ways have two slabs along, and three ways have four slabs along.' },
  ],
  hidden: [
    { name: 'A single metre', in: { length: 1 }, breaks: 'Going on to a path of 2 metres without a look at the length. Here one slab is all there is.' },
    { name: 'Two metres', in: { length: 2 }, breaks: 'Starting the row of numbers one place too early. Both slabs across or both along, these are 2 ways.', catches: ['Is one metre behind', 'Counts a pair twice'] },
    { name: 'Three metres', in: { length: 3 }, breaks: 'Doubling with each metre. That fits for 1 and 2 metres, but 3 metres have 3 ways and not 4.', catches: ['Doubles with each metre', 'Counts a pair twice'] },
    { name: 'Four metres', in: { length: 4 }, breaks: 'Counting a way and its mirror image as one. A pair at the left end and a pair at the right end are two ways.', catches: ['Counts mirror images once'] },
    { name: 'Twenty metres', in: { length: 20 }, breaks: 'Taking the two slabs of a pair for different ones. They look the same, and with each pair the count would double.', catches: ['Counts a pair twice', 'Doubles with each metre', 'Counts mirror images once'] },
    { name: 'Forty-six metres', make: () => ({ length: 46 }), want: () => 2971215073, breaks: 'Adding up in 32 bits. 45 metres still fit, and this is the first length that does not.', catches: ['Adds up in 32 bits', 'end-by-end'] },
    { name: 'Sixty metres', make: () => ({ length: 60 }), want: () => 2504730781961, breaks: 'Working out each shorter path again and again. That takes over a million million calls here.', catches: ['end-by-end', 'Adds up in 32 bits'] },
    { name: 'The longest path', make: () => ({ length: 75 }), want: () => 3416454622906707, breaks: 'Every small slip, because all 16 digits have to be right. And a function that asks twice per metre never gets there.', catches: ['end-by-end', 'Adds up in 32 bits', 'Is one metre behind'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ length: Math.min(n, 75) }),
  worst: (n) => ({ length: n }),
  approaches: [{ code: { js: `
function waysToLay(length) {
  let before = 1, ways = 1;                      //@ begin
  for (let metre = 2; metre <= length; metre++) {
    [before, ways] = [ways, ways + before];      //@ grow
  }
  return ways;                                   //@ end
}
` } }],
}
