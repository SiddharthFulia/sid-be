// Solutions for the tests, good and bad ones. The problem is a small one: which number from 0 to n is missing?
import { withoutMarks } from '../../services/judge/shared/code/languages.js';

export const SLUG = 'missing-number-from-zero-to-n';
const { default: problem } = await import(`../../services/judge/shared/problems/arrays/${SLUG}.js`);
export const { name: NAME, takes } = problem.call;
const [ARG] = Object.keys(takes), snake = (w) => w.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const js = (body) => `function ${NAME}(${ARG}) {\n  ${body}\n}`, py = (body) => `def ${snake(NAME)}(${snake(ARG)}):\n    ${body}`;

export const GOOD = withoutMarks(problem.approaches.at(-1).code.js).text;
export const GOOD_PY = py(`n = len(${snake(ARG)})\n    return n * (n + 1) // 2 - sum(${snake(ARG)})`);
export const GOOD_CPP = `#include <vector>\nusing namespace std;\n\nint ${NAME}(const vector<int>& ${ARG}) {\n  long long n = ${ARG}.size(), left = n * (n + 1) / 2;\n  for (int one : ${ARG}) left -= one;\n  return left;\n}`;
export const GOOD_JAVA = `class Solution {\n  static int ${NAME}(int[] ${ARG}) {\n    long n = ${ARG}.length, left = n * (n + 1) / 2;\n    for (int one : ${ARG}) left -= one;\n    return (int) left;\n  }\n}`;
export const GOOD_TS = `function ${NAME}(${ARG}: number[]): number {\n  const n = ${ARG}.length;\n  return n * (n + 1) / 2 - ${ARG}.reduce((a, b) => a + b, 0);\n}`;
export const WRONG = js('return -5');
export const ENDLESS = js('for (;;) {}');
export const ENDLESS_PY = py('while True: pass');
/** Right until there are more than fifty numbers, then it does what it is told. */
export const untilMany = (what) => js(`if (${ARG}.length > 50) { ${what} }\n  const n = ${ARG}.length; return n * (n + 1) / 2 - ${ARG}.reduce((a, b) => a + b, 0)`);
export const LOUD = js("for (;;) console.log('again and again. '.repeat(100))");
export const CHATTY = js(`console.log('hello', ${ARG}.length); const n = ${ARG}.length; return n * (n + 1) / 2 - ${ARG}.reduce((a, b) => a + b, 0)`);
export const TYPO = js('return (1');
export const TYPO_PY = `def ${snake(NAME)}(x)\n    return 1`;
export const DEEP = js(`return ${NAME}(${ARG}) + 1`);
/** Right, but it works for so many ms in every test. */
export const late = (ms) => GOOD.replace('{', `{ for (const end = Date.now() + ${ms}; Date.now() < end;);`);
/** Its answer can be read, but not be written down again. */
export const ABYSS = js("JSON.stringify = () => '['.repeat(200000) + ']'.repeat(200000); return 1");
/** Good, but never the same text twice, so no old result answers it. */
let nth = 0;
export const fresh = (code = GOOD) => `${code}\n// ${++nth}-${process.pid}-${Date.now()}`;
/** Not run at all: the stand-in room answers in its place, right, and after so many ms (room.mjs). */
export const straw = (ms = 0, how = '') => fresh(`${GOOD}\n// straw ${ms} ${how}`);
export { ARG, problem };
