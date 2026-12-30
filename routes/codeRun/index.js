// The Run button of the lessons at /algorithms.
//
// POST /api/code/run  { language, code, stdin? }   (JSON, at most 64 KB)
//   200 { status: true, data: { stdout, stderr, exit_code, compile_output,
//         runtime_ms, language, version, truncated, cached, limits } }
//       exit_code: 0 it ran · 1 it did not compile · null it ran and wrote to stderr
//   400, 413, 415  something about the request, said in `message`
//   429  too many runs, 502 the sandbox failed, 503 it is left alone for a while
//       { status: false, message, code, retryAfterMs?, data }
//
// Languages, limits and pauses: services/codeRun/config.js.

import { Router } from 'express';
import { postCodeRun } from '../../controllers/codeRun/index.js';

const router = Router();

router.post('/code/run', postCodeRun);

export default router;
