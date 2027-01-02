// One line for every program of mistakes.mjs: ANSWER { name, … }. What a program printed is cut, the rest is as the page gets it.
import fs from 'node:fs';
import { MISTAKES } from './mistakes.mjs';

const said = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const cut = (text) => (text?.length > 2000 ? `${text.slice(0, 1500)}${text.slice(-60)}` : text);
for (const name of Object.keys(MISTAKES)) {
  const { tests = [], ...rest } = said[name] ?? {};
  console.log(`ANSWER ${JSON.stringify({ name, ...rest, tests: tests.map((t) => ({ ...t, output: cut(t.output) })) })}`);
}
