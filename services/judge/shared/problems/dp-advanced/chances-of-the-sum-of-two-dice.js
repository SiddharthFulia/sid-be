// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory', 'dp-grids'],
  call: {
    name: 'sumsOfTwoDice',
    takes: {
      red: { type: 'int', label: 'Sides of the red die', min: 1, max: 1000, most: 5 },
      blue: { type: 'int', label: 'Sides of the blue die', min: 1, max: 1000, most: 5 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { red: 3, blue: 5 }, out: [4, 1, 2, 3, 3, 3, 2, 1], why: 'The sums go from 2 to 8. 4, 5 and 6 come in 3 of the 15 throws each, and 4 is the smallest of them. A sum of 2 needs a 1 on both dice, so there is one throw for it.' },
    { in: { red: 2, blue: 2 }, out: [3, 1, 2, 1], why: 'Red 1 with blue 2 and red 2 with blue 1 are two different throws. Both make 3.' },
    { in: { red: 1, blue: 4 }, out: [2, 1, 1, 1, 1], why: 'The red die always shows 1. So the sums 2 to 5 come equally often, and 2 is the smallest.' },
  ],
  hidden: [
    { name: 'One side each', in: { red: 1, blue: 1 }, breaks: 'A list that begins at sum 0 or 1. The only throw makes 2.' },
    { name: 'Equal dice', in: { red: 4, blue: 4 }, breaks: 'Counting 1 with 3 and 3 with 1 as the same throw. Then 5 comes only twice and not four times.', catches: ['Counts 1 + 3 and 3 + 1 only once'] },
    { name: 'The blue die does nothing', in: { red: 5, blue: 1 }, breaks: 'Choosing the last of several sums that come equally often. All five do here, and 2 is the smallest.', catches: ['Takes the largest of equal ones', 'Takes the sum in the middle', 'Uses the sides of the red die for both'] },
    { name: 'A small one and a large one', in: { red: 2, blue: 7 }, breaks: 'Believing that the sum in the middle is always the first of the best ones. 3 comes just as often as 5.', catches: ['Takes the sum in the middle', 'Takes the largest of equal ones', 'Counts 1 + 3 and 3 + 1 only once'] },
    { name: 'The other way round', in: { red: 7, blue: 3 }, breaks: 'Taking the sides of one die for both. Here the blue one ends at 3.', catches: ['Uses the sides of the red die for both', 'Takes the sum in the middle'] },
    { name: 'One side more', in: { red: 5, blue: 6 }, breaks: 'Code that wants one best sum. 6 and 7 come in five throws each.', catches: ['Takes the largest of equal ones'] },
    { name: 'Both dice at their largest', size: 1000, make: (r, n) => ({ red: n, blue: n }), breaks: 'A list for the sums that is too short. The largest sum is 2,000.', catches: ['Counts 1 + 3 and 3 + 1 only once'] },
    { name: 'A large die and a coin', size: 1000, make: (r, n) => ({ red: n, blue: 2 }), breaks: 'The sum in the middle. All sums from 3 to 1,001 come in two throws each.', catches: ['Takes the sum in the middle', 'Takes the largest of equal ones', 'Uses the sides of the red die for both'] },
    { name: 'Nearly the same size', size: 1000, make: (r, n) => ({ red: n - 1, blue: n }), breaks: 'Mixing up which of the two dice has more sides.', catches: ['Uses the sides of the red die for both', 'Takes the largest of equal ones'] },
  ],
  random: (r, n) => ({ red: n ?? r.int(1, 5), blue: n ?? r.int(1, 5) }),
  worst: (n) => ({ red: n, blue: n }),
  approaches: [{ code: { js: `
function sumsOfTwoDice(red, blue) {
  const answer = [Math.min(red, blue) + 1];   //@ best
  for (let total = 2; total <= red + blue; total++) {
    const low = Math.max(1, total - blue);    //@ low
    const high = Math.min(red, total - 1);    //@ high
    answer.push(high - low + 1);              //@ count
  }
  return answer;                              //@ end
}
` } }],
}
