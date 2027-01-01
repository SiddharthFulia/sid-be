// The words of this section and the numbers they have in the tables. A number is the place in its list, so new words
// only ever come at the end.

export const VERDICTS = ['accepted', 'wrong-answer', 'time-limit', 'memory-limit', 'runtime-error', 'compile-error', 'output-limit'];
export const KINDS = ['run', 'submit'];
export const GROUPS = ['sample', 'hidden', 'own'];
export const BY = ['browser', 'judge'];                 // who found out: the page itself, or our own server
export const LEVELS = ['easy', 'medium', 'hard', 'very-hard'];
export const LANGS = [
  'javascript', 'python', 'java', 'cpp', 'c', 'typescript', 'rust', 'go', 'csharp', 'kotlin',
  'swift', 'ruby', 'php', 'scala', 'haskell', 'lua', 'perl', 'r', 'julia', 'dart', 'pascal', 'fortran', 'elixir', 'ocaml', 'sql', 'bash',
];

// What others call the same.
const ALSO = { js: 'javascript', ts: 'typescript', py: 'python', python3: 'python', pypy: 'python', 'c++': 'cpp', 'c#': 'csharp', cs: 'csharp', golang: 'go', rs: 'rust', kt: 'kotlin' };
const plain = (word) => (typeof word === 'string' && word.length <= 40 ? word.trim().toLowerCase().replace(/[\s_]+/g, '-') : '');
const at = (list, word) => { const i = list.indexOf(word); return i < 0 ? null : i; };

/** Each gives the number, or null for a word that isn't known. */
export const langNo = (word) => { const w = plain(word); return at(LANGS, Object.hasOwn(ALSO, w) ? ALSO[w] : w); };
export const verdictNo = (word) => at(VERDICTS, plain(word).replace(/-exceeded$/, ''));
export const kindNo = (word) => at(KINDS, word);
export const groupNo = (word) => at(GROUPS, word);
export const levelId = (word) => { const w = plain(word); return LEVELS.includes(w) ? w : null; };
/** The languages in a number with one bit for each. */
export const langsIn = (bits) => LANGS.filter((_, i) => Math.floor(bits / 2 ** i) % 2 === 1);
export const withLang = (bits, no) => (Math.floor(bits / 2 ** no) % 2 === 1 ? bits : bits + 2 ** no);
export const bothLangs = (a, b) => langsIn(b).reduce((bits, l) => withLang(bits, LANGS.indexOf(l)), a);
