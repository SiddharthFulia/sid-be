// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ruler = (n) => range(1, n + 1).map((i) => 32 - Math.clz32(i & -i))
const late = (n) => range(0, n).map((i) => (i % 2 ? (i + 3) / 2 : Math.max(1, i / 2)))
export default {
  level: 'very hard',
  sections: ['hashing', 'offline-methods'],
  call: {
    name: 'canAlwaysMeet',
    takes: { signs: { type: 'int[]', label: 'Symbols along the trail', min: 1, max: 100000, least: 1, upTo: 100000, most: 9 } },
    gives: 'bool',
  },
  examples: [
    { in: { signs: [6, 2, 6, 3, 7, 4, 3, 4, 7] }, out: false, why: 'On the section 3 7 4 3 4 7 each symbol stands twice. Everywhere else there is a place to meet, on the whole trail for example at the 2.' },
    { in: { signs: [8, 5, 8, 1, 5, 8] }, out: true, why: 'Every section with the 1 can use the 1. In 8 5 8 in front of it the 5 stands once, and behind it there are only two different symbols.' },
    { in: { signs: [9, 4, 9, 4, 1, 7] }, out: false, why: 'The whole trail has the 1 and the 7. But who walks only 9 4 9 4 passes both symbols twice.' },
  ],
  hidden: [
    { name: 'A single sign', in: { signs: [5] }, breaks: 'Asking only for sections of two or more signs and answering false when there is none. A single sign always stands alone.' },
    { name: 'Two alike in the middle', in: { signs: [1, 5, 5, 2] }, breaks: 'Looking at the whole trail only. It has the 1 and the 2, but between them lies a section of two 5.', catches: ['Looks at the whole trail only'] },
    { name: 'Nobody has the same neighbour', in: { signs: [2, 7, 2, 7] }, breaks: 'Looking only for equal signs side by side. There are none, and still every symbol stands twice here.', catches: ['Looks for equal neighbours only'] },
    { name: 'No part is repeated', in: { signs: [6, 1, 9, 6, 1, 6, 9] }, breaks: 'Looking for a part that is repeated at once, like 2 7 2 7. Here nothing is, but 6, 1 and 9 all stand more than once.', catches: ['Looks for a part that is repeated at once'] },
    { name: 'The twin stands outside', in: { signs: [4, 6, 4, 1, 6] }, breaks: 'Counting twins on the whole trail instead of on the piece. On 4 6 4 the 6 stands alone, its twin comes later.', catches: ['Counts twins outside the piece'] },
    { name: 'The fault lies in the shorter piece', in: { signs: [3, 3, 8, 1, 2, 1, 3] }, breaks: 'Going on with the longer piece only. The 8 cuts the trail, and the two 3 are on the shorter side.', catches: ['Goes on with the longer piece only'] },
    { name: 'Six signs at fault beside a longer piece', in: { signs: [6, 5, 8, 6, 8, 5, 1, 2, 4, 2, 6, 2, 4, 2] }, breaks: 'Going on with the longer piece behind the 1, which is fine. And in the six signs in front of it no part comes twice in a row.', catches: ['Goes on with the longer piece only', 'Looks for a part that is repeated at once'] },
    { name: 'Largest size, alone in the middle', size: 100000, make: (r, n) => ({ signs: ruler(n) }), want: () => true, breaks: 'Trying every section. And each piece has its only lone sign right in the middle, the most work for a search from both ends.', catches: ['every-section', 'Counts twins outside the piece'] },
    { name: 'Largest size, alone near the end', size: 100000, make: (r, n) => ({ signs: late(n) }), want: () => true, breaks: 'Searching the lone sign from the left only. It is always the last but one, so that makes 2.5 billion looks.', catches: ['every-section', 'Counts twins outside the piece'] },
    { name: 'Largest size, alone near the start', size: 100000, make: (r, n) => ({ signs: late(n).reverse() }), want: () => true, breaks: 'Searching the lone sign from the right only. Each time the whole piece is looked at before it is found.', catches: ['every-section', 'Counts twins outside the piece'] },
    { name: 'Largest size, all different', size: 100000, make: (r, n) => ({ signs: range(1, n + 1) }), want: () => true, breaks: 'A function that calls itself for both pieces. Each cut takes one sign away at the edge, so the calls lie 100,000 deep.', catches: ['every-section'] },
    { name: 'Largest size, a fault at the end', size: 100000, make: (r, n) => { const k = Math.max(0, n - 6); return { signs: [...range(7, k + 7), 3, 1, 4, 3, 4, 1].slice(0, n) } }, want: ({ signs }) => signs.length < 6, breaks: 'Trying every section. Only one of 5 billion is at fault, and its six signs are the last ones.', catches: ['every-section', 'Looks at the whole trail only', 'Looks for equal neighbours only'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Trying every section, and everything that looks at a few sections and believes the rest.', catches: ['every-section'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ signs: r.ints(n, 1, n > 9 ? Math.min(n, 100000) : r.int(2, 5)) }),
  worst: (n) => ({ signs: ruler(n) }),
  approaches: [{ code: { js: `
function canAlwaysMeet(signs) {
  const n = signs.length, before = Array(n).fill(-1), behind = Array(n).fill(n);  //@ twins
  const seen = new Map();                               //@ twins
  signs.forEach((sign, i) => {                          //@ twins
    if (seen.has(sign)) {                               //@ twins
      before[i] = seen.get(sign);                       //@ twins
      behind[before[i]] = i;                            //@ twins
    }
    seen.set(sign, i);                                  //@ twins
  });
  const parts = [[0, n - 1]];                           //@ twins
  while (parts.length) {
    const [first, last] = parts.pop();                  //@ part
    let left = first, right = last, cut = -1;           //@ part
    while (cut < 0 && left <= right) {                  //@ look
      if (before[left] < first && behind[left] > last) {  //@ look
        cut = left;                                     //@ left
      } else if (before[right] < first && behind[right] > last) {  //@ other
        cut = right;                                    //@ right
      }
      left++;                                           //@ look
      right--;                                          //@ look
    }
    if (cut < 0) {
      return false;                                     //@ none
    }
    if (cut - first > 1) {
      parts.push([first, cut - 1]);                     //@ front
    }
    if (last - cut > 1) {
      parts.push([cut + 1, last]);                      //@ rest
    }
  }
  return true;                                          //@ end
}
` } }],
}
