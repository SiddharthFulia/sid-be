// The models and sample sets that can run here: the files in shared/, which are those of the website.
// A slug is only ever looked up in the list of shared.json, so no name that was sent becomes a path.

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { TEST_MODELS } from './config.js';

const SHARED = fileURLToPath(new URL('./shared/', import.meta.url));
const read = () => { try { return JSON.parse(fs.readFileSync(path.join(SHARED, 'shared.json'), 'utf8')).models; } catch { return []; } };
const places = new Map(read().map((slug) => [slug, path.join(SHARED, 'models', slug, 'model.js')]));
if (TEST_MODELS) for (const slug of fs.readdirSync(TEST_MODELS)) { const file = path.join(TEST_MODELS, slug, 'model.js'); if (fs.existsSync(file)) places.set(slug, file); }

export const SLUGS = [...places.keys()];
const loaded = new Map();
/** The model with this name, or null. */
export async function modelOf(slug) {
  if (typeof slug !== 'string' || !places.has(slug)) return null;
  if (!loaded.has(slug)) loaded.set(slug, import(pathToFileURL(places.get(slug)).href).then((m) => m.default));
  return loaded.get(slug);
}
/** Where its file lies, for the child process. */
export const fileOf = (slug) => places.get(slug);
/** Does this model run there? */
export const runsIn = (model, where) => (model.where ?? ['browser', 'server']).includes(where);

let sample = null;
/** data/server.js of the website: SETS, makeSet, prepare. Loaded when somebody asks for the first time. */
export const samples = () => (sample ??= import('./shared/data/server.js'));
export async function setOf(id) { return (await samples()).SETS.find((s) => s.id === id) ?? null; }
/** The fewest rows a made set can have. */
export async function leastOf(id) { return (await import('./shared/data/index.js')).sets.find((s) => s.id === id)?.rowsFrom ?? 1; }
/** core/run.js: cleanParams, problemWith, runModel. */
let engine = null;
export const core = () => (engine ??= import('./shared/core/run.js'));
/** core/stream.js: planOf, runStream, piecesFrom. */
let inPieces = null;
export const pieces = () => (inPieces ??= import('./shared/core/stream.js'));
