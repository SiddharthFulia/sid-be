// Stands in for `cloudinary`: the bytes go to outside.mjs, which keeps them and gives an address.
import { PassThrough } from 'node:stream';

const send = async (body, options) => {
  const res = await globalThis.outsideFetch(`https://api.cloudinary.com/upload?kind=${options.resource_type || 'image'}&id=${encodeURIComponent(options.public_id || '')}&folder=${encodeURIComponent(options.folder || '')}`, { method: 'POST', body });
  if (!res.ok) throw new Error(`upload ${res.status}`);
  return res.json();
};
const bytesOf = (from) => (/^data:/.test(from) ? Buffer.from(from.slice(from.indexOf(',') + 1), 'base64') : Buffer.from(from));
export const v2 = {
  config: () => ({}),
  uploader: {
    upload: async (from, options = {}) => send(bytesOf(String(from)), options),
    upload_stream(options, done) {
      const pipe = new PassThrough(), parts = [];
      pipe.on('data', (d) => parts.push(d)).on('end', () => send(Buffer.concat(parts), options || {}).then((r) => done(null, r), (err) => done(err)));
      return pipe;
    },
    destroy: async (id) => { await globalThis.outsideFetch(`https://api.cloudinary.com/destroy?id=${encodeURIComponent(id)}`, { method: 'POST' }); return { result: 'ok' }; },
  },
  api: { resource: async () => { throw Object.assign(new Error('not found'), { http_code: 404 }); }, resources: async () => ({ resources: [] }), usage: async () => ({}), delete_resources: async () => ({ deleted: {} }) },
  search: { expression() { return this; }, sort_by() { return this; }, max_results() { return this; }, with_field() { return this; }, next_cursor() { return this; }, execute: async () => ({ resources: [], total_count: 0 }) },
  url: (id) => `https://res.cloudinary.com/test/${id}`,
};
export default { v2 };
