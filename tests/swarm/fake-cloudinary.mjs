// Stands in for `cloudinary`: accepts any upload and returns a fixed address.
const result = { secure_url: 'https://res.cloudinary.com/test/image/upload/v1/pic.png', url: 'https://res.cloudinary.com/test/image/upload/v1/pic.png', public_id: 'pic', bytes: 10, width: 1, height: 1, format: 'png' };
export const v2 = {
  config: () => ({}),
  uploader: {
    upload: async () => result,
    upload_stream: (_opts, cb) => ({ end: () => setTimeout(() => cb(null, result), 5), on() {}, once() {}, emit() {}, write() { return true; } }),
  },
  api: {}, search: {}, url: () => result.url,
};
export default { v2 };
