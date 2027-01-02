// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const branch = (n, side = 0) => { const out = [0]; for (let i = 1; i < n; i++) out.push(...(side ? [null, i % 1000] : [i % 1000, null])); if (n > 1 && !side) out.pop(); return out }
export default {
  level: 'medium',
  sections: ['stacks-and-queues'],
  call: {
    name: 'leavesFirst',
    takes: { root: { type: 'tree', label: 'Folders, level by level', min: -1000, max: 1000, least: 0, upTo: 50000, most: 11, stays: true } },
    gives: 'int[]',
  },
  examples: [
    { in: { root: [8, 3, 6, null, 1, 4, 9] }, out: [1, 3, 4, 9, 6, 8], why: 'Folder 1 is inside 3, so it goes first. Then 3 is empty. 4 and 9 have to go before 6, and 8 holds all the others.' },
    { in: { root: [2, 5, 5, 1] }, out: [1, 5, 5, 2], why: 'Two folders have the number 5. The one with the 1 inside is on the left and comes first, then the other one, then 2.' },
    { in: { root: [] }, out: [], why: 'There is no folder, so nothing has to be deleted.' },
  ],
  hidden: [
    { name: 'One folder', in: { root: [7] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Only left ones', in: { root: [1, 2, null, 3, null, 4] }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Only right ones', in: { root: [1, null, 2, null, 3, null, 4] }, breaks: 'Code that writes a node as soon as its left part is done.', catches: ['Writes a node as soon as its left part is done'] },
    { name: 'Left and right in turn', in: { root: [1, 2, null, null, 3, 4, null, null, 5] }, breaks: 'Code that writes a node as soon as its left part is done.', catches: ['Writes a node as soon as its left part is done'] },
    { name: 'Three full levels', in: { root: [1, 2, 3, 4, 5, 6, 7] }, breaks: 'Code that goes floor by floor and turns the list around.', catches: ['Writes a node as soon as its left part is done', 'Goes floor by floor and turns the list around', 'Turns the order node, left, right around'] },
    { name: 'Everywhere the same number', in: { root: [6, 6, 6, 6, 6, null, 6] }, breaks: 'Code that recognises the last node by its number.', catches: ['Recognises the last node by its number'] },
    { name: 'The same number on both sides', in: { root: [1, 4, 4, 2, 2, 3] }, breaks: 'Code that turns the order node, left, right around.', catches: ['Writes a node as soon as its left part is done', 'Goes floor by floor and turns the list around', 'Turns the order node, left, right around', 'Recognises the last node by its number'] },
    { name: 'Smallest and largest number', in: { root: [0, 1000, -1000] }, breaks: 'Code that turns the order node, left, right around.', catches: ['Writes a node as soon as its left part is done', 'Turns the order node, left, right around'] },
    { name: '600 levels to the right', in: { root: branch(600, 1) }, breaks: 'Code that writes a node as soon as its left part is done.', catches: ['Writes a node as soon as its left part is done'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that recognises the last node by its number, or that goes floor by floor and turns the list around.', catches: ['Writes a node as soon as its left part is done', 'Goes floor by floor and turns the list around', 'Turns the order node, left, right around', 'Recognises the last node by its number'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Follow the rule with a recursion” runs out of memory here in Python.', catches: ['recursion: python'], near: ['recursion: js'] },
  ],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 0, n > 11 ? 999 : r.pick([3, 30])) }),
  worst: (n) => ({ root: branch(n) }),
  approaches: [{ code: { js: `
function leavesFirst(root) {
  const result = [], stack = [];
  let node = root, last = null;
  while (node || stack.length) {
    if (node) {
      stack.push(node);                     //@ down
      node = node.left;                     //@ down
      continue;
    }
    const top = stack[stack.length - 1];
    if (top.right && top.right !== last) {  //@ right
      node = top.right;                     //@ right
    } else {
      result.push(top.value);               //@ write
      last = stack.pop();                   //@ write
    }
  }
  return result;                            //@ end
}
` } }],
}
