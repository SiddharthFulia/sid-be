// The Run button of the lessons at /algorithms. A program runs on our own judge (services/judge), in the same line and
// the same closed room as everybody's. While that isn't set up, and for a language it doesn't have, a public sandbox is asked.
//
// POST /api/code/run  { language, code, stdin?, own? }   (JSON, at most 64 KB)
//   200 { status: true, data: { stdout, stderr, exit_code, compile_output,
//         problems, ended, note, runtime_ms, language, version, truncated, cached, limits } }
//       exit_code: 0 it ran · 1 it did not compile, or stopped with an error · null it ran and wrote to stderr
//       compile_output: what a compiler said that gave up, and stderr is empty then
//       problems: [{ line, column, kind: 'error' | 'warning', message }], at most 20
//       ended: ok · compile · error · slow · loud · broken, and note, a sentence about it that
//       also stands at the end of stderr or compile_output
//       The texts are cleaned: no names or folders of the place where it ran. services/codeRun/runErrors.js
//       own: { file?, offset?, lines? } when the visitor's code is only a part of the program
//   400, 413, 415  something about the request, said in `message`
//   429  too many runs, or a line that is too long. 502 it could not be run, 503 the sandbox is left alone for a while
//       { status: false, message, code, retryAfterMs?, data }
//
// Languages, and limits and pauses of the sandbox: services/codeRun/config.js. Limits of our own judge: services/judge/config.js.
// An answer comes within 25 seconds.

import { Router } from 'express';
import { postCodeRun } from '../../controllers/codeRun/index.js';

const router = Router();

router.post('/code/run', postCodeRun);

export default router;
