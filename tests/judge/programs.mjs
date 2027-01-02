// Whole programs with the real compilers, in the real room:
//
//   bash scripts/judge-setup.sh install small go127 && node tests/judge/programs.mjs [examples.json] [answers.json]
//
// It presses Run for every program of mistakes.mjs and looks at what came of it. examples.json: more programs that have to end
// well, [{ name, lang, code, out? }], like those of the lessons. answers.json: where the results are written.

import fs from 'node:fs';
import { MISTAKES, wrongWith } from './mistakes.mjs';
import { startStack } from './stack.mjs';

const [examples, answers] = process.argv.slice(2);
const real = { JUDGE_TEST_ROOM: '', JUDGE_SLOTS: '', JUDGE_FREE_MB: '', JUDGE_OTHERS_BUSY: '', JUDGE_API_LAG_MS: '', JUDGE_FENCE_MS: '', JUDGE_START_MS: '', JUDGE_BEAT_MS: '' };
for (const key of ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS', 'USER', 'LOGNAME']) if (process.env[key]) real[key] = process.env[key];
const all = [
  ...Object.entries(MISTAKES).map(([name, [lang, code, { stdin, ...want }]]) => ({ name, lang, code, stdin, want })),
  ...(examples ? JSON.parse(fs.readFileSync(examples, 'utf8')) : []).map(({ name, lang, code, out }) => ({ name: `${lang}: ${name}`, lang, code, want: { ended: 'ok', out } })),
];

const stack = await startStack({ env: real }), said = {}, bad = [], took = {};
try {
  const { languages } = (await stack.person().call('GET', '/languages')).data;
  console.log(`languages here: ${languages.filter((l) => l.ready).map((l) => l.id).join(' ')}`);
  for (const { name, lang, code, stdin = '', want } of all) {
    const from = Date.now(), me = stack.person(), { http, message, data } = await me.call('POST', '/runs', { lang, code, tests: [{ input: stdin }], time: 3000, memory: 256 });
    const last = http === 202 ? (await me.watch(data.id)).findLast((e) => e.type === 'done' || e.type === 'failed') : { type: 'failed', message }, wrong = last.type === 'done' ? wrongWith(last, want) : last.message;
    (took[lang] ??= []).push(Date.now() - from);
    { const { seq, ...result } = last; said[name] = result; }
    if (wrong) { bad.push(name); console.log(`\nnot right  ${name}: ${wrong}\n${JSON.stringify(last, null, 1).slice(0, 3000)}`); }
  }
  for (const [lang, list] of Object.entries(took)) { list.sort((a, b) => a - b); console.log(`${lang}: ${list.length} programs, ${list[list.length >> 1]} ms in the middle, ${list.at(-1)} at most, from the press to the result`); }
  console.log(`\n${all.length - bad.length} of ${all.length} are right${bad.length ? `. Not right: ${bad.join(' · ')}` : ''}`);
  if (answers) fs.writeFileSync(answers, JSON.stringify(said, null, 1));
} finally { await stack.close(); }
process.exit(bad.length ? 1 : 0);
