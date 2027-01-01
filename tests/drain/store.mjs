// Stands in for `cloudinary`: every upload is written down, so one that is made twice shows.
import { Writable } from 'node:stream';

const keep = async (bytes, options = {}) => {
  globalThis.wentOut('upload', { id: options.public_id ?? null, bytes });
  await globalThis.held('upload');
  const url = `https://res.cloudinary.com/test/${options.public_id ?? `made-${bytes}`}.mp4`;
  return { secure_url: url, url, public_id: options.public_id ?? 'made', bytes };
};
export const v2 = {
  config: () => ({}),
  uploader: {
    upload: (file, options) => keep(String(file).length, options),
    upload_stream(options, done) {
      let bytes = 0;
      return new Writable({ write(d, _e, next) { bytes += d.length; next(); }, final(next) { next(); keep(bytes, options).then((r) => done(null, r), done); } });
    },
    destroy: async () => ({ result: 'ok' }),
  },
  api: { resource: async () => { throw Object.assign(new Error('not found'), { http_code: 404 }); }, resources: async () => ({ resources: [] }) },
  url: (id) => `https://res.cloudinary.com/test/${id}`,
};
export default { v2 };
