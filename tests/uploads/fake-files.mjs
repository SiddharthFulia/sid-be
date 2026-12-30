// Loaded before the server in fetched.test.mjs: http://files.test is a server of
// the test on this computer (FILES_PORT), and so is the YouTube service.
import http from 'node:http';

const port = process.env.FILES_PORT;
const real = http.get;
http.get = (url, options, done) => (url?.host === 'files.test' ? real({ host: '127.0.0.1', port, path: url.pathname, headers: options.headers, signal: options.signal }, done) : real(url, options, done));
const fetchReal = globalThis.realFetch;
globalThis.fetch = (url) => {
  const { host, pathname } = new URL(url);
  if (host === 'api.cobalt.tools') return Promise.resolve(Response.json({ status: 'tunnel', url: 'http://files.test/stream', filename: 'Song.mp4' }));
  return host === 'files.test' ? fetchReal(`http://127.0.0.1:${port}${pathname}`) : Promise.reject(new Error('no network in tests'));
};
