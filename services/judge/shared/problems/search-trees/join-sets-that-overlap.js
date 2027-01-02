// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const backAndForth = (n, middle, last, next) => {
  const steps = []
  for (let round = 1; steps.length < n; round++) {
    steps.push([2, last, middle(round)], [1, next, last])
    last = next++
    if (round % 10 === 0) steps.push([3, last, middle(round)])
  }
  return [...steps.slice(0, n), [3, last, middle(0)]]
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'offline-methods'],
  call: {
    name: 'countButtons',
    takes: {
      boxes: { type: 'int[][]', label: 'Sizes in each box', min: 1, max: 200000, least: 1, upTo: 10000, most: 4 },
      steps: { type: 'int[][]', label: 'Steps', min: 0, max: 200000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ boxes, steps }) {
      const all = boxes.reduce((sum, box) => sum + box.length, 0)
      let there = boxes.length
      if (all < 1 || all > 50000) return 'There have to be 1 to 50,000 buttons in all.'
      for (const step of steps) {
        const [kind, a, x] = step
        if (step.length !== 3 || kind < 1 || kind > 3) return 'Each step has three numbers, and the first one is 1, 2 or 3.'
        if (a >= there || (kind === 1 && x >= there)) return `There is no box ${a >= there ? a : x} at this step. The numbers go from 0 to ${there - 1}.`
        if (kind === 1 && a === x) return 'A box cannot be poured into itself.'
        if (kind > 1 && (x < 1 || x > 200000)) return 'The size in a step is between 1 and 200,000.'
        if (kind === 2) there++
      }
    },
  },
  examples: [
    { in: { boxes: [[12, 18, 25, 31], [15, 18, 28]], steps: [[1, 0, 1], [3, 0, 25], [2, 0, 18], [3, 0, 99], [3, 2, 28]] }, out: [4, 2, 3], why: 'Poured together, box 0 holds 12, 15, 18, 18, 25, 28 and 31. Four of them are smaller than 25. Then all from 18 on go to the new box 2. Box 0 keeps 12 and 15, and in box 2 the sizes 18, 18 and 25 are smaller than 28.' },
    { in: { boxes: [[40, 10], [], [30]], steps: [[2, 0, 50], [1, 1, 2], [2, 1, 20], [3, 4, 31], [1, 3, 0], [3, 3, 50]] }, out: [1, 2], why: 'Nothing in box 0 has size 50, but the empty box 3 is there all the same. So the next cut makes box 4, and it gets the 30. At the end 40 and 10 are poured into box 3.' },
    { in: { boxes: [[7, 7, 7]], steps: [[3, 0, 7], [2, 0, 7], [3, 0, 8], [3, 1, 8]] }, out: [0, 0, 3], why: 'No button is smaller than 7. The cut at 7 takes all three along, since the size itself belongs to the new box.' },
  ],
  hidden: [
    { name: 'One question only', in: { boxes: [[6, 2, 4]], steps: [[3, 0, 5]] }, breaks: 'Taking the boxes as sorted. The sizes come in any order, and here 2 and 4 are smaller than 5.' },
    { name: 'A single button', in: { boxes: [[7]], steps: [[3, 0, 7], [3, 0, 8], [2, 0, 7], [3, 0, 8], [3, 1, 8]] }, breaks: 'Being unsure about the size itself. 7 is not smaller than 7, and a cut at 7 takes it along.', catches: ['Counts the size itself as smaller', 'Leaves the size itself in the old box'] },
    { name: 'Like two combs', in: { boxes: [[1, 3, 5, 7], [2, 4, 6, 8]], steps: [[1, 0, 1], [3, 0, 4], [3, 0, 8]] }, breaks: 'Putting one list behind the other. Each button of box 1 belongs between two of box 0.', catches: ['Puts one list behind the other'] },
    { name: 'The same sizes in both', in: { boxes: [[5, 9], [9, 5]], steps: [[1, 1, 0], [3, 1, 9], [3, 1, 10]] }, breaks: 'Keeping each size once. There are two buttons of size 5 and two of size 9 afterwards.', catches: ['Counts equal sizes only once'] },
    { name: 'An empty box is used again', in: { boxes: [[2, 4], [6], [8]], steps: [[1, 0, 1], [1, 1, 2], [3, 1, 9], [3, 0, 9]] }, breaks: 'Leaving the buttons in box 1 after it was poured out. When 8 comes in, it is the only one there.', catches: ['Leaves the poured box full'] },
    { name: 'A new box with nothing in it', in: { boxes: [[3, 4]], steps: [[2, 0, 9], [2, 0, 4], [3, 2, 5], [3, 1, 5]] }, breaks: 'Giving no number to the empty box. The first cut makes box 1, so the button of size 4 is in box 2.', catches: ['Gives no number to an empty new box'] },
    { name: 'Asked above the cut', in: { boxes: [[10, 20, 30, 40]], steps: [[2, 0, 30], [3, 0, 50], [3, 1, 50], [3, 1, 30]] }, breaks: 'Keeping the old counts after a cut. Only 10 and 20 are left in box 0.', catches: ['Keeps the old counts after a cut', 'Leaves the size itself in the old box'] },
    { name: 'Cut and poured back', in: { boxes: [[1, 2, 3, 4, 5, 6]], steps: [[2, 0, 4], [1, 1, 0], [3, 1, 5], [3, 0, 9]] }, breaks: 'Expecting the larger sizes in the box that is poured. Here the smaller ones come second.', catches: ['Puts one list behind the other', 'Leaves the poured box full'] },
    { name: 'Three cuts of one box', in: { boxes: [[8, 7, 6, 5, 4, 3, 2, 1]], steps: [[2, 0, 7], [2, 0, 5], [2, 0, 3], [1, 1, 3], [3, 1, 5], [3, 1, 9], [3, 0, 9]] }, breaks: 'Mixing up the numbers of the new boxes, or counting buttons that left with an earlier cut.', catches: ['Keeps the old counts after a cut', 'Puts one list behind the other'] },
    { name: 'All of one size', in: { boxes: [[5, 5, 5], [5, 5]], steps: [[1, 0, 1], [3, 0, 5], [2, 0, 5], [3, 0, 6], [3, 2, 6]] }, breaks: 'Keeping one button for each size. All five go to box 2 together, and none stays behind.', catches: ['Counts equal sizes only once', 'Leaves the size itself in the old box'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Mistakes that need many boxes and many steps. Thousands of new boxes come up, and lots of them are empty.' },
    { name: 'Largest size, cut and joined in turns', size: 100000, make: 'worst', breaks: 'Going through all 50,000 buttons for each join. After every cut the work begins anew.', catches: ['sorted-lists'] },
    { name: 'Largest size, joined in pairs', size: 100000, make: (r, n) => {
      const half = Math.max(2, n >> 1), many = Math.max(2, Math.floor(n / 10)), boxes = r.list(many, () => []), steps = []
      r.shuffle(range(0, half)).forEach((i, k) => boxes[k % many].push(4 * i + 4))
      let alive = range(0, many)
      while (alive.length > 1 && steps.length < n - 1) {
        for (let i = 0; i + 1 < alive.length && steps.length < n - 1; i += 2) steps.push([1, alive[i], alive[i + 1]])
        alive = alive.filter((_, i) => i % 2 === 0)
      }
      return { boxes, steps: [...steps, ...backAndForth(n - 1 - steps.length, () => r.int(1, Math.min(200000, 4 * half)), alive[0], many)] }
    }, breaks: 'Pouring every button on its own. 10,000 boxes become one, and then this one is cut 45,000 times.', catches: ['sorted-lists'] },
    { name: 'Largest size, the same in every box', size: 100000, make: (r, n) => {
      const many = Math.min(10, Math.max(2, n >> 2)), each = Math.max(1, Math.floor((n >> 1) / many))
      return { boxes: r.list(many, () => range(1, each + 1)), steps: [...range(1, many).map((i) => [1, 0, i]), ...backAndForth(Math.max(1, n - many), () => r.int(1, each), 0, many)].slice(0, n) }
    }, breaks: 'Going through all buttons for each join, although there are only 5,000 sizes. Each of them is there ten times.', catches: ['sorted-lists'] },
  ],
  random(r, n) {
    const few = n === undefined, all = few ? r.int(1, 9) : Math.max(1, n >> 1), many = few ? r.int(1, 3) : Math.max(1, Math.min(300, all >> 3)), most = few ? 9 : 200000, long = few ? r.int(2, 8) : n
    const boxes = r.list(many, () => []), steps = []
    for (let i = 0; i < all; i++) r.pick(boxes).push(r.int(1, most))
    for (let i = 0, there = many; i < long; i++) {
      const kind = i === long - 1 ? 3 : r.int(1, 3), a = r.chance(0.7) ? r.int(0, Math.min(there, many) - 1) : r.int(0, there - 1)
      if (kind === 1 && there > 1) steps.push([1, a, (a + r.int(1, there - 1)) % there])
      else steps.push([kind === 1 ? 2 : kind, a, r.int(1, most)])
      if (steps.at(-1)[0] === 2) there++
    }
    return { boxes, steps }
  },
  worst(n) {
    const all = Math.max(2, n >> 1)
    return { boxes: [0, 1].map((rest) => range(1, all + 1).filter((size) => size % 2 === rest)), steps: [[1, 0, 1], ...backAndForth(n - 2, (i) => (all >> 1) + (i % 3), 0, 2)] }
  },
  approaches: [{ code: { js: `
function countButtons(boxes, steps) {
  const sizes = [...new Set(boxes.flat())].sort((a, b) => a - b);   //@ begin
  let half = 1, nodes = 1;                   //@ begin
  while (half * 2 <= sizes.length) half *= 2;   //@ begin
  const total = boxes.reduce((sum, box) => sum + box.length, 0);
  const room = 1 + boxes.length + 17 * (total + steps.length);
  const left = new Int32Array(room);
  const right = new Int32Array(room);
  const count = new Int32Array(room);

  function grow(box) {
    const top = nodes++;                     //@ grow
    for (const size of box) {
      const place = find(sizes, size);       //@ put
      let node = top;
      count[node]++;                         //@ put
      for (let part = half; part; part >>= 1) {
        const side = place & part ? right : left;   //@ put
        if (!side[node]) side[node] = nodes++;   //@ put
        node = side[node];                   //@ put
        count[node]++;                       //@ put
      }
    }
    return top;
  }

  function lay(a, b) {
    if (!a || !b) return a || b;             //@ over
    count[a] += count[b];                    //@ both
    left[a] = lay(left[a], left[b]);         //@ both
    right[a] = lay(right[a], right[b]);      //@ both
    return a;
  }

  function cut(node, part, place) {
    if (!node) return 0;
    const other = nodes++;
    if (!part) {
      count[other] = count[node];            //@ leaf
    } else if (place & part) {
      right[other] = cut(right[node], part >> 1, place);   //@ down
    } else {
      right[other] = right[node];            //@ whole
      right[node] = 0;                       //@ whole
      left[other] = cut(left[node], part >> 1, place);   //@ whole
    }
    if (part) count[other] = count[left[other]] + count[right[other]];
    count[node] -= count[other];
    return other;
  }

  function smaller(node, place) {
    let found = 0;
    for (let part = half; node && part; part >>= 1) {
      if (place & part) {
        found += count[left[node]];          //@ add
        node = right[node];                  //@ add
      } else {
        node = left[node];                   //@ go
      }
    }
    return found;
  }

  const tops = boxes.map(grow);
  const answers = [];
  for (const [kind, a, x] of steps) {
    if (kind === 1) {
      tops[a] = lay(tops[a], tops[x]);       //@ join
      tops[x] = 0;                           //@ join
    } else if (kind === 2) {
      tops.push(cut(tops[a], half, find(sizes, x)));   //@ cut
    } else {
      answers.push(smaller(tops[a], find(sizes, x)));   //@ ask
    }
  }
  return answers;                            //@ done
}

function find(row, x) {
  let low = 0, high = row.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (row[middle] < x) low = middle + 1;
    else high = middle;
  }
  return low;
}
` } }],
}
