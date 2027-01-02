// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000000000
const byDoubling = ({ day, cart }) => {
  let a = 0, b = 1 % cart
  for (const bit of day.toString(2)) {
    const twice = (a * (2 * b - a + cart)) % cart, next = (a * a + b * b) % cart
    ;[a, b] = bit === '1' ? [next, (twice + next) % cart] : [twice, next]
  }
  return a
}
export default {
  level: 'medium',
  sections: ['dp-sequences'],
  call: {
    name: 'leftOver',
    takes: {
      day: { type: 'long', label: 'Day', min: 0, max: MOST, most: 59 },
      cart: { type: 'int', label: 'Sacks on a cart', min: 1, max: 10000, most: 12 },
    },
    gives: 'int',
  },
  examples: [
    { in: { day: 12, cart: 5 }, out: 4, why: 'The mill fills 144 sacks on day 12. 28 carts take 140 of them, and 4 are left.' },
    { in: { day: 27, cart: 4 }, out: 2, why: 'There are 196,418 sacks on day 27. What is left for carts of 4 begins again every 6 days, so day 27 is like day 3 with its 2 sacks.' },
    { in: { day: 5, cart: 11 }, out: 5, why: 'The 5 sacks of this day do not even fill one cart.' },
    { in: { day: 0, cart: 9 }, out: 0, why: 'On day 0 there is no sack, and so none is left.' },
  ],
  hidden: [
    { name: 'The very first day', in: { day: 0, cart: 7 }, breaks: 'Beginning with day 1. On day 0 there are no sacks.', catches: ['Begins with two ones'] },
    { name: 'Carts for a single sack', in: { day: 17, cart: 1 }, breaks: 'Waiting until 1 is left over. With carts for one sack nothing is ever left, and the search never ends.' },
    { name: 'A 0 in the middle', in: { day: 5, cart: 3 }, breaks: 'Beginning again at the first 0. On day 4 nothing is left, but day 5 goes on with 2 and not with 1.', catches: ['Begins again at the first 0'] },
    { name: 'Inside the first round', in: { day: 14, cart: 12 }, breaks: 'Thinking that the round is as long as a cart is large. For carts of 12 it takes 24 days.', catches: ['Takes the cart for the round'] },
    { name: 'The last day of a round', in: { day: 23, cart: 8 }, breaks: 'A round that is one day too long or too short. Here it has 12 days, and day 23 is the last of the second round.', catches: ['Makes the round one day too long', 'Begins again at the first 0'] },
    { name: 'One day after a round', in: { day: 61, cart: 10 }, breaks: 'A round of the wrong length. The last digits come again after 60 days.', catches: ['Makes the round one day too long'] },
    { name: 'Day 100', in: { day: 100, cart: 1000 }, breaks: 'Working out the sacks first. On day 100 there are 21 digits of them, too many for 64 bits.', catches: ['Works out the sacks first'] },
    { name: 'A long round', in: { day: 40000, cart: 6250 }, breaks: 'Stopping the search too early. This round has 37,500 days, six times as many as the cart has sacks.', catches: ['Works out the sacks first', 'Makes the round one day too long'] },
    { name: 'The last day, large carts', size: MOST, make: (r, n) => ({ day: n, cart: 10000 }), want: byDoubling, breaks: 'Going on day by day up to a day with 16 digits.', catches: ['day-by-day'] },
    { name: 'The last day, the longest round', size: MOST, make: (r, n) => ({ day: n - 1, cart: 6250 }), want: byDoubling, breaks: 'Going on day by day, or giving up before the round is complete.', catches: ['day-by-day', 'Makes the round one day too long'] },
    { name: 'A far day, carts for one', size: MOST, make: (r, n) => ({ day: n, cart: 1 }), want: () => 0, breaks: 'Going on day by day, or waiting for a rest of 1.', catches: ['day-by-day'] },
    { name: 'A far day, by chance', size: MOST, make: (r, n) => ({ day: r.int(Math.floor(n / 2), n), cart: r.int(2, 10000) }), want: byDoubling, breaks: 'Going on day by day.', catches: ['day-by-day'] },
  ],
  random: (r, n = r.int(0, 59)) => ({ day: Math.min(n, 100000), cart: r.int(1, 12) }),
  worst: (n) => ({ day: n, cart: 10 }),
  approaches: [{ code: { js: `
function leftOver(day, cart) {
  const rests = [];                              //@ begin
  let a = 0, b = 1 % cart;                       //@ begin
  while (true) {
    rests.push(a);                               //@ walk
    [a, b] = [b, (a + b) % cart];                //@ walk
    if (a === 0 && b === 1 % cart) break;        //@ back
  }
  const size = rests.length;                     //@ end
  return rests[day % size];                      //@ end
}
` } }],
}
