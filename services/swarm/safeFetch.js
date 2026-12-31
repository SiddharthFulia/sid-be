// Fetch a public web page on behalf of an agent. The address is checked at
// connection time, so neither a redirect nor a DNS change can point this server
// at itself, the cloud metadata service or a private network.

import fs from 'fs';
import http from 'http';
import https from 'https';
import dns from 'dns';
import net from 'net';
import zlib from 'zlib';
import { Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { NoRoom, assertRoom, holdRoom } from '../diskRoom.js';

const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 4;

const blocked = new net.BlockList();
for (const [addr, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(addr, bits, 'ipv4');
// Only global unicast (2000::/3) is reachable over IPv6, minus tunnels that can
// wrap a private IPv4 address and the documentation range.
const globalV6 = new net.BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new net.BlockList();
for (const [addr, bits] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]]) blockedV6.addSubnet(addr, bits, 'ipv6');

export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  if (net.isIPv6(ip)) return globalV6.check(ip, 'ipv6') && !blockedV6.check(ip, 'ipv6');
  return false;
}

function publicLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) return callback(new Error('That address is not a public website'));
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

export function checkUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('That is not a valid web address'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only http and https pages can be opened');
  if (url.username || url.password) throw new Error('Addresses with a login in them are not allowed');
  if (url.port && !['80', '443'].includes(url.port)) throw new Error('Only the standard web ports are allowed');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isPublicAddress(host)) throw new Error('That address is not a public website');
  return url;
}

/** For an address that is only written down here and opened later, by the graphics card
 *  at home: a name like localhost or the one of a router is refused too. */
export async function checkOutside(raw) {
  const url = checkUrl(typeof raw === 'string' ? raw.trim() : '');
  if (url.hostname === 'res.cloudinary.com' || net.isIP(url.hostname.replace(/^\[|\]$/g, ''))) return url.href;
  await new Promise((done, no) => publicLookup(url.hostname, {}, (err) => {
    if (!err) done(); else no(err.code ? new Error('That web address was not found') : err);
  }));
  return url.href;
}

function request(url, signal, headers) {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === 'https:' ? https : http;
    const req = mod.get(url, {
      lookup: publicLookup, signal, agent: false,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; PageReader/1.0)', accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.1', 'accept-encoding': 'gzip, deflate, br', 'accept-language': 'en', ...headers },
    }, resolve);
    req.on('error', reject);
  });
}

export function readBody(res) {
  return new Promise((resolve, reject) => {
    const encoding = res.headers['content-encoding'];
    const decoder = encoding === 'gzip' ? zlib.createGunzip() : encoding === 'br' ? zlib.createBrotliDecompress() : encoding === 'deflate' ? zlib.createInflate() : null;
    const stream = decoder ? res.pipe(decoder) : res;
    const chunks = [];
    let size = 0;
    let settled = false;
    // The decoder is closed too: left alone, it would go on unpacking what it already holds.
    const close = () => { settled = true; res.destroy(); decoder?.destroy(); };
    const finish = () => { if (settled) return; close(); resolve(Buffer.concat(chunks).toString('utf8')); };
    const fail = (e) => { if (settled) return; close(); reject(e); };
    // The limit applies after decompression, which also defuses zip bombs.
    stream.on('data', (c) => { if (settled) return; size += c.length; chunks.push(c); if (size > MAX_BYTES) finish(); });
    stream.on('end', finish);
    stream.on('error', fail);
    res.on('error', fail);
    res.on('aborted', () => fail(new Error('The page stopped answering')));
  });
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', copy: '©' };
const codePoint = (n) => { try { return String.fromCodePoint(n); } catch { return ''; } };
export const decodeEntities = (s) => s
  .replace(/&#x([0-9a-f]{1,6});/gi, (_, h) => codePoint(parseInt(h, 16)))
  .replace(/&#(\d{1,7});/g, (_, d) => codePoint(Number(d)))
  .replace(/&([a-z]{2,8});/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);

const SKIP = new Set(['script', 'style', 'noscript', 'svg', 'template', 'iframe', 'nav', 'footer', 'form', 'textarea']);
const BREAK = new Set(['p', 'div', 'section', 'article', 'main', 'header', 'br', 'tr', 'table', 'ul', 'ol', 'dl', 'dd', 'dt', 'blockquote', 'pre', 'figure']);

/**
 * Page → { title, text, links }. One pass over the source with no backtracking,
 * so a page built to be slow to parse can't hold up the server.
 */
export function htmlToText(html, base) {
  const out = [];
  const links = new Set();
  let title = '';
  let titleOpen = false;     // a <title> that never closes: don't look for its end again
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open === -1) { out.push(html.slice(at)); break; }
    out.push(html.slice(at, open));
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      if (end === -1) break;
      at = end + 3;
      continue;
    }
    const close = html.indexOf('>', open);
    if (close === -1) break;
    at = close + 1;
    const tag = html.slice(open + 1, Math.min(close, open + 2_000));
    const [, slash, raw] = /^(\/?)([a-z][a-z0-9]{0,15})/i.exec(tag) || [];
    if (!raw) { out.push(' '); continue; }
    const name = raw.toLowerCase();

    if (!slash && (SKIP.has(name) || (name === 'title' && !titleOpen)) && !tag.endsWith('/')) {
      const ending = new RegExp(`</${name}`, 'gi');
      ending.lastIndex = at;
      const end = ending.exec(html);
      if (name === 'title' && !title) title = decodeEntities(html.slice(at, end ? Math.min(end.index, at + 300) : at)).replace(/\s+/g, ' ').trim();
      if (!end) { if (name === 'title') { titleOpen = true; continue; } break; }
      const gt = html.indexOf('>', end.index);
      if (gt === -1) break;
      at = gt + 1;
      out.push(' ');
    } else if (/^h[1-6]$/.test(name)) out.push(slash ? '\n' : '\n\n## ');
    else if (name === 'li') out.push(slash ? '' : '\n- ');
    else if (name === 'td' || name === 'th') out.push(slash ? ' | ' : '');
    else if (BREAK.has(name)) out.push('\n');
    else if (name === 'a' && !slash && links.size < 80) {
      const href = /\shref=(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(tag);
      const target = href?.[1] ?? href?.[2] ?? href?.[3];
      if (target) {
        try { const u = new URL(decodeEntities(target), base); u.hash = ''; if (/^https?:$/.test(u.protocol)) links.add(u.href); } catch { /* not a link */ }
      }
    }
  }
  const text = decodeEntities(out.join('')).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { title, text, links: [...links] };
}

// Follows redirects, checking every hop. Returns the open response.
async function open(raw, signal, headers) {
  let url = checkUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await request(url, signal, headers);
    const { statusCode: status, headers: { location } } = res;
    if (status >= 300 && status < 400 && location) {
      res.destroy();
      url = checkUrl(new URL(location, url).href);
      continue;
    }
    if (status >= 400) { res.destroy(); throw new Error(`The page answered with ${status}`); }
    return { res, url };
  }
  throw new Error('The page redirected too many times');
}

export async function fetchPage(raw, { signal } = {}) {
  const limit = AbortSignal.any([AbortSignal.timeout(TIMEOUT_MS), ...(signal ? [signal] : [])]);
  const { res, url } = await open(raw, limit);
  const { headers } = res;
  const type = String(headers['content-type'] || '').toLowerCase();
  if (type && !/text\/|json|xml/.test(type)) { res.destroy(); throw new Error(`That is a ${type.split(';')[0]} file, not a readable page`); }
  const body = await readBody(res);
  if (/html|xml/.test(type) || /^\s*<(!doctype|html)/i.test(body)) return { url: url.href, ...htmlToText(body.slice(0, 700_000), url) };
  return { url: url.href, title: url.hostname, text: body.trim(), links: [] };
}

/**
 * Save a file a visitor pointed at. Same address checks, plus a size limit and
 * the kind of file expected ('video', 'image'). Leaves nothing behind when it fails.
 * Throws NoRoom, with the words of `noRoom`, when the disk has no room for it.
 */
export async function downloadPublic(raw, dest, { kind, maxBytes, timeoutMs = 120_000, noRoom }) {
  assertRoom(0, { message: noRoom });
  const { res } = await open(raw, AbortSignal.timeout(timeoutMs), { accept: `${kind}/*`, 'accept-encoding': 'identity' });
  const type = String(res.headers['content-type'] || '').toLowerCase();
  if (!type.startsWith(`${kind}/`) && !type.startsWith('application/octet-stream')) { res.destroy(); throw new Error(`That address is not ${kind === 'image' ? 'an image' : `a ${kind}`} file`); }
  if (Number(res.headers['content-length']) > maxBytes) { res.destroy(); throw new Error('That file is too large'); }
  let size = 0; let room;
  const count = new Transform({ transform(chunk, _enc, done) {
    size += chunk.length;
    if (size > maxBytes) return done(new Error('That file is too large'));
    try { room.wrote(chunk.length); done(null, chunk); } catch (err) { done(err); }
  } });
  try {
    room = holdRoom(Number(res.headers['content-length']) || 0, { message: noRoom });
    await pipeline(res, count, fs.createWriteStream(dest));
  } catch (err) {
    res.destroy();
    fs.rmSync(dest, { force: true });
    throw err.code === 'ENOSPC' ? new NoRoom(noRoom) : err;
  } finally { room?.release(); }
  return { type: type.split(';')[0], size };
}

/** A visitor's picture, in memory. */
export async function publicImage(raw, { maxBytes = 25 * 1024 * 1024 } = {}) {
  const { res } = await open(raw, AbortSignal.timeout(30_000), { accept: 'image/*', 'accept-encoding': 'identity' });
  const type = String(res.headers['content-type'] || '').toLowerCase().split(';')[0];
  if (!type.startsWith('image/')) { res.destroy(); throw new Error('That address is not an image file'); }
  const parts = []; let size = 0;
  for await (const chunk of res) { size += chunk.length; if (size > maxBytes) throw new Error('That image is too large'); parts.push(chunk); }
  return { type, buffer: Buffer.concat(parts) };
}
