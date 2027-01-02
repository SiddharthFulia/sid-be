// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'idaWins',
    takes: {
      windows: { type: 'long', label: 'Windows along the ledge', min: 2, max: 1000000000000000, most: 12 },
      ida: { type: 'long', label: 'Window at which Ida stands', min: 1, max: 1000000000000000, most: 12 },
      otto: { type: 'long', label: 'Window at which Otto stands', min: 1, max: 1000000000000000, most: 12 },
    },
    gives: 'bool',
    valid: ({ windows, ida, otto }) => (ida > windows || otto > windows ? 'Both have to stand at one of the windows.' : ida === otto ? 'The two need different windows.' : undefined),
  },
  examples: [
    { in: { windows: 7, ida: 3, otto: 5 }, out: true, why: 'Ida steps to 4. Otto has to go back to 6, Ida follows to 5, Otto goes to 7, and Ida to 6. Now Otto stands at the end of the ledge and cannot step anywhere.' },
    { in: { windows: 8, ida: 6, otto: 1 }, out: false, why: 'Otto stands at the end of the ledge, and still he wins. Whatever Ida does, he can answer by coming closer, until she is stuck at window 8.' },
    { in: { windows: 6, ida: 4, otto: 3 }, out: false, why: 'Ida has to go to 5, then to 6, and Otto follows each time.' },
  ],
  hidden: [
    { name: 'Two windows only', in: { windows: 2, ida: 2, otto: 1 }, breaks: 'Giving the win to the one who begins. Ida has no free window at all here and has lost at once.' },
    { name: 'Side by side, with room to run', in: { windows: 9, ida: 4, otto: 5 }, breaks: 'Thinking that Ida is safe as long as there is room behind. Otto follows step by step to the end of the ledge.', catches: ['Lets Ida run away from the neighbouring window', 'Only asks whether Ida can move now'] },
    { name: 'Ida begins at the very end', in: { windows: 8, ida: 1, otto: 7 }, breaks: 'Counting the room behind each of them. Ida has none and wins all the same, by coming closer with each step.', catches: ['The one with more room behind wins'] },
    { name: 'Otto stands further to the right', in: { windows: 6, ida: 1, otto: 4 }, breaks: 'Taking `ida - otto` without its sign. 1 − 4 is −3, and its remainder by 2 is −1 in most languages, not 1.', catches: ['Forgets that a remainder can be negative'] },
    { name: 'The other way round', in: { windows: 6, ida: 5, otto: 2 }, breaks: 'A rule that only asks whether there is a free window for the first move. Ida has two of them and loses.', catches: ['Only asks whether Ida can move now'] },
    { name: 'An even number of windows', in: { windows: 4, ida: 2, otto: 4 }, breaks: 'Looking at the length of the ledge. The game does not use up windows, so their number says nothing.', catches: ['Counts the windows'] },
    { name: 'One at each end', in: { windows: 11, ida: 11, otto: 1 }, breaks: 'Believing that whoever stands at an end is bound to lose. Ida begins at one and wins, because the distance is 10.', catches: ['The one with more room behind wins'] },
    { name: 'A ledge of medium length', size: 50001, make: (r, n) => { const ida = r.int(1, n - 2); return { windows: n, ida, otto: ida + 2 } }, breaks: 'Comparing who has the longer way to an end. Nobody is near one here, and the distance of 2 decides.' },
    { name: 'Longest ledge, chased from end to end', size: 1000000000000000, make: (r, n) => ({ windows: n, ida: 2, otto: 1 }), want: () => false, breaks: 'Playing the game step by step. Ida goes along the whole ledge, and Otto follows her at every window.', catches: ['play-one-game', 'Lets Ida run away from the neighbouring window'] },
    { name: 'Longest ledge, far apart', size: 1000000000000000, make: (r, n) => ({ windows: n, ida: n, otto: 2 - (n % 2) }), want: () => true, breaks: 'Playing it out once more. The two need nearly the whole ledge until they meet.', catches: ['play-one-game'] },
  ],
  random: (r, n = r.int(2, 10)) => { const ida = r.int(1, n), step = r.int(1, n - 1); return { windows: n, ida, otto: ((ida - 1 + step) % n) + 1 } },
  worst: (n) => ({ windows: n, ida: 2, otto: 1 }),
  approaches: [{ code: { js: `
function idaWins(windows, ida, otto) {
  const distance = Math.abs(ida - otto);   //@ distance
  return distance % 2 === 0;               //@ end
}
` } }],
}
