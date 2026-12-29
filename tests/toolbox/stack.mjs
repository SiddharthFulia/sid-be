// The editor's test stack (an API and a worker process on an empty folder) with
// visitors of the Tools section.

import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { startStack as startEditor, errorOf, kill, quit, sleep } from '../editor/stack.mjs';

export { errorOf, kill, quit, sleep };

const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const newKey = () => [...randomBytes(32)].map((b) => LETTERS[b % 32]).join('');

export async function startStack(settings) {
  const S = await startEditor(settings);
  S.box = `${S.root}/api/toolbox`;
  S.files = (id) => { try { return fs.readdirSync(path.join(S.cwd, 'data', 'toolbox', id)).sort(); } catch { return null; } };
  S.job = (id) => S.db.prepare('SELECT * FROM toolbox_jobs WHERE jobId = ?').get(id);

  // Every visitor gets a new key and address, so tests don't share limits.
  let people = 0;
  S.visitor = ({ key = newKey(), ip = `198.18.${Math.floor(++people / 250)}.${(people % 250) + 1}` } = {}) => {
    const me = { key, ip };
    me.fetch = (method, url, body, headers) => fetch(S.box + url, { method, headers: { 'x-toolbox-key': key, 'x-real-ip': ip, ...headers }, body, ...(body && !Buffer.isBuffer(body) && typeof body !== 'string' ? { duplex: 'half' } : {}) });
    me.call = async (method, url, body, headers) => {
      const raw = body === undefined || Buffer.isBuffer(body) || typeof body?.pipe === 'function';
      const res = await me.fetch(method, url, raw ? body : JSON.stringify(body), { ...(raw ? {} : { 'content-type': 'application/json' }), ...headers });
      const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = { text }; }
      return { ...json, http: res.status, headers: res.headers };
    };
    me.send = (file, kind, options = {}, name = Buffer.isBuffer(file) ? 'clip.mp4' : path.basename(file), headers = {}) => me.call('POST', `/jobs?${new URLSearchParams({ kind, name, options: JSON.stringify(options) })}`, Buffer.isBuffer(file) ? file : fs.readFileSync(file), headers);
    /** Follows a job to its end. It has to be there all the time. */
    me.ended = async (id, seen = () => {}) => {
      for (const end = Date.now() + 120_000; ;) {
        const r = await me.call('GET', `/jobs/${id}`); if (!r.data) throw new Error(`job ${id}: ${r.http} ${r.code}`);
        seen(r.data.job); if (['done', 'failed'].includes(r.data.job.status)) return r.data.job;
        if (Date.now() > end) throw new Error(`job ${id} is still ${r.data.job.status}`);
        await sleep(210);         // stays below the calls a minute that a visitor has
      }
    };
    /** A whole job: the finished job, or the refusal. */
    me.run = async (...given) => { const r = await me.send(...given); return r.data ? me.ended(r.data.job.id) : r; };
    me.save = async (job, file) => { fs.writeFileSync(file, Buffer.from(await (await fetch(S.root + job.url)).arrayBuffer())); return file; };
    return me;
  };
  return S;
}
