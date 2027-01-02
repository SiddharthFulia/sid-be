// The Run button of the lessons. Programs run on our own judge, in its closed room, and in a
// public sandbox while that isn't set up: services/codeRun. The contract is at the top of
// routes/codeRun/index.js.

import { success } from '../../helpers/res_helper.js';
import { jsonBody } from '../../helpers/jsonBody.js';
import logger from '../../helpers/logger.js';
import { refuse } from '../../helpers/refuse.js';
import { ipHash } from '../../services/swarm/workspace.js';
import { LANGUAGES, LIMITS } from '../../services/codeRun/config.js';
import { runProgram } from '../../services/codeRun/runs.js';
import { RunError } from '../../services/codeRun/sandbox.js';

const names = [...LANGUAGES.values()];
const LIST = `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
const TOO_LONG = `The code is too long. The limit is ${LIMITS.sourceBytes / 1024} KB.`;

// Mounted in app.js before the parser for the rest of the site.
// The announced size is looked at first: a parser reads to the end before it refuses.
export const readBody = [
  (req, res, next) => {
    if (req.method !== 'POST') return next();
    if (Number(req.headers['content-length']) > LIMITS.bodyBytes) return refuse(res, 413, 'TOO_LARGE', TOO_LONG);
    return req.is('application/json') ? next() : refuse(res, 415, 'VALIDATION', 'Send the program as JSON.');
  },
  ...jsonBody(LIMITS.bodyBytes, TOO_LONG),
];

// A null byte or half a character can't travel to the sandbox as text.
const UNSENDABLE = /[\0\p{Cs}]/u;

const whole = (n, from) => Number.isInteger(n) && n >= from && n <= 1_000_000;
const isPart = (own) => own !== null && typeof own === 'object' && whole(own.offset ?? 0, 0) && whole(own.lines ?? 1, 1)
  && (own.file === undefined || (typeof own.file === 'string' && /^[\w<][\w.>-]{0,39}$/.test(own.file)));

/** What is wrong with a request: [status, code, message]. Nothing the visitor sent is repeated. */
function wrongWith({ language, code, stdin, own }) {
  const bad = (message) => [400, 'VALIDATION', message];
  if (typeof language !== 'string' || typeof code !== 'string' || typeof stdin !== 'string') return bad('The language, the code and the input have to be text.');
  if (language === 'pseudo') return bad(`Pseudocode is for reading. Pick ${LIST} to run it.`);
  if (!LANGUAGES.has(language)) return bad(`This language cannot be run here. Pick ${LIST}.`);
  if (!code.trim()) return bad('There is no code to run yet.');
  if (UNSENDABLE.test(code) || UNSENDABLE.test(stdin)) return bad('The code or the input has a character in it that is not text. Remove it and run it again.');
  if (Buffer.byteLength(code) > LIMITS.sourceBytes) return [413, 'TOO_LARGE', TOO_LONG];
  if (Buffer.byteLength(stdin) > LIMITS.stdinBytes) return [413, 'TOO_LARGE', `The input is too long. The limit is ${LIMITS.stdinBytes / 1024} KB.`];
  if (own !== undefined && !isPart(own)) return bad('The place of the code in the program has to be a name and two whole numbers.');
  return null;
}

export const postCodeRun = async (req, res) => {
  const { language: asked, code, stdin, own } = req.body ?? {};
  const language = typeof asked === 'string' ? asked.toLowerCase().trim() : asked;
  const wrong = wrongWith({ language, code, stdin: stdin ?? '', own });
  if (wrong) return refuse(res, ...wrong);

  const started = Date.now(), gone = new AbortController(), ip = ipHash(req);
  res.once('close', () => gone.abort());
  try {
    const answer = await runProgram({ language, code, stdin: stdin ?? '', own: own && { file: own.file, offset: own.offset ?? 0, lines: own.lines }, who: { owner: `i:${ip}`, ip }, signal: gone.signal });
    logger.info(`CODE RUN | ${language} | ${answer.cached ? 'cache-hit' : `exit=${answer.exit_code ?? 'x'} | ${answer.runtime_ms}ms`}`);
    return success(res, answer);
  } catch (err) {
    if (gone.signal.aborted) return undefined;
    if (!(err instanceof RunError)) logger.error('Code run failed', err?.message);
    const { status, code: why, message, retryAfterMs } = err instanceof RunError ? err : new RunError(502, 'SANDBOX_BROKEN', 'The code could not be run just now. Try again in a minute.');
    // The lessons read the words from `message`; `data` keeps the shape of a result.
    return refuse(res, status, why, message, {
      ...(retryAfterMs && { retryAfterMs }),
      data: status === 429 ? null : { stdout: '', stderr: message, exit_code: null, compile_output: '', runtime_ms: Date.now() - started, cached: false, language },
    });
  }
};
