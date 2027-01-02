// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-advanced', 'numbers'],
  call: {
    name: 'firstLoad',
    takes: {
      logs: { type: 'long', label: 'Logs in the stack', min: 1, max: 1000000000000000, most: 120 },
      most: { type: 'int', label: 'Most logs in one load', min: 1, max: 30, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { logs: 19, most: 4 }, out: 2, why: 'You carry 2 and leave 17. From there only another 2 would win, and just that is forbidden now. A first load of 4 wins too, but 2 is smaller. After 1 or 3 he leaves 15 with the next load, and you lose.' },
    { in: { logs: 6, most: 5 }, out: 3, why: 'You carry 3 and leave 3, just the number that your brother may not take. He takes 1 or 2, and you carry the rest. With a first load of 1 or 2 he would carry all the others at once.' },
    { in: { logs: 7, most: 5 }, out: 0, why: 'After 1 he carries 3 and leaves 3, which you may not take. After 2, 3, 4 or 5 he can carry all that is left.' },
  ],
  hidden: [
    { name: 'A single log', in: { logs: 1, most: 1 }, breaks: 'A start without any entries behind it. You carry the only log, and your brother has nothing to do.' },
    { name: 'One log at a time', in: { logs: 10, most: 1 }, breaks: 'Believing that the game ends only with an empty stack. You take 1, and then 1 is forbidden although nine logs are left.', catches: ['Leaves a multiple of most + 1'] },
    { name: 'Two logs', in: { logs: 2, most: 2 }, breaks: 'Carrying everything because it fits. That wins, but 1 is smaller and wins too: your brother may not take the other one.', catches: ['Carries everything if it fits', 'Returns the largest load that wins'] },
    { name: 'Fewer logs than one may carry', in: { logs: 8, most: 11 }, breaks: 'Carrying all 8 at once. With 4 you leave 4, the forbidden number, and 4 is the smallest load that wins.', catches: ['Carries everything if it fits'] },
    { name: 'Two loads that win', in: { logs: 11, most: 6 }, breaks: 'Going down to the next multiple of 7. A load of 4 does that and wins, but 2 wins as well: from 9 logs only another 2 would help.', catches: ['Leaves a multiple of most + 1', 'Takes the gap between lost stacks as the repeat'] },
    { name: 'An odd limit', in: { logs: 20, most: 5 }, breaks: 'Calling only multiples of 6 lost. With an odd limit half of a multiple can be carried, and 7, 13 and 20 are lost here.', catches: ['Leaves a multiple of most + 1', 'Takes the gap between lost stacks as the repeat'] },
    { name: 'An even limit', in: { logs: 35, most: 4 }, breaks: 'Changing the rule for every limit. With at most 4 logs each multiple of 5 really is lost.' },
    { name: 'The beginning does not come back', in: { logs: 35, most: 5 }, breaks: 'Counting the repeat of 13 from an empty stack. 35 is 9 and twice 13, but for 9 logs the smallest load is 2 and for 35 it is 1.', catches: ['Lets the repeat begin at 0'] },
    { name: 'Two lost stacks in one repeat', in: { logs: 37, most: 4 }, breaks: 'Repeating after 5 logs because every fifth stack is lost. For 2 logs a load of 1 wins, for 37 logs it takes 2.', catches: ['Takes the gap between lost stacks as the repeat'] },
    { name: 'A large stack', size: 20000, make: (r, n) => ({ logs: n, most: 30 }), breaks: 'Following every game to its end. Even with small loads there are more ways than anybody can count.' },
    { name: 'Largest stack, the longest repeat', size: 1000000000000000, make: (r, n) => ({ logs: n, most: 22 }), want: () => 5, breaks: 'An entry for each number of logs. The repeat is 1,288 entries long here, and a list up to the stack would never be finished.', catches: ['every-stack-with-every-ban', 'one-entry-for-each-stack', 'Counts in 32 bits'] },
    { name: 'Largest stack, most logs in a load', size: 1000000000000000, make: (r, n) => ({ logs: n, most: 30 }), want: () => 1, breaks: 'An entry for each number of logs, and 30 loads to try for each of them.', catches: ['every-stack-with-every-ban', 'one-entry-for-each-stack'] },
    { name: 'A late beginning of the repeat', size: 999999999999999, make: (r, n) => ({ logs: n, most: 29 }), want: () => 9, breaks: 'Waiting for the very first entries to come back. With at most 29 logs the repeat begins only after more than a hundred entries.', catches: ['every-stack-with-every-ban', 'one-entry-for-each-stack'] },
  ],
  random: (r, n) => ({ logs: n ? r.int(Math.max(1, n >> 1), n) : r.int(1, 60), most: n && n > 60 ? r.int(1, 30) : r.int(1, 8) }),
  worst: (n) => ({ logs: n, most: 30 }),
  approaches: [{ code: { js: `
function firstLoad(logs, most) {
  const only = [], first = [], seen = new Map();
  for (let left = 0; left <= logs; left++) {
    let smallest = 0, one = 0;
    for (let load = 1; load <= most && load <= left; load++) {
      const there = only[left - load];
      if (there !== 0 && there !== load) continue;
      if (smallest > 0) {
        one = -1;
        break;
      }
      smallest = one = load;
    }
    only.push(one);                                  //@ keep
    first.push(smallest);
    if (left < most - 1) continue;
    const group = only.slice(-most).join();
    if (seen.has(group)) {
      const start = seen.get(group);                 //@ known
      const length = left - start;                   //@ known
      return first[start + 1 + (logs - start - 1) % length];   //@ back
    }
    seen.set(group, left);                           //@ note
  }
  return first[logs];                                //@ end
}
` } }],
}
