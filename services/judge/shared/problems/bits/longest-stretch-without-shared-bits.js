// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['sliding-window'],
  call: {
    name: 'dishesInARow',
    takes: { dishes: { type: 'int[]', label: 'Dishes', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 7 } },
    gives: 'int',
  },
  examples: [
    { in: { dishes: [5, 26, 22, 1, 4, 16, 10] }, out: 4, why: 'The last four dishes take pan, bowl, wok, and then knife and pot. No tool comes twice. The dish before them, 22, takes the bowl as well.' },
    { in: { dishes: [6, 0, 0, 6] }, out: 3, why: 'A dish without tools never gets in the way. But the first and the last dish both take pot and bowl, so they cannot be in one run.' },
    { in: { dishes: [3, 3, 3] }, out: 1, why: 'All three take pan and pot. So there is washing up after every dish.' },
  ],
  hidden: [
    { name: 'One dish', in: { dishes: [9] }, breaks: 'Code that measures a run only when a dish does not fit.', catches: ['Measures a run only when a dish does not fit'] },
    { name: 'One dish without tools', in: { dishes: [0] }, breaks: 'Code that measures a run only when a dish does not fit.', catches: ['Measures a run only when a dish does not fit'] },
    { name: 'The whole menu in one run', in: { dishes: [8, 1, 4, 2] }, breaks: 'Code that measures a run only when a dish does not fit.', catches: ['Measures a run only when a dish does not fit'] },
    { name: 'First and last dish share a tool', in: { dishes: [1, 2, 4, 8, 1] }, breaks: 'Code that compares each dish only with the one before it.', catches: ['Compares each dish only with the one before it'] },
    { name: 'No dish takes a tool', in: { dishes: [0, 0, 0, 0, 0] }, breaks: 'Code that measures a run only when a dish does not fit.', catches: ['Measures a run only when a dish does not fit'] },
    { name: 'One tool again and again', in: { dishes: [4, 1, 4, 2, 4, 8, 4] }, breaks: 'Code that begins again with the dish that does not fit.', catches: ['Compares each dish only with the one before it', 'Begins again with the dish that does not fit', 'Lets only one dish go when a new one does not fit'] },
    { name: 'One dish that shares with all before it', in: { dishes: [1, 2, 4, 7, 8, 16] }, breaks: 'Code that lets only one dish go when a new one does not fit.', catches: ['Lets only one dish go when a new one does not fit'] },
    { name: 'The longest run comes first', in: { dishes: [16, 8, 3, 4, 31, 1] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'The largest numbers', in: { dishes: [1000000000, 73741823, 536870912, 463129088] }, breaks: 'Code that begins again with the dish that does not fit, or that compares each dish only with the one before it.', catches: ['Compares each dish only with the one before it', 'Begins again with the dish that does not fit', 'Measures a run only when a dish does not fit'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that lets only one dish go when a new one does not fit, or that begins again with the dish that does not fit.', catches: ['Compares each dish only with the one before it', 'Begins again with the dish that does not fit', 'Lets only one dish go when a new one does not fit'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Begin a run at every dish” runs out of time here.', catches: ['every-start', 'Measures a run only when a dish does not fit'] },
  ],
  random: (r, n) => {
    const tools = n ? 30 : 5, dish = () => { let x = 0; for (let k = r.int(0, 2); k > 0; k--) x |= 1 << r.int(0, tools - 1); return Math.min(x, 1000000000) }
    return { dishes: r.list(n ?? r.int(1, 7), dish) }
  },
  worst: (n) => ({ dishes: Array(n).fill(0) }),
  approaches: [{ code: { js: `
function dishesInARow(dishes) {
  let used = 0, start = 0, best = 0;          //@ begin
  for (let end = 0; end < dishes.length; end++) {
    while (used & dishes[end]) {              //@ check
      used ^= dishes[start];                  //@ out
      start++;
    }
    used |= dishes[end];                      //@ join
    best = Math.max(best, end - start + 1);   //@ join
  }
  return best;                                //@ done
}
` } }],
}
