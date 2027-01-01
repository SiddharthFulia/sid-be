// Versions for the checks of this folder to deploy: good ones and broken ones, pushed to the remote on the
// machine itself, and the steps of GitHub as they stand in .github/workflows/deploy.yml.

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { APP, H, root, sha, user } from './stand.mjs';

export const WORK = '/srv/work', GOOD = sha('HEAD', WORK);
export const edit = (file, change) => { const p = `${WORK}/${file}`, was = fs.readFileSync(p, 'utf8'), is = change(was); if (is === was) throw new Error(`nothing changed in ${file}`); fs.writeFileSync(p, is); };
const called = (name) => edit('controllers/health/index.js', (s) => s.replace("}, 'OK')", `}, '${name}')`));
/** The first thing a program does, once all its parts are loaded: in api.js or consumers/consumer.js. */
export const first = (words) => (s) => s.replace("import 'dotenv/config';", `import 'dotenv/config';\n${words}`);
/** The first thing of all: in server.js or consumers/index.js, which only load the program. PM2 calls a process that fails here online, with nothing in it. */
export const firstOfAll = (words) => (s) => s.replace('\nstart(() => import(', `\n${words}\nstart(() => import(`);
/** Pushes a version: the good one with these changes, as one commit on top of whatever was pushed before. */
export function release(name, change = () => {}) {
  user(`cd ${WORK} && git read-tree -u --reset ${GOOD} && git clean -qfd`);
  called(name); change(); root(`chown -R ubuntu:ubuntu ${WORK}`);
  const r = user(`cd ${WORK} && git add -A && git commit -qm "Version ${name}" && git push -q origin HEAD:main`); if (r.code) throw new Error(r.all);
  return sha('HEAD', WORK);
}

/** The steps of .github/workflows/deploy.yml as GitHub sends them over SSH. */
export function github() {
  const yml = fs.readFileSync(`${APP}/.github/workflows/deploy.yml`, 'utf8').replaceAll('${{ github.ref_name }}', 'main').split('\n');
  const from = yml.findIndex((l) => /^\s*script: \|/.test(l)), deep = /^\s*/.exec(yml[from + 1])[0].length, lines = [];
  for (const l of yml.slice(from + 1)) { if (l.trim() && /^\s*/.exec(l)[0].length < deep) break; lines.push(l.slice(deep)); }
  return lines.join('\n');
}
export function deployOfGithub(script = github()) {
  fs.writeFileSync('/tmp/github.sh', script); fs.chmodSync('/tmp/github.sh', 0o644);
  const from = Date.now(), child = spawn('sudo', ['-H', '-u', 'ubuntu', 'env', '-i', `HOME=${H}`, 'USER=ubuntu', 'SHELL=/bin/bash', 'LANG=C.UTF-8', 'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin', 'bash', '/tmp/github.sh'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
  return { out: () => out, ends: new Promise((done) => { child.on('close', (code) => done({ code, out, took: Date.now() - from })); }) };
}
