// What happened to an order, line by line, for the one who ordered and for the owner. A line is written in the same
// step as what it tells (messages.js), so none is missing and none is too many.
//
//   step   received | line | taken | work | again | finished | failed | stopped
//   work   what the worker says. It counts up in one line instead of filling the log, and a new one comes once a second at most

import { ask } from './table.js';

const MOST = 200, LETTERS = 200;
// What a worker says can hold a little of everything. None of this is for anybody's eyes, in this order. A visitor's words go
// through here too, fifty orders a second while the owner looks: each rule begins once in a word, not at every letter of it.
const NOT_TOLD = [
  [/(?<![a-z0-9+.-])[a-z][a-z0-9+.-]{0,20}:\/\/[^\s'")]+/gi, 'a file'],
  [/(?<![\w\\])(?:[a-z]:[\\/]|\\\\(?=\w))[^'"]*?(?=['"]|: |, |$)/gi, 'a file'],
  [/(?<![\w.])~?\/(?:(?:[\w@.+-]+\/)+[\w@.+-]*|(?:root|home|tmp|var|etc|opt|srv|mnt|usr)\b)/g, 'a file'],
  [/(?<![\w./-])(?:[\w.-]+\/){2,}[\w-]+\.[a-z]\w{1,9}\b/gi, 'a file'],
  [/(?<![\w.+-])[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)*/g, 'somebody'],
  [/(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?!\d|\.\d)|(?<![\w:])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){3,7}(?![\w:])|\blocalhost\b(?::\d+)?/gi, 'a computer'],
  [/\bauthorization\b.*/i, '...'],
  [/\bbearer\s+[\w.~+/=-]{8,}/gi, '...'],
  [/((?:token|key|password|passwd|secret)["']?\s{0,3}[:=]\s{0,3})["']?[^\s'",&]{4,}/gi, '$1...'],
  [/(?<![\w-])(?:sk|pk|hf|gh[a-z]|gsk|xox[a-z])[-_][\w-]{8,}/gi, '...'],
  [/(?<![\w-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{24,}/gi, '...'],
];
/** The beginning, without a word that is cut in two: half a key is not known as one. */
const begin = (text, most) => { const t = text.slice(0, most), at = t.lastIndexOf(' '); return text.length > most && at > most - 200 ? t.slice(0, at) : t; };
/** One sentence for everybody: no address of a file, a computer or a person, no key, nothing longer than a line. */
export const plain = (text, most = LETTERS) => NOT_TOLD.reduce((t, [what, instead]) => t.replace(what, instead), begin(String(text ?? '').split('\n', 1)[0], Math.max(400, most * 4)))
  .replace(/\s+/g, ' ').trim().slice(0, most);
const shape = (say) => say.replace(/\d+/g, '#');

export function note(message, step, text, { part = null, at = Date.now() } = {}) {
  const say = plain(text), last = ask('SELECT n, at, step, say, part FROM message_lines WHERE message = ? ORDER BY n DESC LIMIT 1').get(message);
  if (!say) return;
  if (step === 'work' && last?.step === 'work') {
    const counts = shape(last.say) === shape(say);
    if (counts || at - last.at < 1000) { ask('UPDATE message_lines SET say = ?, part = ?, at = ? WHERE message = ? AND n = ?').run(say, part, counts ? at : last.at, message, last.n); return; }
  }
  const n = (last?.n ?? 0) + 1;
  ask('INSERT INTO message_lines (message, n, at, step, say, part) VALUES (?, ?, ?, ?, ?, ?)').run(message, n, at, step, say, part);
  // What the worker said long ago goes first. What became of the order stays.
  if (n > MOST && ask('SELECT count(*) AS n FROM message_lines WHERE message = ?').get(message).n > MOST) ask("DELETE FROM message_lines WHERE message = @message AND n = (SELECT n FROM message_lines WHERE message = @message ORDER BY step <> 'work', n LIMIT 1)").run({ message });
}
/** From line `from` on, with it: the last one may have gone on since. */
export const linesOf = (message, from = 0) => ask('SELECT n, at, step, say, part FROM message_lines WHERE message = ? AND n >= ? ORDER BY n')?.all(message, from) ?? [];
