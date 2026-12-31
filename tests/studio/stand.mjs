// The lanes that make sound, portraits, films and pictures, on an empty folder. Import
// this first. Cloudinary is invented; the GPU worker is the test itself.

import '../ownFolder.mjs';
import { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import express from 'express';
import { v2 as cloudinary } from 'cloudinary';

Object.assign(process.env, { VAULT_JWT_SECRET: 'a test session secret', GPU_WORKER_TOKEN: 'test-worker', CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'test', CLOUDINARY_API_SECRET: 'test' });
/** What Cloudinary answers when it is asked for a finished video: { id: record }. */
export const FILMS = {};
const kept = (name) => ({ secure_url: `https://res.cloudinary.com/test/${name}`, public_id: name, bytes: 9 });
cloudinary.uploader.upload = async () => kept('photo.jpg');
cloudinary.uploader.upload_stream = (_options, done) => new Writable({ write(_chunk, _encoding, next) { next(); }, final(next) { next(); done(null, kept('voice.mp3')); } });
cloudinary.api.resource = async (id) => { const film = FILMS[id.split('/').pop()]; if (!film) throw { error: { http_code: 404 } }; return film; };

const { default: routes } = await import('../../routes/index.js');
const { signVaultToken } = await import('../../services/auth/vault.js');

export const vault = { authorization: `Bearer ${signVaultToken()}` };
export const worker = { authorization: 'Bearer test-worker' };
const STRANGERS = [{}, { authorization: 'Bearer nonsense' }, { authorization: 'Bearer ' }, { 'x-client-key': 'a'.repeat(48) }];
/** Everybody who is not the owner. The PC with the graphics card opens its orders (orders.test.mjs), and no list. */
export const NOBODY = [...STRANGERS, worker];
export { STRANGERS };
export const SOUND = 'data:audio/webm;codecs=opus;base64,AAAA', PHOTO = 'data:image/png;base64,AAAA';

let server;
before(async () => {
  const app = express();
  app.use(express.json()); app.use('/api', routes);
  await new Promise((done) => { server = app.listen(0, '127.0.0.1', done); });
});
after(() => server.close());

// Each request comes from an address of its own, so that no limit of services/limits/lanes.js is in the way.
let people = 0;
const address = () => { people += 1; return `198.18.${people >> 8}.${people & 255}`; };
export const root = () => `http://127.0.0.1:${server.address().port}/api`;
export const ask = async (method, url, headers = {}, body) => {
  const res = await fetch(`${root()}${url}`, { method, headers: { 'x-real-ip': address(), ...headers, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  return { http: res.status, ...await res.json() };
};
export const get = async (url, headers) => (await ask('GET', url, headers)).data;
/** What a visitor asks for, without any login. `who`: the key their browser sends. */
export const make = async (url, body, who = {}) => { const r = await ask('POST', url, who, body); assert.equal(r.http, 200, r.message); return r.data; };
export const picture = (who) => make('/image-enhance', { dataUrl: PHOTO, prompt: 'my own words', negativePrompt: 'no hats', engine: 'atelier', workflow: 'sdxl-polish' }, who);

/** All of it with the vault, and for everybody else the same answer with nothing in it. */
export async function forTheVault(url, sums) {
  const all = await get(url, vault);
  assert.ok(all.items.length > 0, `${url}: nothing to hide`);
  for (const headers of NOBODY) {
    const r = await ask('GET', url, headers);
    assert.equal(r.http, 200); assert.deepEqual(r.data, { ...all, items: [], ...sums }, url);
  }
}
