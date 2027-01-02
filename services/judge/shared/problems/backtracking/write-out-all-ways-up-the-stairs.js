// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-sequences'],
  call: {
    name: 'allWaysUp',
    takes: { n: { type: 'int', label: 'Number of steps', min: 0, max: 20, most: 5 } },
    gives: 'int[][]',
  },
  examples: [
    { in: { n: 4 }, out: [[1, 1, 1, 1], [1, 1, 2], [1, 2, 1], [2, 1, 1], [2, 2]], why: 'Five ways. 1, 1, 2 and 1, 2, 1 and 2, 1, 1 have the same strides, but he touches other steps each time.' },
    { in: { n: 1 }, out: [[1]], why: 'A stride of 2 would end above the top, so there is one way.' },
  ],
  hidden: [
    { name: 'No step at all', in: { n: 0 }, breaks: 'Returning no way. He stands at the top already, and that is one way whose list of strides is empty.', catches: ['Finds no way for 0 steps'] },
    { name: 'Two steps', in: { n: 2 }, breaks: 'Leaving a stride in the list after trying it. The way with the 2 would come out as 1, 1, 2.', catches: ['Does not take a stride back', 'Tries the large stride first'] },
    { name: 'Three steps', in: { n: 3 }, breaks: 'Letting the strides only grow. 2, 1 is missing then, and it is a way of its own beside 1, 2.', catches: ['Lets the strides only grow'] },
    { name: 'Five steps', in: { n: 5 }, breaks: 'Storing one and the same list eight times. It goes on changing, and in the end all eight entries are empty.', catches: ['Stores the one list, not a copy'] },
    { name: 'Six steps', in: { n: 6 }, breaks: 'The right ways in the wrong order, such as all those with a 2 in front at the top of the list.', catches: ['Tries the large stride first'] },
    { name: 'Nine steps', in: { n: 9 }, breaks: 'A search that ends with a way too high. All 55 ways have to add up to 9.', catches: ['Strides past the top'] },
    { name: 'The highest stairs', make: () => ({ n: 20 }), breaks: 'Keeping only rows that go up in size. Of the 10,946 ways just 11 would be left.', catches: ['Lets the strides only grow', 'Tries the large stride first'] },
  ],
  random: (r) => ({ n: r.int(0, 5) }),
  approaches: [{ code: { js: `
function allWaysUp(n) {
  const ways = [], path = [];

  function climb(left) {
    if (left === 0) {
      ways.push([...path]);           //@ found
      return;                         //@ found
    }
    for (const stride of [1, 2]) {
      if (stride > left) continue;    //@ choose
      path.push(stride);              //@ choose
      climb(left - stride);           //@ choose
      path.pop();                     //@ back
    }
  }

  climb(n);
  return ways;                        //@ end
}
` } }],
}
