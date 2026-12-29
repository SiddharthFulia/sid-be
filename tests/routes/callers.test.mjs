// Every address the website and the GPU worker ask for must have a route here.
// Reads their source code, so it needs the two folders: next to this one, or
// named in PORTFOLIO_DIR and GPU_WORKER_DIR. Without them it is skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const beside = (name) => fileURLToPath(new URL(`../../../${name}`, import.meta.url));
const site = path.resolve(process.env.PORTFOLIO_DIR || beside('portfolio'));
const worker = path.resolve(process.env.GPU_WORKER_DIR || beside('local-gpu-worker'));

await import('../ownFolder.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: routes } = await import('../../routes/index.js');

const parts = (p) => p.split('/').filter(Boolean);
const known = [];
(function walk(router, start) {
  for (const layer of router.stack) {
    if (layer.route) known.push(...[layer.route.path].flat().map((p) => [...start, ...parts(p)]));
    else if (layer.handle.stack) walk(layer.handle, [...start, ...['swarm', 'editor', 'toolbox'].filter((name) => layer.match(`/${name}`) && !layer.match('/other'))]);
  }
})(routes, []);

// An address may also be the start of a route: the caller adds the id behind it.
const answered = (address) => {
  const asked = parts(address);
  return known.some((route) => asked.every((part, i) => {
    const rest = route.findIndex((r) => r.includes('*'));
    if (rest >= 0 && i >= rest) return true;
    if (route[i] === undefined) return false;
    return route[i].startsWith(':') || new RegExp(`^${part.replaceAll('.', '\\.').replaceAll('ID', '.*')}$`).test(route[i]);
  }));
};

const files = (dir, ending) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
  const full = path.join(dir, f.name);
  if (f.isDirectory()) return /^(node_modules|venv|ComfyUI|third-party|tests|backup-.*|\..*)$/.test(f.name) ? [] : files(full, ending);
  return ending.test(f.name) ? [full] : [];
});

// `/api/chess/games/${encodeURIComponent(id)}?x=1` becomes /chess/games/ID
function addresses(source, fill) {
  let text = source;
  for (let before; before !== text;) { before = text; text = text.replace(fill, 'ID'); }
  return [...text.matchAll(/(?<=['"`]|ID)\/api\/([\w\-/.]+)/g)].map((m) => m[1].replace(/[/.]+$/, ''));
}

test('the website asks only for addresses that exist', { skip: !fs.existsSync(path.join(site, 'src/api/endpoints.js')) && 'no portfolio folder' }, async () => {
  const { ENDPOINTS } = await import(pathToFileURL(path.join(site, 'src/api/endpoints.js')).href);
  const asked = new Set();
  for (const file of files(path.join(site, 'src'), /\.jsx?$/)) {
    const source = fs.readFileSync(file, 'utf8').replace(/^\s*(\/\/|\*).*$/gm, '')
      .replace(/\$\{ENDPOINTS\.(\w+)\}/g, (_, name) => ENDPOINTS[name] ?? `/api/missing/${name}`)
      .replace(/^(.*?)\bosintGet\((['"`])\//gm, '$1osintGet($2/api/osint/');
    for (const a of addresses(source, /\$\{[^{}]*\}/g)) asked.add(a);
  }
  assert.ok(asked.size > 120, `only ${asked.size} addresses found, the search is broken`);
  assert.deepEqual([...asked].filter((a) => !answered(a)).sort(), []);
});

test('the GPU worker asks only for addresses that exist', { skip: !fs.existsSync(path.join(worker, 'worker.py')) && 'no worker folder' }, () => {
  const asked = new Set();
  for (const file of files(worker, /\.(py|ps1|bat)$/)) {
    for (const a of addresses(fs.readFileSync(file, 'utf8').replace(/^\s*(#|::).*$/gm, ''), /\{[^{}\n]*\}/g)) asked.add(a);
  }
  assert.ok(asked.size > 20, `only ${asked.size} addresses found, the search is broken`);
  assert.deepEqual([...asked].filter((a) => !answered(a)).sort(), []);
});
