// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'allOrders',
    takes: { nums: { type: 'int[]', label: 'Numbers on the shirts', min: 0, max: 99, least: 1, upTo: 6, most: 4 } },
    gives: 'int[][]',
    valid: ({ nums }) => (new Set(nums).size < nums.length ? 'Numbers on the shirts: each number may come only once.' : undefined),
  },
  examples: [
    { in: { nums: [4, 9, 2] }, out: [[4, 9, 2], [4, 2, 9], [9, 4, 2], [9, 2, 4], [2, 4, 9], [2, 9, 4]], why: 'Each of the three can stand on the left, and then the other two can stand in two ways. That makes 3 · 2 = 6.' },
    { in: { nums: [6, 1] }, out: [[6, 1], [1, 6]], why: 'Two people can only swap places.' },
    { in: { nums: [5] }, out: [[5]], why: 'One person alone: there is a single picture.' },
  ],
  hidden: [
    { name: 'One person with the number 0', in: { nums: [0] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two people, one with the 0', in: { nums: [0, 3] }, breaks: 'Code that stores the row itself, not a copy.', catches: ['Stores the row itself, not a copy', 'Forgets which numbers are used'] },
    { name: 'Three, from large to small', in: { nums: [30, 20, 10] }, breaks: 'Code that only turns the row in a circle.', catches: ['Only turns the row in a circle', 'Stores the row itself, not a copy', 'Does not swap back', 'Forgets which numbers are used'] },
    { name: 'Four people', in: { nums: [7, 0, 12, 3] }, breaks: 'Code that does not swap back.', catches: ['Only turns the row in a circle', 'Stores the row itself, not a copy', 'Does not swap back', 'Forgets which numbers are used'] },
    { name: 'Five people', in: { nums: [1, 2, 3, 4, 5] }, breaks: 'Code that forgets which numbers are used.', catches: ['Only turns the row in a circle', 'Stores the row itself, not a copy', 'Does not swap back', 'Forgets which numbers are used'] },
    { name: 'Six people, 720 ways', in: { nums: [6, 5, 4, 3, 2, 1] }, breaks: 'Code that only turns the row in a circle, or that does not swap back.', catches: ['Only turns the row in a circle', 'Stores the row itself, not a copy', 'Does not swap back', 'Forgets which numbers are used'] },
    { name: 'Six people, smallest and largest number', in: { nums: [99, 0, 50, 7, 23, 8] }, breaks: 'Code that stores the row itself, not a copy.', catches: ['Only turns the row in a circle', 'Stores the row itself, not a copy', 'Does not swap back', 'Forgets which numbers are used'] },
  ],
  same: 'any order',
  random: (r, n = r.int(1, 4)) => ({ nums: r.shuffle(upTo(30)).slice(0, n) }),
  approaches: [{ code: { js: `
function allOrders(nums) {
  const orders = [];

  function settle(place) {
    if (place === nums.length) {
      orders.push([...nums]);                                 //@ full
      return;
    }
    for (let i = place; i < nums.length; i++) {
      [nums[place], nums[i]] = [nums[i], nums[place]];        //@ swap
      settle(place + 1);
      [nums[place], nums[i]] = [nums[i], nums[place]];        //@ back
    }
  }

  settle(0);                                                  //@ begin
  return orders;                                              //@ end
}
` } }],
}
