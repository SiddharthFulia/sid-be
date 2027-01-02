// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (n, low, high) => range(0, n).map((i) => low + Math.floor((i * (high - low + 1)) / n))
export default {
  level: 'hard',
  sections: ['linked-lists'],
  call: {
    name: 'roundsUntilAllSee',
    takes: { heights: { type: 'int[]', label: 'Heights, from front to back', min: 50, max: 250, least: 1, upTo: 200000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { heights: [190, 158, 170, 150, 174, 182, 178, 195] }, out: 4, why: 'First 158, 150 and 178 go home. Now 170 stands right behind 190 and goes in the second round, although it could see before. 174 goes in the third and 182 in the fourth. 190 and 195 stay.' },
    { in: { heights: [200, 170, 150, 160, 165, 180] }, out: 4, why: '170 and 150 go in the first round. After that 160, 165 and 180 stand behind 200, and only the first of them is smaller than the one in front. They go one by one.' },
    { in: { heights: [180, 160, 160] }, out: 2, why: 'In the first round the last one looks over somebody of the same height and can see. In the second round 180 is in front.' },
    { in: { heights: [150, 150, 171] }, out: 0, why: 'Nobody is smaller than the person in front.' },
  ],
  hidden: [
    { name: 'One person', in: { heights: [180] }, breaks: 'Code that looks at the person in front without asking whether there is one.' },
    { name: 'Four of the same height', in: { heights: [200, 150, 150, 150] }, breaks: 'Sending all three home at once. The second and the third 150 can see, until the 200 is directly in front of them.', catches: ['Sends people of the same height home'] },
    { name: 'The gap is still open', in: { heights: [200, 150, 170] }, breaks: 'Closing the gap during the round. 170 still stands behind 150 when everybody checks, and goes one round later.', catches: ['Closes each gap at once'] },
    { name: 'Three go together', in: { heights: [240, 200, 180, 160, 220] }, breaks: 'Waiting for each of the three on its own. They all go in round 1, so 220 goes in round 2.', catches: ['Adds up all waiting times', 'Counts the people in between'] },
    { name: 'A long wait behind a short one', in: { heights: [230, 210, 120, 130, 140, 150, 220] }, breaks: 'Taking the round of the last one that comes off the stack. 210 goes in round 1, but the 150 behind it stays until round 4.', catches: ['Takes the round of the last one only', 'Counts the people in between'] },
    { name: 'The tallest comes last', in: { heights: [210, 160, 170, 180, 240] }, breaks: 'Giving a round to somebody who never goes home. Nobody in front of 240 is taller, whatever happens to the others.', catches: ['Sends home people who see everything'] },
    { name: 'Smallest and largest height', in: { heights: [250, 50, 50, 50, 249, 250] }, breaks: 'Mixing up smaller and not taller. 249 waits until the third 50 has gone, and the last 250 is as tall as the first and stays.', catches: ['Sends people of the same height home'] },
    { name: 'Largest size, all alike', size: 200000, make: (r, n) => ({ heights: Array(n).fill(r.int(150, 190)) }), want: () => 0, breaks: 'Mixing up smaller and not taller. Nobody is smaller than the one in front, so nobody goes.', catches: ['Sends people of the same height home'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Each of the small slips. In such a long line there is a place for all of them.', catches: ['Adds up all waiting times', 'Counts the people in between', 'Sends people of the same height home', 'Closes each gap at once'] },
    { name: 'Largest size, groups going down', size: 200000, make: (r, n) => ({ heights: range(0, n).map((i) => 250 - (Math.floor(i / Math.max(1, Math.floor(n / 2000))) % 200)) }), breaks: 'Sending a whole group home at once. A hundred people of each height stand together here, and from every group one goes in each round.', catches: ['Sends people of the same height home', 'Closes each gap at once'] },
    { name: 'Largest size, one in each round', size: 200000, make: 'worst', want: ({ heights }) => heights.length - 1, breaks: 'Asking the whole line in every round. The tallest stands at the front, and behind it they go home one by one in 199,999 rounds.', catches: ['ask-everybody', 'Closes each gap at once'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ heights: n > 8 ? r.ints(n, 50, 250) : r.list(n, () => (r.chance(0.2) ? r.int(195, 210) : r.int(150, r.pick([155, 190])))) }),
  worst: (n) => ({ heights: [250, ...rising(n - 1, 50, 249)] }),
  approaches: [{ code: { js: `
function roundsUntilAllSee(heights) {
  const stack = [], rounds = [];                       //@ begin
  let most = 0;                                        //@ begin
  for (const height of heights) {
    let leaves = 0;
    while (stack.length && stack.at(-1) <= height) {   //@ off
      stack.pop();                                     //@ off
      leaves = Math.max(leaves, rounds.pop());         //@ off
    }
    if (stack.length) {
      leaves++;                                        //@ round
    } else {
      leaves = 0;
    }
    most = Math.max(most, leaves);                     //@ put
    stack.push(height);                                //@ put
    rounds.push(leaves);                               //@ put
  }
  return most;                                         //@ end
}
` } }],
}
