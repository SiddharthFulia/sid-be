// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'nextTaller',
    takes: { heights: { type: 'int[]', label: 'Heights of the towers', min: 1, max: 999, least: 1, upTo: 100000, most: 10 } },
    gives: 'int[]',
  },
  examples: [
    { in: { heights: [5, 3, 9, 7, 7, 2, 4] }, out: [9, 9, -1, 9, 9, 4, 5], why: 'The 4 is the last one in the list. The next tower on the shore is the 5 at place 0, and it is taller. Both 7 walk nearly around the whole lake to get to the 9.' },
    { in: { heights: [6, 6, 6] }, out: [-1, -1, -1], why: 'All towers are equally tall, so nobody finds a taller one.' },
    { in: { heights: [8, 2, 1] }, out: [-1, 8, 8], why: 'The heights only fall, so in an ordinary list nobody would find anything. On the shore both small ones come to the 8.' },
  ],
  cases: [
    { name: 'One tower', in: { heights: [40] } },
    { name: 'Two towers', in: { heights: [12, 30] } },
    { name: 'Rising all the way', in: { heights: [1, 2, 3, 4, 5, 6] } },
    { name: 'Falling all the way', in: { heights: [6, 5, 4, 3, 2, 1] } },
    { name: 'The tallest one twice', in: { heights: [9, 4, 9, 6, 2] } },
    { name: 'The answer stands right behind its back', in: { heights: [3, 8, 7, 1, 2, 5] } },
    { name: 'The tallest one comes last', in: { heights: [2, 7, 1, 8] } },
    { name: 'The same height finds different ones', in: { heights: [4, 5, 4, 8, 4] } },
    { name: 'Smallest and largest height', in: { heights: [999, 1, 998, 1] } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 10)) => ({ heights: r.ints(n, 1, n > 10 ? 999 : r.pick([4, 9, 30])) }),
  worst: (n) => ({ heights: Array.from({ length: n }, (_, i) => 999 - Math.floor((i * 998) / n)) }),
  approaches: [{ code: { js: `
function nextTaller(heights) {
  const n = heights.length;
  let top = 0;                                   //@ tallest
  for (let i = 1; i < n; i++) {                  //@ tallest
    if (heights[i] > heights[top]) top = i;      //@ tallest
  }
  const answer = Array(n).fill(-1);              //@ begin
  const waiting = [];                            //@ begin
  for (let step = 1; step <= n; step++) {        //@ next
    const at = (top + step) % n;                 //@ next
    while (waiting.length && heights[waiting.at(-1)] < heights[at]) {   //@ answer
      answer[waiting.pop()] = heights[at];       //@ answer
    }
    waiting.push(at);                            //@ join
  }
  return answer;                                 //@ end
}
` } }],
}
