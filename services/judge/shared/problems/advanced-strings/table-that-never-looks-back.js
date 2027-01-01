// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'nextNumbers',
    takes: {
      signal: { type: 'string', label: 'Signal', least: 1, upTo: 2000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      sounds: { type: 'string', label: 'Sounds', least: 1, upTo: 26, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int[][]',
    valid({ signal, sounds }) {
      if (new Set(sounds).size < sounds.length) return 'Sounds: each letter may stand there only once.'
      const odd = [...signal].find((x) => !sounds.includes(x))
      if (odd) return `Signal: ${odd} is not among the sounds.`
    },
  },
  examples: [
    { in: { signal: 'cwcwk', sounds: 'cwk' }, out: [[1, 0, 0], [1, 2, 0], [3, 0, 0], [1, 4, 0], [3, 0, 5], [1, 0, 0]], why: 'In row 4 the dog has heard “cwcw”. With k the signal is complete: 5. With c the last three sounds are “cwc”, a beginning of the signal again: 3.' },
    { in: { signal: 'cck', sounds: 'ckw' }, out: [[1, 0, 0], [2, 0, 0], [2, 3, 0], [1, 0, 0]], why: 'After two claps a third one comes, although a knock is wanted. The last two sounds are still two claps, so the number stays 2.' },
    { in: { signal: 'wcw', sounds: 'wc' }, out: [[1, 0], [1, 2], [3, 0], [1, 2]], why: 'The signal ends with the whistle it begins with. So after the whole signal a clap leads to 2, not to 0.' },
  ],
  hidden: [
    { name: 'One sound, nothing else', in: { signal: 'c', sounds: 'c' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One sound among others', in: { signal: 'w', sounds: 'cwk' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'The same sound again and again', in: { signal: 'cccc', sounds: 'cw' }, breaks: 'Code that begins from nothing after the whole signal.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Begins from nothing after the whole signal'] },
    { name: 'All sounds different', in: { signal: 'cwk', sounds: 'kwc' }, breaks: 'Code that copies the row directly above.', catches: ['Goes back to 0 after a wrong sound', 'Copies the row directly above'] },
    { name: 'Two beginnings inside each other', in: { signal: 'ccwcck', sounds: 'ckw' }, breaks: 'Code that counts only the new sound itself after a wrong one.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Copies the row directly above'] },
    { name: 'Falling back over two rows', in: { signal: 'cwcwwk', sounds: 'cwk' }, breaks: 'Code that goes back to 0 after a wrong sound.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Copies the row directly above'] },
    { name: 'The signal is one piece twice', in: { signal: 'cwkcwk', sounds: 'cwk' }, breaks: 'Code that begins from nothing after the whole signal, or that copies the row directly above.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Begins from nothing after the whole signal', 'Copies the row directly above'] },
    { name: 'A sound the signal does not have', in: { signal: 'kkw', sounds: 'ckwb' }, breaks: 'Code that counts only the new sound itself after a wrong one, or that goes back to 0 after a wrong sound.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Copies the row directly above'] },
    { name: 'All 26 sounds', in: { signal: 'zebrazoo', sounds: 'abcdefghijklmnopqrstuvwxyz' }, breaks: 'Code that copies the row directly above, or that counts only the new sound itself after a wrong one.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Copies the row directly above'] },
    { name: 'A long signal', in: { signal: 'wcwwcwcwwcwwc', sounds: 'cw' }, breaks: 'Code that begins from nothing after the whole signal, or that goes back to 0 after a wrong sound.', catches: ['Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Begins from nothing after the whole signal', 'Copies the row directly above'] },
    { name: 'Random, size 2,000', size: 2000, make: 'random', breaks: 'Ways that are right but too slow. “Try every length for each entry” runs out of time here in some languages.', catches: ['try-every-length: python, java', 'Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Begins from nothing after the whole signal', 'Copies the row directly above'], near: ['try-every-length: js'] },
    { name: 'Hardest, size 2,000', size: 2000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every length for each entry” runs out of time here in some languages.', catches: ['try-every-length: js', 'Goes back to 0 after a wrong sound', 'Counts only the new sound itself after a wrong one', 'Begins from nothing after the whole signal'] },
  ],
  random(r, n = r.int(1, 6)) {
    const all = [...'abcdefghijklmnopqrstuvwxyz'], sounds = n > 6 ? r.shuffle(all).slice(0, r.pick([2, 3, 26])) : r.shuffle(['c', 'w', 'k', 'b']).slice(0, r.int(1, 4)), used = sounds.slice(0, r.int(1, 3)).join('')
    const piece = r.word(r.int(1, n > 6 ? 30 : 3), used)
    let signal = ''
    while (signal.length < n) signal += r.chance(0.85) ? piece : r.word(1, used)
    return { signal: signal.slice(0, n), sounds: sounds.join('') }
  },
  worst: (n) => ({ signal: 'a'.repeat(n), sounds: 'ab' }),
  approaches: [{ code: { js: `
function nextNumbers(signal, sounds) {
  const n = signal.length;
  const table = [new Array(sounds.length).fill(0)];
  table[0][sounds.indexOf(signal[0])] = 1;                 //@ first
  let late = 0;
  for (let k = 1; k <= n; k++) {
    const row = [...table[late]];                          //@ copy
    if (k < n) {
      const wanted = sounds.indexOf(signal[k]);
      row[wanted] = k + 1;                                 //@ change
      late = table[late][wanted];                          //@ late
    }
    table.push(row);
  }
  return table;                                            //@ end
}
` } }],
}
