// Sound: length, pitch, timing against the picture, levels, and every sound tool.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startLocal, clip, project } from './local.mjs';
import { video, sound, samplesOf, loudness, pitch, probe, run, framesOf } from './clips.mjs';
import { clipGain, cleanClip, panGains, DUCK } from '../../services/editor/spec.js';

let L; let v; let silent; let low; let noisy; let speech; let beeps;
const audio = (clips, more = {}) => ({ kind: 'audio', clips, ...more });
const near = (got, want, off, what) => assert.ok(Math.abs(got - want) <= off, `${what}: ${got.toFixed(4)} instead of ${want.toFixed(4)}`);

before(async () => {
  L = await startLocal();
  v = await L.add(video(L.file('v.mp4'), { w: 320, h: 180, seconds: 4, tone: 440 }));
  silent = await L.add(video(L.file('s.mp4'), { w: 320, h: 180, seconds: 2, tone: 0 }));
  low = await L.add(sound(L.file('low.wav'), 'sine=220:r=44100', 6));
  noisy = await L.add(sound(L.file('noise.flac'), 'anoisesrc=r=48000:a=0.02', 4));
  speech = await L.add(sound(L.file('gaps.mp3'), "aevalsrc='0.5*sin(2*PI*300*t)*lt(mod(t,2),1)':s=48000", 6, ['-q:a', '2']));
  // A white flash and a beep at the same moment, once a second
  run(['-f', 'lavfi', '-i', "color=black:s=320x180:r=30:d=6,geq=lum='if(lt(mod(N,30),2),235,16)':cb=128:cr=128", '-f', 'lavfi', '-i', "aevalsrc='0.8*sin(2*PI*1000*t)*lt(mod(t,1),0.0667)':s=48000:d=6", '-c:v', 'libx264', '-crf', '10', '-g', '12', '-c:a', 'aac', '-b:a', '192k', L.file('beeps.mp4')]);
  beeps = await L.add(L.file('beeps.mp4'));
});
after(() => L.close());

const level = async (doc, from, to, channel = null, how) => loudness(samplesOf(await L.render(doc, how), channel), from, to);
const SINE = 0.125 / Math.SQRT2;            // what ffmpeg's sine makes

test('length and pitch after cuts and speed changes', async () => {
  for (const speed of [0.25, 0.5, 1.5, 4]) {
    const file = await L.render(project([[clip(v, { in: 0.2, out: 0.2 + speed * 0.9, speed })]]));
    const { streams, format } = probe(file); const s = samplesOf(file);
    near(Number(format.duration), 0.9, 0.05, `length at speed ${speed}`);
    near(Number(streams.find((x) => x.codec_type === 'audio').duration), 0.9, 0.05, `length of the sound at speed ${speed}`);
    near(pitch(s, 0.2, 0.7), 440, 8, `pitch at speed ${speed}`);
    near(loudness(s, 0.2, 0.7), SINE, SINE * 0.15, `level at speed ${speed}`);
  }
});

test('sound and picture stay together through cuts, speeds and transitions', async () => {
  const doc = project([[
    clip(beeps, { in: 0.5, out: 2.5 }), clip(beeps, { start: 2, in: 0.25, out: 3.25, speed: 2, transition: { type: 'fade', duration: 0.3 } }),
    clip(beeps, { start: 3.5, in: 1.7, out: 2.7, speed: 0.5 }), clip(beeps, { start: 5.5, in: 0.4, out: 2.4, reverse: true }),
  ]]);
  const file = await L.render(doc); const tl = L.timeline(doc); const s = samplesOf(file);
  const all = framesOf(file, Array.from({ length: tl.frames }, (_, n) => n));
  const { width } = probe(file).streams.find((x) => x.codec_type === 'video');
  const flashes = []; const sounds = [];
  for (let n = 0, was = false; n < tl.frames; n += 1) { const lit = all[n][(240 * width + 420) * 3] > 128; if (lit && !was) flashes.push(n / 30); was = lit; }
  for (let i = 0, quiet = 9999; i < s.length; i += 1) { if (Math.abs(s[i]) > 0.2) { if (quiet > 9600) sounds.push(i / 48000); quiet = 0; } else quiet += 1; }
  assert.ok(flashes.length >= 7, `flashes at ${flashes}`);
  // Played backwards the beep starts at its end, like the flash
  for (const t of flashes) { const close = Math.min(...sounds.map((x) => Math.abs(x - t))); assert.ok(close < 0.05, `flash at ${t.toFixed(3)} s, sounds at ${sounds.map((x) => x.toFixed(3))}`); }
  assert.equal(sounds.length, flashes.length);
});

test('clips without sound, freezes and gaps are silent', async () => {
  const s = samplesOf(await L.render(project([[clip(v, { out: 1 }), clip(silent, { start: 1, out: 1 }), clip(v, { start: 2, in: 1, out: 1, freeze: 0.5 }), clip(v, { start: 3, in: 2, out: 3 })]])));
  near(s.length / 48000, 4, 0.05, 'length');
  near(loudness(s, 0.1, 0.9), SINE, SINE * 0.1, 'first clip');
  for (const [a, b] of [[1.05, 1.95], [2.05, 2.95]]) assert.ok(loudness(s, a, b) < 0.001, `silence from ${a} to ${b}`);
  near(loudness(s, 3.1, 3.9), SINE, SINE * 0.1, 'last clip');
  // Nothing to hear at all: no sound stream, and no mp3
  assert.deepEqual(probe(await L.render(project([[clip(silent)]]))).streams.map((x) => x.codec_type), ['video']);
  await assert.rejects(L.render(project([[clip(silent)]]), { format: 'mp3' }), /no sound/);
});

test('volume, fades, keys, mute and track volume', async () => {
  const c = { out: 2, volume: 1.5, fadeIn: 0.5, fadeOut: 0.5 };
  const s = samplesOf(await L.render(project([[clip(v, c)]])));
  for (const t of [0.1, 0.25, 0.4, 1, 1.6, 1.8]) near(loudness(s, t - 0.025, t + 0.025), SINE * clipGain(cleanClip(clip(v, c)), t, 2), SINE * 0.12, `fade at ${t}`);
  const k = samplesOf(await L.render(project([[clip(v, { out: 2, keys: { volume: [{ t: 0.5, v: 0.2, ease: 'in' }, { t: 1.5, v: 1.6 }] } })]])));
  for (const t of [0.2, 1, 1.25, 1.8]) near(loudness(k, t - 0.025, t + 0.025), SINE * clipGain(cleanClip(clip(v, { keys: { volume: [{ t: 0.5, v: 0.2, ease: 'in' }, { t: 1.5, v: 1.6 }] } })), t, 2), SINE * 0.12, `key at ${t}`);
  near(await level(project([audio([clip(low, { out: 1 })], { volume: 0.5 })]), 0.1, 0.9, null, { format: 'mp3' }), SINE * 0.5, SINE * 0.06, 'track volume');
  near(await level(project([[clip(v)], audio([clip(low)], { muted: true })]), 0.1, 0.9), SINE, SINE * 0.1, 'muted track');
});

test('pan, bass and treble', async () => {
  for (const pan of [-1, -0.4, 0.6, 1]) {
    const file = await L.render(project([audio([clip(low, { pan })])]), { format: 'mp3', quality: 'best' }); const [ll, lr, rl, rr] = panGains(pan);
    near(loudness(samplesOf(file, 0), 0.1, 0.9), SINE * (ll + rl), SINE * 0.08, `left at pan ${pan}`);
    near(loudness(samplesOf(file, 1), 0.1, 0.9), SINE * (lr + rr), SINE * 0.08, `right at pan ${pan}`);
  }
  const tone = async (hz) => L.add(sound(L.file(`t${hz}.wav`), `sine=${hz}:r=48000`, 2));
  const [t30, t700, t9000] = [await tone(30), await tone(700), await tone(9000)];
  const eq = async (id, e) => level(project([audio([clip(id, { out: 1.5, eq: e })])]), 0.3, 1.2, null, { format: 'mp3', quality: 'best' });
  near(await eq(t30, { bass: 12 }), SINE * 10 ** (11.9 / 20), SINE * 0.5, 'more bass'); near(await eq(t30, { bass: -12 }), SINE * 10 ** (-11.9 / 20), SINE * 0.08, 'less bass');
  near(await eq(t700, { bass: 12, treble: 12 }), SINE, SINE * 0.12, 'the middle stays'); near(await eq(t9000, { treble: 6 }), SINE * 2, SINE * 0.25, 'more treble');
});

test('music goes down under speech', async () => {
  const s = samplesOf(await L.render(project([audio([clip(speech, { out: 4 })]), audio([clip(low, { out: 4, duck: true })])]), { format: 'mp3', quality: 'best' }));
  near(loudness(s, 1.85, 1.98), SINE, SINE * 0.25, 'music alone');
  // With the speech taken away
  const alone = samplesOf(await L.render(project([audio([clip(speech, { out: 4 })])]), { format: 'mp3', quality: 'best' }));
  const rest = Float32Array.from({ length: Math.min(s.length, alone.length) }, (_, i) => s[i] - alone[i]);
  near(loudness(rest, 2.7, 2.95), SINE * DUCK.to, SINE * 0.08, 'music under speech');
});

test('noise removal', async () => {
  const before = await level(project([audio([clip(noisy, { out: 3 })])]), 1.5, 2.9, null, { format: 'mp3' });
  const after = await level(project([audio([clip(noisy, { out: 3, denoise: true })])]), 1.5, 2.9, null, { format: 'mp3' });
  assert.ok(after < before * 0.6, `noise ${before.toFixed(4)} -> ${after.toFixed(4)}`);
  const kept = await level(project([[clip(v, { out: 3, denoise: true })]]), 1.5, 2.9);
  near(kept, SINE, SINE * 0.35, 'the wanted sound stays');
  assert.ok(fs.existsSync(L.media.madePath(L.row(v), 'clean')));
});

test('too loud is turned down, not clipped', async () => {
  const loud = await L.add(sound(L.file('loud.wav'), "aevalsrc='0.9*sin(2*PI*200*t)':s=48000", 2));
  // Every format, because each has another sound encoder
  for (const format of ['mp3', 'mp4', 'webm']) {
    const s = samplesOf(await L.render(project([audio([clip(loud, { volume: 2 })]), audio([clip(loud, { volume: 2 })])]), { format, quality: 'best' })); let top = 0; let flat = 0;
    for (let i = 9600; i < 38400; i += 1) { top = Math.max(top, Math.abs(s[i])); if (Math.abs(s[i]) > 0.97 && Math.abs(s[i] - s[i - 1]) < 1e-5) flat += 1; }
    assert.ok(top > 0.85 && top <= 1.02, `${format}: peak ${top}`); assert.ok(flat < 50, `${format}: ${flat} flat samples`);
    near(loudness(s, 0.3, 0.7) / top, 1 / Math.SQRT2, 0.03, `${format}: still a sine`);
  }
});

test('part of a project', async () => {
  const s = samplesOf(await L.render(project([[clip(v, { out: 1 })], audio([clip(low, { start: 1, out: 3 })])]), { format: 'mp3', from: 0.5, to: 1.5 }));
  near(s.length / 48000, 1, 0.08, 'length'); near(pitch(s, 0.1, 0.4), 440, 10, 'first half'); near(pitch(s, 0.6, 0.9), 220, 10, 'second half');
});
