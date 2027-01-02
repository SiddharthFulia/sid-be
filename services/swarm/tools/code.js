// Runs code on our own judge (services/judge), in the same line and the same closed room as the programs of visitors.

import { setTimeout as sleep } from 'node:timers/promises';
import { RUN } from '../config.js';
import { ask, offered } from '../../judge/ask.js';
import { LIMITS, PRESS } from '../../judge/config.js';
import { JudgeError } from '../../judge/errors.js';

// What the model calls it → what the judge calls it
const LANGUAGES = { python: 'python', javascript: 'js', typescript: 'ts', c: 'c', cpp: 'cpp', java: 'java', rust: 'rust', go: 'go', csharp: 'csharp', kotlin: 'kotlin' };
const NAMES = Object.keys(LANGUAGES), TIME = 3000, MEMORY = PRESS.memoryMb.usual;
const no = (text) => ({ ok: false, text: `${text} Say that the code was not run.` });
let running = 0;

/** All chats together have RUN.codePlaces places in the line, so they never hold up the people at the problems and the lessons. */
async function inLine(who, order, signal) {
  for (const end = Date.now() + RUN.codeWaitMs; running >= RUN.codePlaces;) {
    if (Date.now() > end) throw new JudgeError(429, 'AT_ONCE', 'Several other chats are running code right now.');
    await sleep(200, undefined, { signal });
  }
  running += 1;
  try { return await ask(who, order, { waitMs: RUN.codeMs, signal }); } finally { running -= 1; }
}

const ENDS = { slow: `It was not done after ${TIME / 1000} seconds, so it was stopped.`, memory: `It needed more than ${MEMORY} MB of memory, so it was stopped.`, loud: `It printed more than ${PRESS.printBytes / 1024} KB, so it was stopped.` };
const block = (head, text) => text?.trim() && `${head}:\n${text.trim()}`;

/** What the model reads: what the program printed, and how it ended when that wasn't well. */
function told({ verdict, error, tests: [{ status, output, stderr, fault } = {}] }) {
  if (verdict === 'compile') return { ok: false, text: `It does not compile:\n${error}` };
  const bad = status === 'unknown' ? null : fault?.text ?? ENDS[status] ?? (!stderr?.trim() && `It ended with the code ${fault?.code ?? 1}.`);
  return { ok: status === 'unknown', text: [block('Output', output), block('Errors', stderr), bad].filter(Boolean).join('\n\n') || '(no output)' };
}

export default [
  {
    name: 'run_code',
    description: 'Run a short program and get its output. Use it for calculations, data work and to check that code works. No network, no files, about 3 seconds. Print what you need.',
    parameters: { type: 'object', properties: { language: { type: 'string', enum: NAMES }, code: { type: 'string' }, stdin: { type: 'string' } }, required: ['language', 'code'] },
    label: (a) => `Running ${a.language}`,
    async run({ language, code, stdin = '' }, ctx) {
      const name = String(language).toLowerCase(), text = String(code).toWellFormed(), here = NAMES.filter((n) => offered(LANGUAGES[n]));
      if (!NAMES.includes(name)) return { ok: false, text: `Use one of: ${NAMES.join(', ')}.` };
      if (!here.includes(name)) return no(here.length ? `This server can't run ${name}, only ${here.join(', ')}.` : 'This server can\'t run programs right now.');
      if (Buffer.byteLength(text) > LIMITS.codeBytes) return { ok: false, text: `The program is too long. Keep it under ${LIMITS.codeBytes / 1024} KB.` };
      if (ctx.count('codeRuns') > RUN.codeRunsPerRun) return { ok: false, text: 'Code run limit for this message reached.' };
      // It counts for whoever wrote the message: for their chats, and for their address.
      const owner = `w:${ctx.workspaceId}`, who = { owner, ip: ctx.ip ?? ctx.workspaceId, signedIn: false, owners: new Set([owner]) };
      try {
        const { ok, text: out } = told(await inLine(who, { lang: LANGUAGES[name], code: text, tests: [{ input: String(stdin).slice(0, 4_000).toWellFormed() }], time: TIME, memory: MEMORY }, ctx.signal));
        return { ok, text: out, detail: `${text.slice(0, 3_000)}\n\n${out.slice(0, 1_500)}` };
      } catch (err) {
        if (err instanceof JudgeError) return no(err.message);
        throw err;
      }
    },
  },
];
