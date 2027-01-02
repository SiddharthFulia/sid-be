// The Run button with the real compilers, in the real room:
//
//   bash scripts/judge-setup.sh install small rust go127 && node tests/codeRun/real.mjs [examples.json] [answers.json]
//
// It presses Run for every program of mistakes.mjs and looks at what the page would show. examples.json: more programs that
// have to end well, [{ name, lang, code, out? }]. answers.json: where everything that was answered is written.

import fs from 'node:fs';
import { startStack } from '../judge/stack.mjs';
import { MISTAKES, wrongWith } from './mistakes.mjs';

const [examples, answers] = process.argv.slice(2);
const real = { JUDGE_TEST_ROOM: '', JUDGE_SLOTS: '', JUDGE_FREE_MB: '', JUDGE_OTHERS_BUSY: '', JUDGE_API_LAG_MS: '', JUDGE_FENCE_MS: '', JUDGE_START_MS: '', JUDGE_BEAT_MS: '' };
for (const key of ['XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS', 'USER', 'LOGNAME']) if (process.env[key]) real[key] = process.env[key];
const all = [
  ...Object.entries(MISTAKES).map(([name, [language, code, { stdin, ...want }]]) => ({ name, language, code, stdin, want })),
  ...(examples ? JSON.parse(fs.readFileSync(examples, 'utf8')) : []).map(({ name, lang, code, out }) => ({ name: `${lang}: ${name}`, language: lang, code, want: { ended: 'ok', out } })),
];

const stack = await startStack({ env: real }), said = {}, bad = [], took = {};
try {
  const { languages } = (await stack.person().call('GET', '/languages')).data;
  console.log(`languages here: ${languages.filter((l) => l.ready).map((l) => l.id).join(' ')}`);
  for (const [i, { name, language, code, stdin, want }] of all.entries()) {
    const from = Date.now(), ip = `198.18.${i >> 8}.${i & 255}`;
    const res = await fetch(`http://127.0.0.1:${stack.port}/api/code/run`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: JSON.stringify({ language, code, stdin }) });
    const { data, code: no, message } = await res.json(), wrong = res.ok ? wrongWith(data, want) : `${no}: ${message}`;
    (took[language] ??= []).push(Date.now() - from);
    said[name] = data;
    if (wrong) { bad.push(name); console.log(`\nnot right  ${name}: ${wrong}\n${JSON.stringify({ ...data, limits: undefined }, null, 1).slice(0, 3000)}`); }
  }
  for (const [language, list] of Object.entries(took)) { list.sort((a, b) => a - b); console.log(`${language}: ${list.length} programs, ${list[list.length >> 1]} ms in the middle, ${list.at(-1)} at most, from the press to the answer`); }
  console.log(`\n${all.length - bad.length} of ${all.length} are right${bad.length ? `. Not right: ${bad.join(' · ')}` : ''}`);
  if (answers) fs.writeFileSync(answers, JSON.stringify(said, null, 1));
} finally { await stack.close(); }
process.exit(bad.length ? 1 : 0);
