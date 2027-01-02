// Runs code on our own judge, in the same line and the same closed room as the programs of visitors. While that isn't set
// up, and for a language it doesn't have, in a public sandbox.

import { setTimeout as sleep } from 'node:timers/promises';
import { RUN } from '../config.js';
import { askOwn } from '../../codeRun/own.js';
import { AGENTS, RunError, askSandbox } from '../../codeRun/sandbox.js';

const LANGUAGES = ['python', 'javascript', 'typescript', 'bash', 'c', 'cpp', 'java', 'rust', 'go'];
let last = 0;   // the public instance asks for at most five requests a second
let running = 0;

/** All chats together have RUN.codePlaces places in the line of our judge, so they never hold up the people at the lessons. */
async function inLine(program, signal) {
  for (const end = Date.now() + RUN.codeWaitMs; running >= RUN.codePlaces;) {
    if (Date.now() > end) throw new RunError(429, 'SITE_BUSY', 'Several other chats are running code right now, so this was not run.', 5_000);
    await sleep(200, undefined, { signal });
  }
  running += 1;
  try { return await askOwn({ ...program, signal }); } finally { running -= 1; }
}

async function inSandbox(program, signal) {
  const wait = last + 250 - Date.now();
  last = Math.max(Date.now(), last + 250);
  if (wait > 0) await sleep(wait, undefined, { signal });
  return askSandbox({ ...program, who: AGENTS, signal });
}

export default [
  {
    name: 'run_code',
    description: 'Run a short program and get its output. Use it for calculations, data work and to check that code works. No network, no files, about 3 seconds. Print what you need.',
    parameters: { type: 'object', properties: { language: { type: 'string', enum: LANGUAGES }, code: { type: 'string' }, stdin: { type: 'string' } }, required: ['language', 'code'] },
    label: (a) => `Running ${a.language}`,
    async run({ language, code, stdin = '' }, ctx) {
      const lang = String(language).toLowerCase();
      if (!LANGUAGES.includes(lang)) return { ok: false, text: `Use one of: ${LANGUAGES.join(', ')}.` };
      if (String(code).length > 20_000) return { ok: false, text: 'The program is too long. Keep it under 20,000 characters.' };
      if (ctx.count('codeRuns') > RUN.codeRunsPerRun) return { ok: false, text: 'Code run limit for this message reached.' };
      // It counts for whoever wrote the message: for their chats, and for their address.
      const program = { language: lang, code: String(code).toWellFormed(), stdin: String(stdin).slice(0, 4_000).toWellFormed(), who: { owner: `w:${ctx.workspaceId}`, ip: ctx.ip ?? ctx.workspaceId } };
      let r;
      try { r = await inLine(program, ctx.signal) ?? await inSandbox(program, ctx.signal); } catch (err) {
        if (!(err instanceof RunError)) throw err;
        return { ok: false, text: `${err.message} Say that the code was not run.` };
      }
      const out = [r.stdout.trim() && `Output:\n${r.stdout.trim()}`, r.stderr.trim() && `Errors:\n${r.stderr.trim()}`].filter(Boolean).join('\n\n') || '(no output)';
      return { ok: r.ran && !(r.stderr.trim() && !r.stdout.trim()), text: out, detail: `${String(code).slice(0, 3_000)}\n\n${out.slice(0, 1_500)}` };
    },
  },
];
