// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const minutesOf = (n) => `${n} ${n === 1 ? 'minute' : 'minutes'}`
export default {
  level: 'hard',
  sections: ['dp-sequences', 'arrays'],
  call: {
    name: 'threePictures',
    takes: {
      light: { type: 'int[]', label: 'Light in each minute', min: 0, max: 1000000000, least: 3, upTo: 200000, most: 10 },
      k: { type: 'int', label: 'Minutes for one picture k', min: 1, max: 66666, most: 3 },
    },
    gives: 'int[]',
    valid: ({ light, k }) => (3 * k > light.length ? `Minutes for one picture k: three pictures have to fit into ${minutesOf(light.length)}, so k can be ${Math.floor(light.length / 3)} at most.` : undefined),
  },
  examples: [
    { in: { light: [2, 5, 6, 5, 1, 0, 3, 4, 1], k: 2 }, out: [0, 2, 6], why: 'The pictures collect 2 + 5, 6 + 5 and 3 + 4, together 25. Whoever begins with 5 + 6 cuts through two good pictures and ends with 24.' },
    { in: { light: [4, 1, 4, 4, 0, 4], k: 1 }, out: [0, 2, 3], why: 'Four minutes have a 4, and any three of them make 12. The earliest three are taken.' },
    { in: { light: [2, 0, 7, 1, 1, 5, 0, 0, 4], k: 3 }, out: [0, 3, 6], why: 'Nine minutes are just enough for three pictures of three. They follow each other without a break.' },
  ],
  hidden: [
    { name: 'Three minutes, three pictures', in: { light: [5, 0, 2], k: 1 }, breaks: 'Leaving a free minute between two pictures. Here they have to follow each other at once.', catches: ['Wants a break between two pictures'] },
    { name: 'The best one in the middle', in: { light: [3, 5, 5, 3, 0, 0, 0], k: 2 }, breaks: 'Taking 5 + 5 because it is the best single picture. Only 3 + 0 is left beside it, while 3 + 5 and 5 + 3 make 16.', catches: ['Takes the best picture first'] },
    { name: 'Just room for three', in: { light: [2, 5, 1, 4, 2, 4], k: 2 }, breaks: 'Taking 2 + 5 and 4 + 2, the two best. After that no two minutes in a row are free for the third picture.', catches: ['Takes the best picture first', 'Wants a break between two pictures'] },
    { name: 'Dark all night', in: { light: [0, 0, 0, 0, 0, 0, 0, 0], k: 2 }, breaks: 'Mixing up the rule for equal sums. All choices are worth 0, and the earliest is 0, 2, 4.', catches: ['Takes the later one on the right', 'Keeps the last of equal choices'] },
    { name: 'Two equal ones at the end', in: { light: [6, 9, 0, 3, 0, 3], k: 1 }, breaks: 'Walking from the right and keeping the first one found. That is the later one of two equal pictures.', catches: ['Takes the later one on the right'] },
    { name: 'Two equal ones at the start', in: { light: [3, 0, 3, 9, 0, 6], k: 1 }, breaks: 'Letting an equal picture replace the earlier one in front of the middle.', catches: ['Takes the later one on the left'] },
    { name: 'The first picture comes twice', in: { light: [4, 1, 4, 6, 2, 0, 5, 1], k: 1 }, breaks: 'Moving on to the second 4 although it is no better. The total is the same, but the first picture would begin later.', catches: ['Takes the later one on the left'] },
    { name: 'Everything at the end', in: { light: [1, 0, 0, 0, 7, 8, 9], k: 1 }, breaks: 'Giving each third of the night one picture. The three best ones all lie in the last part.', catches: ['One picture in each third'] },
    { name: 'One bright minute', in: { light: [1, 1, 1, 9, 1, 1, 2, 1], k: 2 }, breaks: 'Taking the two pictures that both hold the 9. They run at the same time.', catches: ['Takes the three best, even if they overlap'] },
    { name: 'More than 32 bits', in: { light: [0, 1000000000, 1000000000, 1000000000, 1, 0, 0, 0, 1], k: 2 }, breaks: 'Adding in 32 bits. Two pictures alone collect 3,000,000,000, which turns into a number below 0.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, pictures of three', size: 200000, make: (r, n) => ({ light: r.ints(n, 0, 2), k: Math.min(3, Math.floor(n / 3)) }), breaks: 'Small slips with equal sums. Thousands of pictures collect 6, and only the earliest three of them are right.', catches: ['each-choice', 'Keeps the last of equal choices', 'Takes the later one on the right'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying every pair of pictures and looking for the third one each time.', catches: ['each-choice', 'Adds up in 32 bits'] },
    { name: 'Largest size, the same all night', size: 200000, make: (r, n) => ({ light: Array(n).fill(1000000000), k: Math.max(1, n >> 4) }), want: ({ k }) => [0, k, 2 * k], breaks: 'Equal sums at every single place. The earliest choice is the right one, and its sum is far beyond 32 bits.', catches: ['each-choice', 'Keeps the last of equal choices'] },
    { name: 'Largest size, brighter and brighter', size: 200000, make: (r, n) => ({ light: range(0, n).map((i) => i * 5000), k: n >> 3 }), want: ({ light: { length: n }, k }) => [n - 3 * k, n - 2 * k, n - k], breaks: 'Searching for the best place again whenever it changes. Here it changes with every minute.', catches: ['each-choice', 'One picture in each third'] },
    { name: 'Largest size, hardly any room', size: 200000, make: (r, n) => ({ light: r.ints(n, 0, 1000000000), k: Math.floor(n / 3) }), breaks: 'Starting the middle picture where no room is left on one side. Only two minutes stay free here.', catches: ['One picture in each third'] },
  ],
  random: (r, n = r.int(3, 10)) => {
    const size = Math.max(3, n)
    return size > 12 ? { light: r.ints(size, 0, 1000000000), k: size >> 3 } : { light: r.ints(size, 0, r.pick([2, 5, 9])), k: r.int(1, Math.floor(size / 3)) }
  },
  worst: (n) => ({ light: Array.from({ length: Math.max(3, n) }, (_, i) => (i * 7919) % 1000003), k: Math.max(1, n >> 5) }),
  approaches: [{ code: { js: `
function threePictures(light, k) {
  let a = 0, b = 0, c = 0;                           //@ begin
  for (let i = 0; i < k; i++) {                      //@ begin
    a += light[i];                                   //@ begin
    b += light[i + k];                               //@ begin
    c += light[i + 2 * k];                           //@ begin
  }
  let one = 0, two = [0, k], three = [0, k, 2 * k];  //@ begin
  let single = a, pair = a + b, best = a + b + c;    //@ begin
  for (let start = 1; start + 3 * k <= light.length; start++) {
    a += light[start + k - 1] - light[start - 1];              //@ move
    b += light[start + 2 * k - 1] - light[start + k - 1];      //@ move
    c += light[start + 3 * k - 1] - light[start + 2 * k - 1];  //@ move
    if (a > single) {
      single = a;                                    //@ one
      one = start;                                   //@ one
    }
    if (single + b > pair) {
      pair = single + b;                             //@ two
      two = [one, start + k];                        //@ two
    }
    if (pair + c > best) {
      best = pair + c;                               //@ three
      three = [two[0], two[1], start + 2 * k];       //@ three
    }
  }
  return three;                                      //@ end
}
` } }],
}
