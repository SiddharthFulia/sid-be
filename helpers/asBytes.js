// An answer as the bytes that go over the wire. What success() in res_helper.js makes of a large result, JSON and the
// fingerprint of it for the browser's cache, takes as long as the result is large. A thread makes both here, and the API
// only sends them. The visitor gets exactly the same.

import crypto from 'node:crypto';

/** The ETag Express makes for an answer. */
export const etagOf = (bytes) => `W/"${bytes.length.toString(16)}-${crypto.createHash('sha1').update(bytes).digest('base64').slice(0, 27)}"`;
/** In a buffer of its own, so that a thread can hand it over. */
const own = (buf) => (buf.byteLength === buf.buffer.byteLength ? buf : Buffer.from(Uint8Array.from(buf).buffer));

/** Any value as JSON. */
export const asJson = (value) => { const bytes = own(Buffer.from(JSON.stringify(value))); return { bytes, etag: etagOf(bytes) }; };
/** What success(res, data) would send. */
export const asAnswer = (data, message = 'OK') => asJson({ status: true, message, data });
const START = '{"status":true,"message":"OK","data":';
const told = (...parts) => { const bytes = own(Buffer.concat(parts.map((p) => (typeof p === 'string' ? Buffer.from(p) : p)))); return { bytes, etag: etagOf(bytes) }; };
const fields = (o) => JSON.stringify(o).slice(1, -1);
const between = (...lists) => lists.filter((l) => l.length).flatMap((l, i) => (i ? [',', l] : [l]));
/** asAnswer({ ...before, [key]: JSON.parse(json) }), without reading `json`. */
export const withJson = (before, key, json) => told(`${START}{${[fields(before), JSON.stringify(key)].filter(Boolean).join(',')}:`, json, '}}');
/** asAnswer({ [key]: […], ...after }), from the JSON of each thing in the list. */
export const listed = (key, each, after) => told(`${START}{${JSON.stringify(key)}:[`, ...between(...each), '],', fields(after), '}}');
/** asAnswer({ ...before, ...JSON.parse(json), ...after }), without reading `json`, an object that shares no key with them. */
export const aroundJson = (before, json, after) => told(`${START}{`, ...between(fields(before), json.subarray(1, -1), fields(after)), '}}');

export function sendBytes(res, { bytes, etag }, status = 200) {
  res.status(status).set('Content-Type', 'application/json; charset=utf-8');
  if (!res.get('ETag')) res.set('ETag', etag);
  return res.send(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
}
