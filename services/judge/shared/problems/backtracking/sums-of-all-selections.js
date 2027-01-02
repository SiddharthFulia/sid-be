// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'surcharges',
    takes: { extras: { type: 'int[]', label: 'Prices of the extras', min: 1, max: 1000, least: 0, upTo: 14, most: 4 } },
    gives: 'int[]',
  },
  examples: [
    { in: { extras: [4, 1, 3] }, out: [0, 1, 3, 4, 4, 5, 7, 8], why: 'No extra costs 0. The amount 4 comes twice: once for the first extra alone, once for 1 + 3.' },
    { in: { extras: [10, 2] }, out: [0, 2, 10, 12], why: 'Two extras, each taken or not, make four choices.' },
    { in: { extras: [5, 5] }, out: [0, 5, 5, 10], why: 'Cream for 5 and cherries for 5 are different choices, so 5 stands there twice.' },
    { in: { extras: [] }, out: [0], why: 'Without extras there is still one choice: the plain waffle.' },
  ],
  hidden: [
    { name: 'One extra', in: { extras: [7] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The dearest extras', in: { extras: [1000, 999] }, breaks: 'Code that sorts the sums like words.', catches: ['Hangs the second list on without merging', 'Sorts the sums like words'] },
    { name: 'All prices equal', in: { extras: [2, 2, 2, 2] }, breaks: 'Code that lists each amount only once.', catches: ['Lists each amount only once', 'Takes only extras that stand side by side', 'Hangs the second list on without merging'] },
    { name: 'Powers of two', in: { extras: [8, 4, 2, 1] }, breaks: 'Code that takes only extras that stand side by side.', catches: ['Takes only extras that stand side by side', 'Hangs the second list on without merging', 'Sorts the sums like words'] },
    { name: 'One is the sum of the others', in: { extras: [9, 3, 6] }, breaks: 'Code that hangs the second list on without merging.', catches: ['Lists each amount only once', 'Takes only extras that stand side by side', 'Hangs the second list on without merging', 'Sorts the sums like words'] },
    { name: 'One and two digits', in: { extras: [9, 20, 11] }, breaks: 'Code that lists each amount only once, or that takes only extras that stand side by side.', catches: ['Lists each amount only once', 'Takes only extras that stand side by side', 'Hangs the second list on without merging', 'Sorts the sums like words'] },
    { name: 'Seven extras', in: { extras: [30, 5, 12, 5, 41, 8, 100] }, breaks: 'Code that sorts the sums like words, or that hangs the second list on without merging.', catches: ['Lists each amount only once', 'Takes only extras that stand side by side', 'Hangs the second list on without merging', 'Sorts the sums like words'] },
    { name: 'Random, size 14', size: 14, make: 'random', breaks: 'Code that lists each amount only once, or that takes only extras that stand side by side.', catches: ['Lists each amount only once', 'Takes only extras that stand side by side', 'Hangs the second list on without merging', 'Sorts the sums like words'] },
  ],
  random: (r, n = r.int(0, 4)) => ({ extras: r.ints(n, 1, n > 4 ? 1000 : 12) }),
  approaches: [{ code: { js: `
function surcharges(extras) {
  let sums = [0];                               //@ begin
  for (const price of extras) {
    const more = sums.map((total) => total + price);   //@ add
    const merged = [];
    let i = 0;
    for (const total of more) {
      while (i < sums.length && sums[i] <= total) {
        merged.push(sums[i++]);                 //@ old
      }
      merged.push(total);                       //@ new
    }
    sums = merged;
  }
  return sums;                                  //@ end
}
` } }],
}
