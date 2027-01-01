// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LARGEST = 200000
function split(dishes, courses) {
  const count = Math.min(courses, dishes.length), out = range(0, count).map(() => [])
  dishes.forEach((dish, i) => out[i % count].push(dish))
  return out
}
export default {
  level: 'very hard',
  sections: ['sorting', 'greedy'],
  call: {
    name: 'cheapestMenus',
    takes: {
      courses: { type: 'int[][]', label: 'Prices for each course', min: 1, max: 1000000000, least: 1, upTo: 50000, most: 4 },
      k: { type: 'int', label: 'How many menus', min: 1, max: 100000, most: 10 },
    },
    gives: 'long[]',
    valid({ courses }) {
      if (courses.some((course) => !course.length)) return 'Each course needs at least one dish.'
      return courses.reduce((n, course) => n + course.length, 0) > LARGEST ? 'There may be 200,000 dishes in all at most.' : undefined
    },
  },
  examples: [
    { in: { courses: [[6, 4, 9], [5], [15, 12], [3, 8, 4]], k: 8 }, out: [24, 25, 26, 27, 27, 28, 29, 29], why: 'The cheapest menu is 4 + 5 + 12 + 3. With the dish for 4 in the last course it costs 25, with the one for 6 in the first 26, and with both of them 27. Changing only the third course makes 27 as well.' },
    { in: { courses: [[2, 7], [1, 1]], k: 6 }, out: [3, 3, 8, 8], why: 'There are only four menus. The two dishes for 1 are different dishes, so each price comes twice.' },
    { in: { courses: [[10], [20], [30]], k: 3 }, out: [60], why: 'Nobody has a choice here. There is a single menu.' },
  ],
  hidden: [
    { name: 'One dish and nothing else', in: { courses: [[7]], k: 5 }, breaks: 'Asking for the second dish of a course that has only one.', catches: ['Counts a course with one dish as a choice'] },
    { name: 'Only the cheapest one', in: { courses: [[8, 6], [3, 5, 2]], k: 1 }, breaks: 'Taking a menu out of the heap before looking whether another one is wanted at all.' },
    { name: 'One course', in: { courses: [[9, 2, 5, 2]], k: 3 }, breaks: 'Believing that the dishes are sorted. There are two for 2, and both make a menu.', catches: ['Believes that the dishes are sorted', 'Lists equal prices only once'] },
    { name: 'Fewer menus than asked', in: { courses: [[1, 3], [2, 9]], k: 10 }, breaks: 'Going on after the last menu. There are four, and the answer has four prices.', catches: ['Never takes a step back'] },
    { name: 'Two changes cheaper than one', in: { courses: [[1, 2], [1, 3], [1, 40]], k: 5 }, breaks: 'Changing one course only. The dish for 40 comes much later than the other two changes together.', catches: ['Changes one course only'] },
    { name: 'Back from the third dish', in: { courses: [[1, 2, 3], [1, 5]], k: 6 }, breaks: 'Taking a step back from any dish. The menu for 7 is then reached in two ways.', catches: ['Takes a step back from every dish'] },
    { name: 'The dear change stands in front', in: { courses: [[1, 9], [1, 2]], k: 3 }, breaks: 'Going through the courses as they come. Then a menu for 10 is found before the one for 3.', catches: ['Leaves the courses in their order'] },
    { name: 'No choice in between', in: { courses: [[3], [2, 4], [6], [1, 2]], k: 4 }, breaks: 'Letting the finger stand on a course with one dish. Nothing can be changed there.', catches: ['Counts a course with one dish as a choice'] },
    { name: 'Dear dishes', in: { courses: [[1000000000], [999999999, 1000000000], [1000000000, 1]], k: 4 }, breaks: 'Adding up in 32 bits. Three dishes for a billion are too much for it.', catches: ['Adds up in 32 bits'] },
    { name: 'Middle size, five courses', size: 2000, make: (r, n) => ({ courses: split(r.ints(n, 1, 300), 5), k: n }), breaks: 'Whatever is right only for the first few menus. Two different ways have to agree here.', catches: ['Changes one course only', 'Never takes a step back', 'Takes a step back from every dish', 'Lists equal prices only once'] },
    { name: 'Long courses, dear dishes', size: 200000, make: (r, n) => ({ courses: split(r.ints(n, 1, 1000000000), 4), k: Math.min(10000, n) }), breaks: 'Comparing every dish with every other one. Each course has 50,000 of them.', catches: ['Changes one course only', 'Takes a step back from every dish'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going from course to course and keeping the best list. That makes 50,000 rounds with 100,000 prices each.', catches: ['course-by-course', 'Adds up in 32 bits', 'Changes one course only'] },
    { name: 'Largest size, each change costs 1', size: 100000, make: (r, n) => ({ courses: split(range(0, n), Math.ceil(n / 2)).map((course) => course.map((_, j) => 999999999 + j)), k: n }), want: ({ courses, k }) => { const c = courses.length, two = courses.filter((x) => x.length > 1).length; return range(0, k).map((i) => 999999999 * c + (i === 0 ? 0 : i <= two ? 1 : 2)) }, breaks: 'Finding equal menus by comparing them. There are 50,000 menus that cost one more than the cheapest.', catches: ['course-by-course', 'Lists equal prices only once', 'Adds up in 32 bits'] },
  ],
  random(r, n) {
    if (n) return { courses: split(r.ints(n, 1, 1000000000), Math.max(1, n >> 2)), k: Math.max(1, n >> 1) }
    const high = r.pick([5, 12, 40])
    return { courses: range(0, r.int(1, 4)).map(() => r.ints(r.int(1, 4), 1, high)), k: r.int(1, 10) }
  },
  approaches: [{ code: { js: `
function cheapestMenus(courses, k) {
  const sorted = courses.map((course) => [...course].sort((a, b) => a - b));   //@ sort
  const total = sorted.reduce((sum, d) => sum + d[0], 0);   //@ sort
  const menus = [total], heap = [];                      //@ sort
  const choices = sorted.filter((d) => d.length > 1);    //@ order
  choices.sort((x, y) => (x[1] - x[0]) - (y[1] - y[0]));  //@ order
  if (choices.length > 0) {
    add(heap, [total + choices[0][1] - choices[0][0], 0, 1]);   //@ first
  }
  while (heap.length > 0 && menus.length < k) {
    const [price, c, j] = takeTop(heap);                 //@ take
    menus.push(price);                                   //@ take
    const d = choices[c];
    if (j + 1 < d.length) {
      add(heap, [price + d[j + 1] - d[j], c, j + 1]);    //@ climb
    }
    if (c + 1 < choices.length) {
      const on = price + choices[c + 1][1] - choices[c + 1][0];   //@ on
      add(heap, [on, c + 1, 1]);                         //@ on
      if (j === 1) {
        add(heap, [on - d[1] + d[0], c + 1, 1]);         //@ back
      }
    }
  }
  return menus;                                          //@ end
}

function add(heap, menu) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1][0] > menu[0]) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = menu;
}

function takeTop(heap) {
  const top = heap[0], last = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (heap[child][0] >= last[0]) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = last;
  return top;
}
` } }],
}
