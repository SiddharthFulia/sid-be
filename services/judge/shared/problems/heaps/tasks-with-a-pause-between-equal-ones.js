// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'fewestMinutes',
    takes: {
      tasks: { type: 'string', label: 'Exercises', least: 1, upTo: 100000, most: 12, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      pause: { type: 'int', label: 'Pause', min: 0, max: 100, most: 4 },
    },
    gives: 'int',
  },
  examples: [
    { in: { tasks: 'aabbacda', pause: 2 }, out: 10, why: 'One good plan is a b c, a b d, a rest rest, a. Four times a with two minutes between them cannot be done faster.' },
    { in: { tasks: 'aabbccd', pause: 1 }, out: 7, why: 'a b c d a b c needs no rest at all. Seven exercises take seven minutes.' },
    { in: { tasks: 'xyxyxy', pause: 2 }, out: 8, why: 'x y rest, x y rest, x y. Both kinds come three times, so the last round has two exercises.' },
  ],
  cases: [
    { name: 'One exercise', in: { tasks: 'q', pause: 4 } },
    { name: 'No pause needed', in: { tasks: 'mmmnn', pause: 0 } },
    { name: 'Only one kind', in: { tasks: 'zzzz', pause: 3 } },
    { name: 'The frequent one stands last', in: { tasks: 'abcccc', pause: 1 } },
    { name: 'Just enough others for the gaps', in: { tasks: 'aaabbcc', pause: 2 } },
    { name: 'Many kinds, each once', in: { tasks: 'abcdefgh', pause: 4 } },
    { name: 'More than the gaps can hold', in: { tasks: 'aaabbbccdd', pause: 2 } },
    { name: 'Three kinds, equally often', in: { tasks: 'ijkijk', pause: 4 } },
    { name: 'The longest pause', in: { tasks: 'abab', pause: 100 } },
    { name: 'Every letter of the alphabet', in: { tasks: 'thequickbrownfoxjumpsoverthelazydog', pause: 9 } },
  ],
  large: [1000, 100000],
  random(r, n = null) {
    if (n) return { tasks: r.word(n, 'abcdefghijklmnopqrstuvwxyzaaaeee'), pause: r.int(20, 100) }
    return { tasks: r.word(r.int(1, 12), r.pick(['ab', 'aabc', 'abcd', 'aaabcdef'])), pause: r.int(0, 4) }
  },
  worst: (n) => ({ tasks: 'k'.repeat(n), pause: 100 }),
  approaches: [{ code: { js: `
function fewestMinutes(tasks, pause) {
  const counts = new Array(26).fill(0);
  for (const kind of tasks) {                        //@ count
    counts[kind.charCodeAt(0) - 97]++;               //@ count
  }
  const most = Math.max(...counts);                  //@ count
  const ties = counts.filter((count) => count === most).length;   //@ ties
  const frame = (most - 1) * (pause + 1) + ties;     //@ frame
  return Math.max(tasks.length, frame);              //@ end
}
` } }],
}
