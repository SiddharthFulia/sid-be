// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'waysAlong',
    takes: { path: { type: 'string', label: 'Path', least: 1, upTo: 200000, most: 9, letters: 'o~', lettersSay: 'only the letters o and ~' } },
    gives: 'int',
    valid: ({ path }) => (path[0] === 'o' ? undefined : 'The first slab has to be dry, because you stand on it.'),
  },
  examples: [
    { in: { path: 'oooo~ooo' }, out: 6, why: 'You have to step over the puddle, from the fourth slab to the sixth. Before it there are 3 ways, behind it 2, and each goes with each: 3 · 2.' },
    { in: { path: 'oo~~oo' }, out: 0, why: 'Two puddles side by side are too wide for a step.' },
    { in: { path: 'o~o~o' }, out: 1, why: 'Two large steps are the only way.' },
    { in: { path: 'oooo~' }, out: 0, why: 'The last slab is under water, so nobody can get to it.' },
    { in: { path: 'o' }, out: 1, why: 'You are there already. Not moving at all is the one way.' },
  ],
  hidden: [
    { name: 'Two slabs', in: { path: 'oo' }, breaks: 'Code that reads a third slab without asking whether there is one. The path ends after one small step.' },
    { name: 'One dry slab, one puddle', in: { path: 'o~' }, breaks: 'Counting the small step without looking where it ends. There is nothing behind the puddle either, so the answer is 0.', catches: ['Does not look at the last slab', 'Begins with a dry second slab'] },
    { name: 'The puddle right in front', in: { path: 'o~oo' }, breaks: 'Starting with 1 way to the second slab without looking at it. It is under water, so only one way is left.', catches: ['Begins with a dry second slab'] },
    { name: 'The last slab is wet', in: { path: 'ooo~' }, breaks: 'Adding the two numbers before the end and returning the sum. You can’t stand on the last slab.', catches: ['Does not look at the last slab'] },
    { name: 'Two puddles side by side', in: { path: 'ooo~~ooo' }, breaks: 'Walking on as if the puddles were not there. A step takes you over one of them, never over two.', catches: ['Takes the puddles out of the path'] },
    { name: 'Dry stretches of two', in: { path: 'oo~oo~oo~oo' }, breaks: 'Letting a large step begin in front of a puddle’s neighbour. Each puddle can be crossed from one slab only, so there is a single way.', catches: ['Adds the stretches up', 'Takes the puddles out of the path'] },
    { name: 'No rain at all', in: { path: 'oooooooooo' }, breaks: 'Code that waits for a puddle to begin counting. Ten dry slabs have 55 ways.' },
    { name: 'Two long stretches', in: { path: 'oooooo~oooooo' }, breaks: 'Adding what has to be multiplied. Each of the 8 ways in front goes with each of the 8 behind.', catches: ['Adds the stretches up'] },
    { name: 'Fifty dry slabs', make: () => ({ path: 'o'.repeat(50) }), want: () => 586268941, breaks: 'Forgetting the remainder. There are 12,586,269,025 ways.', catches: ['every-way'] },
    { name: 'Ninety dry slabs', make: () => ({ path: 'o'.repeat(90) }), breaks: 'Dividing only at the very end. By then the sum has 19 digits, more than a JavaScript number can hold.', catches: ['every-way', 'Takes the remainder at the end only'] },
    { name: 'Largest size, with some puddles', size: 200000, make: 'random', breaks: 'Walking every way. Even a path of 100 slabs has more of them than a computer can count in a lifetime.', catches: ['every-way'] },
    { name: 'Largest size, all dry', size: 200000, make: 'worst', breaks: 'Any sum without a remainder. The true count has more than 40,000 digits.', catches: ['every-way', 'Takes the remainder at the end only'] },
    { name: 'Largest size, two puddles at the end', size: 200000, make: (r, n) => ({ path: `${'o'.repeat(n - 3)}~~o` }), want: () => 0, breaks: 'Walking 199,997 slabs in every way, only to stand in front of two puddles each time.', catches: ['every-way', 'Takes the puddles out of the path'] },
  ],
  random: (r, n = null) => {
    let path = 'o'
    const long = n ?? r.int(1, 9)
    while (path.length < long) path += r.chance(0.2) && (n === null || path.at(-1) === 'o') ? '~' : 'o'
    return { path: n ? `${path.slice(0, -1)}o` : path }
  },
  worst: (n) => ({ path: 'o'.repeat(n) }),
  approaches: [{ code: { js: `
function waysAlong(path) {
  let before = 0, here = 1;                            //@ begin
  for (let i = 1; i < path.length; i++) {
    if (path[i] === '~') {
      before = here;                                   //@ wet
      here = 0;                                        //@ wet
    } else {
      const sum = (before + here) % 1000000007;        //@ dry
      before = here;                                   //@ dry
      here = sum;                                      //@ dry
    }
  }
  return here;                                         //@ end
}
` } }],
}
