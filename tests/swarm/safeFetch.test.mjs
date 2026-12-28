import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import { checkUrl, isPublicAddress, fetchPage, htmlToText, readBody } from '../../services/swarm/safeFetch.js';

test('private and special addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', '::', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1']) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ['1.1.1.1', '93.184.216.34', '2606:4700:4700::1111']) assert.equal(isPublicAddress(ip), true, ip);
});

test('odd ways to write a private address are refused', () => {
  for (const u of ['http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://0177.0.0.1/', 'http://127.1/', 'http://[::1]/', 'http://[::ffff:7f00:1]/', 'http://169.254.169.254/opc/v1/', 'file:///etc/passwd', 'gopher://x/', 'http://user:pw@example.com/', 'http://example.com:4001/', 'nonsense']) assert.throws(() => checkUrl(u), undefined, u);
  assert.equal(checkUrl('https://example.com/a?b=1').hostname, 'example.com');
});

test('a name that resolves to this machine is refused at connection time', async () => {
  const server = http.createServer((_q, r) => r.end('secret')).listen(0, '127.0.0.1');
  await assert.rejects(fetchPage('http://localhost/'), /not a public website/);
  server.close();
});

test('a compressed bomb stops being unpacked', async () => {
  const bomb = await new Promise((resolve) => {
    const z = zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 1, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } });
    const out = []; z.on('data', (c) => out.push(c)); z.on('end', () => resolve(Buffer.concat(out)));
    const block = Buffer.alloc(1 << 20); let left = 1_500;
    const more = () => { while (left-- > 0) if (!z.write(block)) return z.once('drain', more); z.end(); };
    more();
  });
  const res = Object.assign(Readable.from([bomb]), { headers: { 'content-encoding': 'br' } });
  assert.ok((await readBody(res)).length < 1_200_000);
  const cpu = process.cpuUsage();
  await new Promise((r) => setTimeout(r, 1_000));
  assert.ok(process.cpuUsage(cpu).user < 400_000, 'idle afterwards');
});

test('pages become clean text quickly, even hostile ones', () => {
  const page = htmlToText('<title>A &amp; B</title><script>alert(1)</script><h1>Head</h1><p>One&nbsp;two</p><ul><li>x</li></ul><a href="/next#top">n</a><a href="javascript:1">j</a>', 'https://e.org/a');
  assert.equal(page.title, 'A & B'); assert.match(page.text, /## Head/); assert.doesNotMatch(page.text, /alert/);
  assert.deepEqual(page.links, ['https://e.org/next']);
  const t = Date.now();
  for (const s of ['<script', '<a href=', '<', '&#', '<script>'.repeat(20) + '</scrip', '<p '.repeat(3), '<title>', '<title><p>x</p>']) htmlToText(s.repeat(Math.ceil(700_000 / s.length)).slice(0, 700_000), 'https://e.org');
  assert.ok(Date.now() - t < 3_000, `${Date.now() - t}ms`);
});
