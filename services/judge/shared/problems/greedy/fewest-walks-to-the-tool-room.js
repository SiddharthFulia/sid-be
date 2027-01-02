// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['heaps', 'design'],
  call: {
    name: 'fewestWalks',
    takes: {
      tools: { type: 'int[]', label: 'Tool for each job', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 10 },
      places: { type: 'int', label: 'Places on the belt', min: 1, max: 200000, most: 5 },
    },
    gives: 'int',
  },
  examples: [
    { in: { tools: [2, 5, 9, 7, 2, 9, 9, 5, 7], places: 3 }, out: 5, why: 'Fetch 2, 5 and 9. For the 7 the 5 stays behind, because it is needed last of the three. The next three jobs find their tools on the belt. Then the 5 is fetched again in place of the 2, and the 7 is still there.' },
    { in: { tools: [3, 8, 3, 3, 8, 3], places: 5 }, out: 2, why: 'Both tools fit on the belt, so each is fetched once.' },
    { in: { tools: [8, 8, 5, 8], places: 1 }, out: 3, why: 'With one place every change of the tool is a walk.' },
  ],
  hidden: [
    { name: 'One job', in: { tools: [1000000000], places: 1 }, breaks: 'Code that counts only exchanges. The first tool has to be fetched although the belt is empty.' },
    { name: 'The tool used longest ago comes next', in: { tools: [6, 1, 4, 6, 1], places: 2 }, breaks: 'Leaving behind what was used longest ago. At the 4 that is the 6, and the very next job needs it.', catches: ['Leaves the tool that was used longest ago'] },
    { name: 'The first tool is needed all the time', in: { tools: [3, 7, 3, 8, 3], places: 2 }, breaks: 'Leaving behind what has been on the belt longest. At the 8 that is the 3, which comes right back.', catches: ['Leaves the tool that came first'] },
    { name: 'A tool that is never needed again', in: { tools: [5, 2, 7, 5, 7], places: 2 }, breaks: 'A search that answers −1 for a tool that never comes again. Then just this one, the 2, looks as if it were needed soonest.', catches: ['Takes a tool that never comes again for the next one'] },
    { name: 'Often, but much later', in: { tools: [9, 4, 6, 4, 6, 9, 9, 9], places: 2 }, breaks: 'Keeping what is needed most often. The 9 comes three times more, but only after the 4 and the 6 had to share the other place.', catches: ['Leaves the tool that is needed least often'] },
    { name: 'A tool that was used in between', in: { tools: [6, 2, 9, 2, 6, 9], places: 2 }, breaks: 'Noting the next use only when a tool is fetched. The 2 has been used a last time, but its old note still looks sooner than the 9.', catches: ['Forgets to note the next use again'] },
    { name: 'A belt that never gets full', in: { tools: [3, 9, 3, 7, 9, 3], places: 4 }, breaks: 'Exchanging a tool although there is a free place. Three walks are enough here.' },
    { name: 'Places for fewer tools than there are', in: { tools: [1, 2, 3, 1, 2, 3, 1, 2, 3], places: 2 }, breaks: 'Counting the different tools. There are three, but with two places they have to be fetched again and again.', catches: ['Counts the different tools'] },
    { name: 'A tool that always comes too late', in: { tools: [1, 2, 3, 4, 1, 2, 3, 4, 1, 2], places: 3 }, breaks: 'Leaving behind what was used longest ago. In a round that is always the tool needed next, so every job costs a walk.', catches: ['Leaves the tool that was used longest ago', 'Leaves the tool that came first'] },
    { name: 'The same tool all day', in: { tools: [7, 7, 7, 7, 7], places: 1 }, breaks: 'Code that puts a tool on the belt once more although it hangs there, and then sees a full belt.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going through the rest of the list, or through all tools on the belt, for each single job.', catches: ['look-ahead', 'count-what-is-saved'] },
    { name: 'Largest size, the same round again', size: 200000, make: (r, n) => ({ tools: Array.from({ length: n }, (_, i) => 1 + (i % (n >> 1))), places: Math.max(1, (n * 3) >> 3) }), breaks: 'Reading on in the list for each walk. The jobs go round with 100,000 tools, so the search goes on over thousands of them every time.', catches: ['look-ahead', 'count-what-is-saved'] },
    { name: 'Largest belt, no tool twice', size: 200000, make: (r, n) => ({ tools: Array.from({ length: n }, (_, i) => 1000000000 - 4999 * i), places: n }), want: ({ tools }) => tools.length, breaks: 'A list with a cell for each tool number, or one that goes through the belt to see whether a tool is there. All numbers are different and large.' },
    { name: 'Largest size, two tools in turns', size: 200000, make: (r, n) => ({ tools: Array.from({ length: n }, (_, i) => 1 + (i & 1)), places: 1 }), want: ({ tools }) => tools.length, breaks: 'Code that needs a second place on the belt. With only one, each of these jobs costs a walk.', catches: ['Counts the different tools'] },
  ],
  random(r, n = r.int(1, 10)) {
    const kinds = n > 10 ? n >> 1 : r.int(1, 5)
    return { tools: r.ints(n, 1, kinds), places: n > 10 ? n >> 2 : r.int(1, 4) }
  },
  worst: (n) => ({ tools: Array.from({ length: n }, (_, i) => 1 + (i % Math.max(1, n >> 1))), places: Math.max(1, n >> 2) }),
  approaches: [{ code: { js: `
function fewestWalks(tools, places) {
  const n = tools.length, seen = new Map();            //@ note
  const again = new Array(n);                          //@ note
  for (let i = n - 1; i >= 0; i--) {                   //@ note
    again[i] = seen.get(tools[i]) ?? n + i;            //@ note
    seen.set(tools[i], i);                             //@ note
  }
  const belt = new Set(), heap = [];
  let walks = 0;
  for (let i = 0; i < n; i++) {
    if (!belt.has(tools[i])) {
      walks++;                                         //@ walk
      if (belt.size === places) {
        const late = takeTop(heap);                    //@ leave
        belt.delete(tools[late % n]);                  //@ leave
      }
      belt.add(tools[i]);                              //@ hang
    }
    add(heap, again[i]);                               //@ put
  }
  return walks;                                        //@ end
}

function add(heap, x) {
  let i = heap.length;
  heap.push(x);
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up] >= x) break;
    heap[i] = heap[up];
    i = up;
  }
  heap[i] = x;
}

function takeTop(heap) {
  const top = heap[0], x = heap.pop(), n = heap.length;
  if (n === 0) return top;
  let i = 0;
  while (2 * i + 1 < n) {
    let kid = 2 * i + 1;
    if (kid + 1 < n && heap[kid + 1] > heap[kid]) kid++;
    if (heap[kid] <= x) break;
    heap[i] = heap[kid];
    i = kid;
  }
  heap[i] = x;
  return top;
}
` } }],
}
