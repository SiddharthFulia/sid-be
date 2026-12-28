// Runs code in a public sandbox (Piston), never on this server.

import { RUN } from '../config.js';

const LANGUAGES = ['python', 'javascript', 'typescript', 'bash', 'c', 'cpp', 'java', 'rust', 'go'];
let last = 0;   // the public instance asks for at most five requests a second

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
      const wait = last + 250 - Date.now();
      last = Math.max(Date.now(), last + 250);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      const res = await fetch('https://emkc.org/api/v1/piston/execute', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ language: lang, source: String(code), stdin: String(stdin).slice(0, 4_000) }),
        signal: AbortSignal.any([ctx.signal, AbortSignal.timeout(20_000)]),
      });
      if (!res.ok) return { ok: false, text: `The sandbox is unavailable right now (${res.status}). Say that the code was not run.` };
      const r = await res.json();
      const out = [r.stdout?.trim() && `Output:\n${r.stdout.trim()}`, r.stderr?.trim() && `Errors:\n${r.stderr.trim()}`].filter(Boolean).join('\n\n') || '(no output)';
      return { ok: r.ran !== false && !(r.stderr?.trim() && !r.stdout?.trim()), text: out, detail: `${String(code).slice(0, 3_000)}\n\n${out.slice(0, 1_500)}` };
    },
  },
];
