// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function line(n, value) {
  const out = [value(0)]
  for (let i = 1; i < n; i++) out.push(value(i), null)
  if (n > 1) out.pop()
  return out
}
function comb(n, value) {
  const out = [value(0)]
  for (let i = 1; i + 1 < n; i += 2) out.push(value(i), value(i + 1), null, null)
  while (out.at(-1) === null) out.pop()
  return out
}
export default {
  level: 'hard',
  sections: ['dp-sequences', 'tree-techniques'],
  call: {
    name: 'longestRises',
    takes: { root: { type: 'tree', label: 'Sales, level by level', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [20, 35, 15, 28, 50, null, 30, 40, null, null, null, 25] }, out: [1, 2, 1, 2, 3, 2, 3, 2], why: 'The shop with 40 has the line 20, 35, 28, 40. Pick 20, 28 and 40, or 35 in place of 28. For 50 it is 20, 35, 50. The line of 25 is 20, 15, 30, 25, and no three of them rise.' },
    { in: { root: [8, 8, 11, null, 3] }, out: [1, 1, 2, 1], why: 'Equal sales do not rise. On the right 8 and 11 do.' },
    { in: { root: [6, 1, null, 4, null, 2, 9] }, out: [1, 1, 2, 2, 3], why: 'The row need not begin at the first shop: from 6, 1, 4, 9 take the last three.' },
  ],
  hidden: [
    { name: 'The first shop alone', in: { root: [7] }, breaks: 'Starting to count at 0. One shop is a row of length 1.' },
    { name: 'The same sales everywhere', in: { root: [5, 5, 5, 5] }, breaks: 'Searching for the first larger value instead of the first one that is not smaller. Then equal sales count as rising.', catches: ['Counts equal sales as rising'] },
    { name: 'Two shops founded by one', in: { root: [10, 20, 30] }, breaks: 'Keeping the list when you go to the other side. 20 and 30 are not in the same line, so nobody can pick three.', catches: ['Never repairs the list'] },
    { name: 'A value that was written over', in: { root: [10, 20, null, 12, 15] }, breaks: 'Cutting the list back to its old length only. 12 had written over the 20, and then 15 would be a third one.', catches: ['Repairs only the length', 'Never repairs the list'] },
    { name: 'Nothing sold at the end', in: { root: [3, 8, null, 0] }, breaks: 'Returning the longest row that ends at the shop itself. With 0 no row goes on, but 3 and 8 are still a good pick.', catches: ['Takes only rows that end at the shop'] },
    { name: 'The best shop came first', in: { root: [9, 2, null, 4, null, 6] }, breaks: 'Picking each new record. After 9 there is none, and the row 2, 4, 6 is missed.', catches: ['Picks every new record'] },
    { name: 'One bad year in between', in: { root: [1, 5, null, 3, null, 8] }, breaks: 'Starting again as soon as the sales fall. Leave out one shop, and 1, 5, 8 is a row of three.', catches: ['Starts again after a fall'] },
    { name: 'Smallest and largest sales', in: { root: [0, 1000000000, 999999999, null, null, 1000000000, 0] }, breaks: 'Marking free places with a value that a shop can have, like 0 or 1,000,000,000.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Small mistakes on the way back. The walk returns to another branch tens of thousands of times here.', catches: ['Never repairs the list', 'Repairs only the length', 'Takes only rows that end at the shop'] },
    { name: 'Largest size, one line by chance', size: 100000, make: (r, n) => { const sales = r.ints(n, 0, 1000000000); return { root: line(n, (i) => sales[i]) } }, breaks: 'Looking at the whole line again for every shop. There is only one shop in each level, so that adds up to 5 billion steps.', catches: ['look-back', 'Picks every new record'] },
    { name: 'Largest size, sales always rise', size: 100000, make: (r, n) => ({ root: line(n, (i) => i * 10000) }), want: ({ root }) => root.filter((v) => v !== null).map((v, i) => i + 1), breaks: 'Copying the list for every shop. It grows to 100,000 entries, and all copies together would be 5 billion.', catches: ['look-back'] },
    { name: 'Largest size, a shop beside each one', size: 100000, make: (r, n) => { const sales = r.ints(n, 0, 1000000000); return { root: comb(n, (i) => sales[i]) } }, breaks: 'Forgetting one repair. Every second shop founded nothing, and after each of them the list has to look as before.', catches: ['Never repairs the list', 'Repairs only the length', 'look-back'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ root: r.tree(n, 0, n > 9 ? r.pick([1000, 1000000000]) : 9) }),
  worst: (n) => ({ root: line(n, (i) => (i * 7919) % 100003) }),
  approaches: [{ code: { js: `
function longestRises(root) {
  const shops = [root], first = [];
  for (let i = 0; i < shops.length; i++) {
    first.push(shops.length);
    if (shops[i].left) shops.push(shops[i].left);
    if (shops[i].right) shops.push(shops[i].right);
  }
  first.push(shops.length);
  const ends = new Array(shops.length).fill(0), saved = [], answer = [], stack = [0];
  let length = 0;                                            //@ begin
  while (stack.length > 0) {
    const i = stack.pop();
    if (i < 0) {
      const [place, old, before] = saved.pop();
      ends[place] = old;                                     //@ repair
      length = before;                                       //@ repair
      continue;
    }
    const value = shops[i].value;
    let place = 0, high = length;
    while (place < high) {                                   //@ search
      const middle = (place + high) >> 1;
      if (ends[middle] < value) place = middle + 1;
      else high = middle;
    }
    saved.push([place, ends[place], length]);                //@ save
    ends[place] = value;                                     //@ write
    length = Math.max(length, place + 1);                    //@ write
    answer[i] = length;                                      //@ answer
    stack.push(-1);
    for (let k = first[i + 1] - 1; k >= first[i]; k--) stack.push(k);
  }
  return answer;                                             //@ end
}
` } }],
}
