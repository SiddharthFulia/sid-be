// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    name: 'topCounts',
    takes: {
      sales: { type: 'int[]', label: 'Drink of each sale', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 10 },
      k: { type: 'int', label: 'Sales in the window k', min: 1, max: 200000, most: 10 },
    },
    gives: 'int[]',
    valid: ({ sales, k }) => (k > sales.length ? `Sales in the window k: the list has only ${sales.length} ${sales.length === 1 ? 'sale' : 'sales'}, so k can be ${sales.length} at most.` : undefined),
  },
  examples: [
    { in: { sales: [2, 5, 2, 2, 5, 5, 1], k: 4 }, out: [3, 2, 2, 2], why: 'In 2, 5, 2, 2 the drink 2 was bought three times. After that it is twice each time, at the end for the 5 in 2, 5, 5, 1.' },
    { in: { sales: [6, 6, 3], k: 1 }, out: [1, 1, 1], why: 'With one sale in the window, its drink was bought once.' },
    { in: { sales: [1, 4, 4, 1, 4], k: 5 }, out: [3], why: 'One window covers all sales. The three sales of 4 need not stand side by side.' },
  ],
  hidden: [
    { name: 'A single sale', in: { sales: [7], k: 1 }, breaks: 'Returning which drink it was. Asked for is how often it was bought, and that is once.', catches: ['Returns the drink, not its count'] },
    { name: 'One sale in the window', in: { sales: [4, 4, 9, 4], k: 1 }, breaks: 'A window that is one sale too wide. The two 4s side by side would then give a 2.', catches: ['Lets each sale leave one step too late', 'Returns the drink, not its count'] },
    { name: 'The leader leaves', in: { sales: [3, 3, 8, 1], k: 2 }, breaks: 'A highest count that can only rise. The 3 was bought twice at first, later no drink is.', catches: ['Never lets the highest count fall'] },
    { name: 'Two drinks level', in: { sales: [6, 6, 8, 8, 1], k: 4 }, breaks: 'Lowering the highest count as soon as the leading drink loses a sale. The 8 still has two.', catches: ['Lowers the count although another drink has it'] },
    { name: 'The new sale is a rare drink', in: { sales: [5, 5, 5, 2], k: 4 }, breaks: 'Looking only at the drink that has just come in. The 2 was bought once, the 5 three times.', catches: ['Looks only at the newest drink'] },
    { name: 'Never the same twice in a row', in: { sales: [2, 9, 2, 9, 2, 9], k: 5 }, breaks: 'Counting only sales of a drink that follow each other. Here none do, and still the 2 comes three times.', catches: ['Counts only equal neighbours'] },
    { name: 'Smallest and largest number', in: { sales: [0, 1000000000, 0, 999999999, 1000000000, 1000000000], k: 3 }, breaks: 'A list with one place for every drink number. A map only keeps the drinks that occur.', catches: ['Counts only equal neighbours'] },
    { name: 'Two thousand sales', size: 2000, make: (r, n) => ({ sales: r.ints(n, 1, 12), k: n >> 1 }), breaks: 'Any slip in the counts that only shows after many windows. The lead changes between a dozen drinks.', catches: ['Never lets the highest count fall', 'Lowers the count although another drink has it'] },
    { name: 'Largest size, one window for all', size: 200000, make: (r, n) => ({ sales: r.ints(n, 1, 300), k: n }), breaks: 'Code that lets a sale leave before the first window is full.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Counting each window anew: 100,001 windows with 100,000 sales each.', catches: ['count-anew', 'Never lets the highest count fall'] },
    { name: 'Largest size, one drink fades away', size: 200000, make: (r, n, k = n >> 1) => ({ sales: range(0, n).map((i) => (i < k ? 7 : 1000 + i)), k }), want: ({ k }) => [...range(0, k).map((i) => k - i), 1], breaks: 'Searching all drinks for the new highest count after each fall. Here it falls 99,999 times.', catches: ['count-anew', 'Never lets the highest count fall'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ sales: r.ints(n, 1, n > 10 ? 300 : r.pick([2, 3, 5])), k: n > 10 ? n >> 1 : r.int(1, n) }),
  worst: (n) => ({ sales: Array.from({ length: n }, (_, i) => (i * i) % 1009), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function topCounts(sales, k) {
  const count = new Map(), having = new Array(k + 1).fill(0);  //@ begin
  const answer = [];                                           //@ begin
  let top = 0;                                                 //@ begin
  for (let i = 0; i < sales.length; i++) {
    if (i >= k) {                                              //@ leave
      const out = sales[i - k], c = count.get(out);            //@ leave
      count.set(out, c - 1);                                   //@ leave
      having[c]--;                                             //@ leave
      having[c - 1]++;                                         //@ leave
      if (having[top] === 0) top--;                            //@ fall
    }
    const c = (count.get(sales[i]) ?? 0) + 1;                  //@ enter
    count.set(sales[i], c);                                    //@ enter
    having[c - 1]--;                                           //@ enter
    having[c]++;                                               //@ enter
    if (c > top) top = c;                                      //@ rise
    if (i >= k - 1) answer.push(top);                          //@ show
  }
  return answer;                                               //@ end
}
` } }],
}
