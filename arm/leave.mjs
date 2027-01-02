// The situation of tests/codeRun/own.test.mjs "whoever leaves the page leaves the line", many times: two long ones, then a small one. Who gets a place?
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.cwd(), rounds = Number(process.argv[2] ?? 15), T = (f) => import(pathToFileURL(path.join(root, 'tests', f)).href);
await T('ownFolder.mjs'); const { SLUG, straw } = await T('judge/code.mjs'), { startStack } = await T('judge/stack.mjs');
const stack = await startStack(), nobody = () => stack.until('all over', () => !stack.ask("SELECT 1 FROM runs WHERE status IN ('queued','running')").length); let n = 0, before = 0;
const small = async (ip) => { const r = await fetch(`http://127.0.0.1:${stack.port}/api/code/run`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip }, body: JSON.stringify({ language: 'python', code: `print("${++n} ${process.pid}")` }) }); await r.json(); return r.status; };
for (let k = 0; k < rounds; k++) {
  for (let i = 0; i < 4; i++) await small(`198.18.9.${k + 1}`);
  const t0 = performance.now(), took = [];
  for (let i = 0; i < 2; i++) { const a = performance.now(); await stack.person().post({ lang: 'js', slug: SLUG, kind: 'run', code: straw(250) }); took.push((performance.now() - a).toFixed(1)); }
  const sent = performance.now() - t0, http = await small(`198.18.8.${k + 1}`), ms = performance.now() - t0;
  await nobody();
  const rows = stack.ask('SELECT kind, guess, queuedAt, startedAt, finishedAt FROM runs ORDER BY queuedAt DESC LIMIT 3').sort((a, b) => a.queuedAt - b.queuedAt), zero = rows[0].queuedAt;
  const it = rows.find((r) => r.kind === 'program'), first = rows.filter((r) => r.kind !== 'program' && r.startedAt > it.startedAt).length > 0; if (first) before++;
  console.log(`${first ? 'BEFORE' : 'behind'} posts ${took.join('+')}, sent at ${sent.toFixed(1)}, answer ${http} at ${ms.toFixed(0)} |`, rows.map((r) => `${r.kind} ${r.guess}: in ${r.queuedAt - zero}, began ${r.startedAt - zero}, over ${r.finishedAt - zero}`).join(' | '));
}
console.log(`the small one went before a long one ${before} times of ${rounds}`);
await stack.close(); process.exit();
