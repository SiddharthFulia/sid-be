// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const hidden = (t, boxes, opened) => boxes.flatMap((_, b) => (opened.has(b) ? [] : t.at[b]))
export default {
  level: 'medium',
  call: {
    kind: 'class',
    name: 'BoxWalk',
    takes: {
      boxes: { type: 'int[][]', label: 'What lies in each box', min: -19999, max: 1000000000, least: 1, upTo: 20000, most: 7 },
      calls: { type: 'calls', label: 'Calls, one after the other', least: 1, upTo: 50000, most: 12 },
    },
    does: { next: { gives: 'int' }, more: { gives: 'bool' } },
    valid({ boxes }) {
      const deep = [1]
      for (const [b, list] of boxes.entries()) {
        for (const x of list) {
          if (x >= 0) continue
          if (-x >= boxes.length) return `Box ${b} holds box ${-x}, but the last box is ${boxes.length - 1}.`
          if (-x <= b) return `Box ${-x} lies in box ${b}. A box can only lie in one with a smaller number.`
          if (deep[-x]) return `Box ${-x} lies in two places.`
          deep[-x] = deep[b] + 1
          if (deep[-x] > 500) return 'More than 500 boxes lie inside each other.'
        }
        if (!deep[b]) return `Box ${b} lies nowhere.`
      }
    },
  },
  examples: [
    { in: { boxes: [[4, -1, 9, -3], [7, -2, 5], [], [8, -4], [6, 1]], calls: [['next'], ['next'], ['next'], ['next'], ['more'], ['next']] }, out: [4, 7, 5, 9, true, 8], why: 'Box 1 lies before the 9, so 7 and 5 come first. Box 2 is empty and is passed over. Nobody asks for the 6 and the 1.' },
    { in: { boxes: [[3, -1], [-2, -3], [], []], calls: [['next'], ['more'], ['next']] }, out: [3, false, -1], why: 'After the 3 there are still three boxes, but no card in any of them.' },
    { in: { boxes: [[-1], [-2], [0, 2]], calls: [['more'], ['more'], ['next'], ['next'], ['more']] }, out: [true, true, 0, 2, false], why: 'Asking twice takes nothing away. The first card lies three boxes deep and has the number 0.' },
  ],
  hidden: [
    { name: 'One empty box', in: { boxes: [[]], calls: [['more'], ['next'], ['more']] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'No box inside', in: { boxes: [[5, 3, 5]], calls: [['next'], ['next'], ['more'], ['next'], ['more']] }, breaks: 'Code that loses the card it finds when only asked for more.', catches: ['Loses the card it finds when only asked for more'] },
    { name: 'Empty boxes in front', in: { boxes: [[-1, -2, 7], [], [-3], []], calls: [['more'], ['next'], ['next']] }, breaks: 'Code that takes an empty box for the end.', catches: ['Takes an empty box for the end', 'Loses the card it finds when only asked for more'] },
    { name: 'Only empty boxes are left', in: { boxes: [[1, -1], [-2, -3], [], [-4], []], calls: [['more'], ['next'], ['more'], ['more'], ['next']] }, breaks: 'Code that says there is more as long as a box is left.', catches: ['Says there is more as long as a box is left', 'Loses the card it finds when only asked for more'] },
    { name: 'Two full boxes side by side', in: { boxes: [[-1, -2, 5], [1, 2], [3, -3], [4]], calls: [['next'], ['next'], ['next'], ['next'], ['next'], ['next']] }, breaks: 'Code that hands out the cards of a box before its inner boxes.', catches: ['Hands out the cards of a box before its inner boxes'] },
    { name: 'Empty boxes in the middle', in: { boxes: [[1, -1, -2, -3, 2], [], [], []], calls: [['next'], ['more'], ['next'], ['more']] }, breaks: 'Code that takes an empty box for the end, or that loses the card it finds when only asked for more.', catches: ['Takes an empty box for the end', 'Loses the card it finds when only asked for more'] },
    { name: 'Cards behind an inner box', in: { boxes: [[1, -1, 6], [2, -2, 5], [3, 4]], calls: [['next'], ['next'], ['next'], ['next'], ['next'], ['next'], ['next']] }, breaks: 'Code that hands out the cards of a box before its inner boxes.', catches: ['Hands out the cards of a box before its inner boxes'] },
    { name: 'One box in the other', in: { boxes: [[-1], [-2], [-3], [-4], [9]], calls: [['next'], ['more'], ['next']] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Asked again after the end', in: { boxes: [[2, -1], []], calls: [['next'], ['next'], ['next'], ['more'], ['more']] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Smallest and largest card', in: { boxes: [[1000000000, -1], [0]], calls: [['next'], ['more'], ['next'], ['next']] }, breaks: 'Code that loses the card it finds when only asked for more.', catches: ['Loses the card it finds when only asked for more'] },
    { name: 'A single empty box', in: { boxes: [[]], calls: [['more']] }, breaks: 'Code that says there is more because there is a box. It holds no card.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that takes an empty box for the end, or that hands out the cards of a box before its inner boxes.', catches: ['Hands out the cards of a box before its inner boxes', 'Takes an empty box for the end', 'Loses the card it finds when only asked for more'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Code that hands out the cards of a box before its inner boxes, or that loses the card it finds when only asked for more.', catches: ['Hands out the cards of a box before its inner boxes', 'Loses the card it finds when only asked for more'] },
  ],
  random(r, n = r.int(4, 9)) {
    const small = n < 13, m = small ? r.int(1, 5) : Math.floor(n * 0.4), boxes = Array.from({ length: m }, () => [])
    for (let b = 1; b < m; b++) boxes[small ? r.int(0, b - 1) : r.int(Math.max(0, b - 200), b - 1)].push(-b)
    for (let c = small ? r.int(0, 5) : Math.floor(n * 0.6); c > 0; c--) { const list = boxes[r.int(0, m - 1)]; list.splice(r.int(0, list.length), 0, r.int(0, 9)) }
    return { boxes, calls: r.list(n, () => (r.chance(0.7) ? ['next'] : ['more'])) }
  },
  worst(n) {
    const m = Math.floor(n * 0.4), boxes = Array.from({ length: m }, (_, b) => (b % 2 ? [b % 1000, (b * 7) % 1000] : [b % 1000]))
    for (let b = 1; b < m; b++) boxes[(b - 1) % 499 ? b - 1 : 0].splice(1, 0, -b)
    return { boxes, calls: Array.from({ length: n }, (_, i) => (i % 3 === 2 ? ['more'] : ['next'])) }
  },
  approaches: [{ code: { js: `
class BoxWalk {
  constructor(boxes) {
    this.boxes = boxes;                             //@ begin
    this.open = [{ box: 0, place: 0 }];             //@ begin
  }
  reach() {
    const { boxes, open } = this;
    while (open.length) {
      const top = open[open.length - 1], list = boxes[top.box];
      if (top.place === list.length) {              //@ close
        open.pop();                                 //@ close
        continue;
      }
      const x = list[top.place];
      if (x >= 0) return x;
      top.place++;                                  //@ open
      open.push({ box: -x, place: 0 });             //@ open
    }
    return -1;
  }
  next() {
    const card = this.reach();                      //@ next
    if (card >= 0) this.open[this.open.length - 1].place++;   //@ take
    return card;
  }
  more() {
    return this.reach() >= 0;                       //@ more
  }
}
` } }],
}
