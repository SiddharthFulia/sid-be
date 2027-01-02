// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function comb(n) {
  const lines = Math.ceil(n / 485), cells = [7], left = Array.from({ length: lines }, (_, k) => Math.floor((n - lines + k) / lines))
  let level = [{ k: 0, top: true }]
  while (level.length) {
    const next = []
    for (const { k, top } of level) {
      const down = left[k] > 0, on = top && k + 1 < lines
      if (down) { left[k]--; next.push({ k }) }
      if (on) next.push({ k: k + 1, top })
      cells.push(down ? 7 : null, on ? 7 : null)
    }
    level = next
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
export default {
  level: 'medium',
  sections: ['hashing', 'tree-techniques'],
  call: {
    name: 'partsInAdvance',
    takes: { root: { type: 'tree', label: 'Pieces, level by level', min: 1, max: 1000, least: 1, upTo: 5000, most: 9 } },
    gives: 'int[]',
  },
  same: 'any order',
  examples: [
    { in: { root: [70, 40, 70, 20, 30, 40, 20, null, null, null, null, 20, 30] }, out: [20, 30, 40], why: 'The 40 with 20 and 30 on it occurs twice, 30 alone twice and 20 alone three times. The two 70 are different parts.' },
    { in: { root: [10, 40, 40, 20, 30, 30, 20] }, out: [20, 30], why: 'The two parts with 40 at the top are mirrored: 20 is on the left once and on the right once. So they are not the same.' },
    { in: { root: [8, 8, null, 8] }, out: [], why: 'All three pieces have type 8, but the parts have 3, 2 and 1 pieces.' },
  ],
  hidden: [
    { name: 'One piece', in: { root: [5] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two equal pieces', in: { root: [3, 6, 6] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'All pieces different', in: { root: [1, 2, 3, 4, 5, 6] }, breaks: 'Code that only compares the shape: all leaves look the same as long as nobody reads their numbers.' },
    { name: 'Both halves the same', in: { root: [7, 3, 3, 1, 1, 1, 1] }, breaks: 'Code that reports a part each time it comes again.', catches: ['Reports a part each time it comes again'] },
    { name: 'The same pieces on other sides', in: { root: [1, 2, 2, 3, null, null, 3] }, breaks: 'Code that leaves empty sides out of the text.', catches: ['Counts only the types of the pieces', 'Leaves empty sides out of the text', 'Takes mirrored parts for the same'] },
    { name: 'The same pieces in another shape', in: { root: [1, 2, 2, 3, null, 3, 4, 4] }, breaks: 'Code that counts only the types of the pieces.', catches: ['Counts only the types of the pieces', 'Leaves empty sides out of the text'] },
    { name: 'Two kinds with the same type at the top', in: { root: [9, 5, 7, 1, 5, 5, null, null, null, null, null, 1, 5] }, breaks: 'Code that counts only the types of the pieces.', catches: ['Counts only the types of the pieces'] },
    { name: 'A mirrored part and a repeated one', in: { root: [6, 2, 2, 1, 3, 3, 1] }, breaks: 'Code that takes mirrored parts for the same.', catches: ['Counts only the types of the pieces', 'Takes mirrored parts for the same'] },
    { name: 'Smallest and largest type', in: { root: [1000, 1, 1, 1000, null, 1000] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: '500 levels, all of one type', in: { root: [7, ...Array.from({ length: 499 }, (_, i) => (i ? [null, 7] : [7])).flat()] }, breaks: 'Code that counts only the types of the pieces.', catches: ['Counts only the types of the pieces'] },
    { name: 'Random, size 5,000', size: 5000, make: 'random', breaks: 'Code that leaves empty sides out of the text, or that takes mirrored parts for the same.', catches: ['Counts only the types of the pieces', 'Reports a part each time it comes again', 'Leaves empty sides out of the text', 'Takes mirrored parts for the same'], near: ['compare-with-earlier: js'] },
    { name: 'Hardest, size 5,000', size: 5000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare each part with all earlier ones” runs out of time here.', catches: ['compare-with-earlier', 'Counts only the types of the pieces', 'Reports a part each time it comes again'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ root: r.tree(n, 1, n > 9 ? 5 : 2) }),
  worst: (n) => ({ root: comb(n) }),
  approaches: [{ code: { js: `
function partsInAdvance(root) {
  const kinds = new Map(), times = [0], found = [];
  function kind(node) {
    if (!node) return 0;                                      //@ gap
    const key = [node.value, kind(node.left), kind(node.right)].join();  //@ key
    if (!kinds.has(key)) {
      kinds.set(key, times.length);                           //@ fresh
      times.push(0);                                          //@ fresh
    }
    const number = kinds.get(key);
    times[number]++;                                          //@ count
    if (times[number] === 2) found.push(node.value);          //@ report
    return number;
  }
  kind(root);
  return found;                                               //@ end
}
` } }],
}
