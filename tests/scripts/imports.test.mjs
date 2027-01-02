// Does every import lead to a file, and does anybody need every file? Reads the source only, starts nothing.
// An import of a file that is not there ends the whole server at its start, or much later when it stands in an import().
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const CODE = ['server.js', 'api.js', 'app.js', 'master_cron_server.js', 'consumers', 'controllers', 'crons', 'db', 'helpers', 'middlewares', 'routes', 'scripts', 'services', 'workers'];
/** What is started or read by its name: the programs of ecosystem.config.cjs, every job in crons/, and what a person starts. */
const STARTS = [/^server\.js$/, /^consumers\/index\.js$/, /^workers\//, /^crons\//, /^scripts\//, /^db\/indexes\/apply-indexes\.js$/];
/** Folders that are read by file name, and by whom. */
const BY_NAME = { 'services/judge/': 'services/judge reads its copy of the questions and its room by name', 'services/ml/shared/': 'the copy of src/ml of the website, services/ml loads the models by name', 'services/rooms/shared/': 'the copy for the website' };
/** Imports that lead nowhere on purpose. */
const KNOWN = { 'tests/load/ends.mjs ../../services/player/hash.js': 'measures hashing in threads, which the server does not do today' };

const walk = (at) => (fs.statSync(at).isDirectory() ? fs.readdirSync(at).filter((n) => n !== 'node_modules').flatMap((n) => walk(`${at}/${n}`)) : [at]);
const isCode = (f) => /\.m?js$/.test(f), isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();
const withoutComments = (text) => text.replace(/^\s*\/\*[\s\S]*?\*\//gm, (m) => m.replace(/[^\n]/g, '')).replace(/^\s*\/\/.*$/gm, '');

/** The files that `text`, which stands in `file`, asks for. Side() takes its path as seen from workers/side.js. */
function asked(file, text) {
  const dir = path.posix.dirname(file), code = withoutComments(text), out = [];
  for (const [, name] of code.matchAll(/^\s*(?:import\s*|(?:import|export)\b[^'"`;]*?\bfrom\s*)['"](\.{1,2}\/[^'"]+)['"]/gm)) out.push([name, path.posix.join(dir, name)]);
  for (const [, name] of code.matchAll(/\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) out.push([name, path.posix.join(dir, name)]);
  for (const [, name] of code.matchAll(/\bnew URL\(\s*['"](\.{1,2}\/[^'"]+\.m?js)['"],\s*import\.meta\.url\)/g)) out.push([name, path.posix.join(dir, name)]);
  for (const [, name] of code.matchAll(/\bnew Side\(\s*['"](\.{1,2}\/[^'"]+)['"]/g)) out.push([name, path.posix.join('workers', name)]);
  return out.map(([name, at]) => [name, at.replace(/\?.*$/, '')]);
}

const all = CODE.flatMap(walk).filter(isCode), tests = walk('tests').filter(isCode);
const links = new Map([...all, ...tests].map((f) => [f, asked(f, fs.readFileSync(f, 'utf8'))]));

test('every import leads to a file', () => {
  const nowhere = [...links].flatMap(([f, list]) => list.filter(([name, at]) => !isFile(at) && !KNOWN[`${f} ${name}`]).map(([name]) => `${f} asks for ${name}`));
  assert.equal(nowhere.join('\n'), '');
  assert.ok([...links.values()].flat().length > 1500, 'the imports are written in another way now');
});

test('somebody needs every file', () => {
  const seen = new Set(), open = all.filter((f) => STARTS.some((s) => s.test(f)));
  while (open.length) { const f = open.pop(); if (!seen.has(f)) { seen.add(f); for (const [, at] of links.get(f) ?? []) open.push(at); } }
  const alone = all.filter((f) => !seen.has(f) && !Object.keys(BY_NAME).some((folder) => f.startsWith(folder)));
  assert.equal(alone.join('\n'), '', 'remove these, or import them where they are needed');
});
