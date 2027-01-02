// Starts scripts/care.sh and reads what it says. Everything that is done to the server is done there;
// this hands over words that were checked (input.js) and the few variables the script needs. None of
// .env goes along: PM2 would keep it in every program for ever.

import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apart } from '../../helpers/apart.js';

// The made-up server of the tests, by the same rule as in the script: on the real one the folder three
// levels above the app is `/`, which has no such file.
const isTest = () => { const top = path.resolve(process.cwd(), '../../..'); return path.dirname(top) !== top && fs.existsSync(path.join(top, '.care-test')); };

export const supported = () => process.platform === 'linux' || isTest();
export const WHY_NOT = 'This works on the server only. Here the site runs on a computer that is not Linux.';

const FOR_TESTS = ['SYSTEMROOT', 'TEMP', 'TMP', 'MSYS', 'MSYS2_ARG_CONV_EXCL'];
function surroundings() {
  const names = ['PATH', 'LANG', 'PM2_HOME', ...(isTest() ? FOR_TESTS : [])];
  return { HOME: os.homedir(), ...Object.fromEntries(names.filter((n) => process.env[n]).map((n) => [n, process.env[n]])) };
}

/** What the script says, as JSON. `codes`: the ends that are an answer and not a fault. `before`: a command that starts it. */
export const ask = (args, { codes = [0], timeout = 60_000, before = [] } = {}) => apart().then(() => new Promise((done, fail) => {
  const test = isTest(), bash = test ? process.env.CARE_BASH || 'bash' : '/bin/bash';
  const [first, ...more] = [...before, bash, 'scripts/care.sh', ...args];
  execFile(first, more, { env: surroundings(), timeout: test ? timeout * 4 : timeout, maxBuffer: 4 * 1024 * 1024, windowsHide: true, encoding: 'utf8' }, (err, out, words) => {
    const code = err ? err.code : 0;
    if (!codes.includes(code)) { fail(new Error(`care.sh ${args[0]} ended with ${code ?? err?.signal}: ${String(words).trim().slice(0, 200)}`)); return; }
    try { done(JSON.parse(out)); } catch { fail(new Error(`care.sh ${args[0]} said no JSON`)); }
  }).stdin?.end();
}));
