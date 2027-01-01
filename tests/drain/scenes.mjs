// Moments a random restart does not hit often enough. Each scene gets the running server and
// gives back a list of what is wrong, empty when all is well.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { nginxThere, seenThrough, startFront, watchFront } from './front.mjs';
import { Cut, Refused, openMatch, visitor } from './work.mjs';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const MIX = ['join', 'drawing', 'room', 'chat', 'prepare', 'tool', 'learn', 'video', 'audio', 'picture'];

/** Orders of these kinds, a moment to get going, then `act`, then everything counted. */
async function around(S, t, tag, names, lead, act) {
  const b = t.book(tag);
  S.calm();
  for (const k of names) b.give(k);
  await sleep(lead);
  await act(b);
  await b.settle(75_000, t.say);
  await b.close();
  const bad = t.faults(b.orders);
  return { bad: bad.map(t.tellFault), orders: b.orders };
}

/** Open tabs: each has ordered three things and listens to all of them, and comes back a second after its line broke, as EventSource does. */
async function tabs(S, n) {
  const streams = [], stop = new AbortController();
  let on = true;
  for (let i = 0; i < n; i += 1) {
    const v = S.visitor();
    const chat = await v.say('POST', '/api/swarm/messages', { text: `a slow answer please, take your time mark-tab-${Date.now()}-${i}` });
    const learn = await v.say('POST', '/api/ml/runs', { model: 'test-slow', where: 'server', data: null, params: { steps: 1000, ms: 20 } }, { headers: { 'x-player': '1' } });
    const video = await v.say('POST', '/api/ai-video/generate', { prompt: `A red kite, mark-tab-${i}`, provider: 'optimized', mode: 'preview' });
    for (const url of [`/api/swarm/runs/${chat.run.runId}/events?after=0`, `/api/ml/runs/${learn.run.id}/events?after=0`, `/api/events/job/${video.jobId}`]) streams.push({ v, url, cut: 0, back: 0 });
  }
  const listen = async (s) => {
    while (on) {
      let whole = false;
      try {
        const res = await fetch(S.base + s.url, { headers: s.v.headers({ accept: 'text/event-stream' }), signal: stop.signal });
        // 404 and 204 tell a page that there is nothing more to hear: that is an end, not a loss.
        if (res.status === 404 || res.status === 204) { s.back ||= s.cut ? Date.now() : 0; return; }
        if (res.status !== 200) throw new Error(String(res.status));
        if (s.cut && !s.back) s.back = Date.now();
        for await (const part of res.body) void part;
        whole = true;
      } catch { /* cut */ }
      if (!on) return;
      if (!s.cut) s.cut = Date.now(); else if (whole && s.back) return;
      await sleep(1000);
    }
  };
  const all = streams.map(listen);
  return async () => { on = false; stop.abort(); await Promise.all(all); return { back: streams.filter((s) => s.cut).map((s) => (s.back ? s.back - s.cut : Infinity)) }; };
}

/** The owner at the buttons of the settings, with the real scripts/care.sh and the real PM2 behind them. null when this version has none. */
async function atButtons(S, t, wrong) {
  const owner = S.visitor(), vault = owner.vault(), NAMES = ['sid-be-consumer', 'sid-be-editor', 'face-service', 'sid-be'];
  if (!S.hands.real) { wrong.push('  this needs the real PM2'); return null; }
  if (!fs.existsSync(path.join(S.home, 'scripts', 'care.sh'))) { t.say('  this version has no button yet'); return null; }
  // The Python program beside the three, as python/setup.sh starts it. Each time it really begins it writes its number down:
  // PM2 may call a program online whose Python never came so far.
  const note = path.join(S.run, 'face-starts.txt'), py = path.join(S.run, 'face.py');
  fs.writeFileSync(py, "import os, sys, time\nwith open(sys.argv[1], 'a') as f: f.write('%d\\n' % os.getpid())\nwhile True: time.sleep(1)\n");
  fs.writeFileSync(note, '');
  await S.hands.also('face-service', `python3 ${py} ${note}`);
  const begun = () => fs.readFileSync(note, 'utf8').split('\n').filter(Boolean).map(Number);
  // By its number and by what it is, because a number is given out again.
  const runs = (pid) => S.hands.processes().some((p) => p.pid === pid && p.what.includes(py) && !/<defunct>/.test(p.what));
  for (const end = Date.now() + 10_000; !begun().length && Date.now() < end;) await sleep(100);
  if (begun().length !== 1 || !runs(begun()[0])) { wrong.push(`  the Python program does not run before anything was pressed (${begun().length} starts), so nothing about it could be proved`); return null; }
  const unlock = async () => (await owner.say('POST', '/api/admin/care/open', { password: S.pass }, vault)).key;
  /** "Force it now", for a job that waits. */
  const force = async (job) => owner.ask('POST', `/api/admin/care/jobs/${job}/force`, {}, { headers: { ...vault.headers, 'x-care-key': await unlock() }, ms: 30_000 });
  /** Reads the log of a job as it comes, until a line is the one that is wanted. */
  const hear = async (job, wanted, ms) => {
    try {
      const res = await fetch(`${S.base}/api/admin/care/jobs/${job}/events?after=0`, { headers: owner.headers(vault.headers), signal: AbortSignal.timeout(ms) });
      let text = '';
      for await (const part of res.body) { text += Buffer.from(part).toString('utf8'); for (const [, l] of text.matchAll(/^data: (.*)\n/gm)) if (wanted(JSON.parse(l))) return true; }
    } catch { /* cut, or nothing came */ }
    return false;
  };
  const begin = async (what) => {
    const key = await unlock();
    const r = await owner.ask('POST', '/api/admin/care/jobs', what, { headers: { ...vault.headers, 'x-care-key': key }, ms: 30_000 });
    return { http: r.http, code: r.code, say: r.message, job: r.data?.job?.id, key };
  };
  const press = (id, mode) => begin({ kind: 'restart', ids: [id], ...(mode && { mode }) }), deploy = () => begin({ kind: 'deploy', ids: [] });
  /** The lines of a job until its last one. Read as they come, so that none is lost when the line breaks or stands still, and asked for again from there. */
  const follow = async (id, ms = 240_000) => {
    const lines = new Map(), last = () => [...lines.values()].find((l) => l.end) ?? null;
    for (const end = Date.now() + ms; Date.now() < end && !last(); await sleep(300)) {
      try {
        const res = await fetch(`${S.base}/api/admin/care/jobs/${id}/events?after=${Math.max(0, ...lines.keys())}`, { headers: owner.headers(vault.headers), signal: AbortSignal.timeout(Math.max(1, end - Date.now())) });
        const words = new TextDecoder(); let text = '';
        for await (const part of res.body) {
          text += words.decode(part, { stream: true });
          for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n')) { const l = /^data: (.*)$/.exec(text.slice(0, i)); text = text.slice(i + 1); if (l) { const d = JSON.parse(l[1]); lines.set(d.n, d); } }
          if (last()) break;
        }
      } catch { /* the line broke, or the time is over */ }
    }
    return { last: last(), lines: [...lines.values()] };
  };
  const counts = async () => { await S.hands.look(); return Object.fromEntries(NAMES.map((n) => [n, { ...S.hands.known(n) }])); };
  /**
   * Presses, waits for the end and looks. `want` says how often each program may have been started: a number, or from and
   * to. Nothing of what ran before may run afterwards, whoever had started it.
   */
  const round = async (title, id, want, { during, ends = 'done', twice = false, mode, within = 240_000 } = {}) => {
    const before = await counts(), pythons = begun().length, main = NAMES.filter((n) => id === 'all' || n === id), old = main.flatMap(S.hands.tree); S.pulse();
    const names = old.length ? S.hands.processes().filter((p) => old.includes(p.pid)).map((p) => /ffmpeg|ffprobe|python|rooms|mlRun|databaseCopy/.exec(p.what)?.[0]).filter(Boolean) : [];
    const from = S.hands.written(), began = Date.now(), one = await press(id, mode);
    if (one.http !== 202) { wrong.push(`  ${title}: the press was answered with ${one.http} ${one.code ?? ''} ${one.say ?? ''}`); return null; }
    if (twice) {
      const r = await owner.ask('POST', '/api/admin/care/jobs', { kind: 'restart', ids: [id] }, { headers: { ...vault.headers, 'x-care-key': one.key }, ms: 30_000 }).catch((err) => ({ http: err.message }));
      if (r.http !== 409 || r.data?.job?.id !== one.job) wrong.push(`  ${title}: the second press was answered with ${r.http} ${r.code ?? ''}, and not with the job that is at work`);
    }
    await during?.(one);
    const { last, lines } = await follow(one.job), took = Date.now() - began, p = S.pulse(), after = await counts();
    await S.hands.ready(`${S.base}/api/health`);
    // PM2 says online the moment it has started something; Python needs a moment more.
    for (const till = Date.now() + 3000; begun().length - pythons < (want['face-service'] ?? 0) && Date.now() < till;) await sleep(100);
    const now = begun(), did = NAMES.map((n) => S.hands.starts(n, from));
    if (now.length - pythons !== (want['face-service'] ?? 0)) wrong.push(`  ${title}: Python itself began ${now.length - pythons} times and not ${want['face-service'] ?? 0}`);
    if (now.filter(runs).length !== 1 || !runs(now.at(-1))) wrong.push(`  ${title}: ${now.filter(runs).length} Python programs run now and not 1`);
    if (!last) wrong.push(`  ${title}: its log never ends: ${JSON.stringify(lines.at(-1))}`);
    else if (took > within) wrong.push(`  ${title}: its log took ${Math.round(took / 1000)} s to end, ${within / 1000} were agreed`);
    else if (last.end !== ends) wrong.push(`  ${title}: it ended with ${last.end} ${last.code ?? ''} "${last.say}"`);
    NAMES.forEach((n, i) => { const [from, to] = [want[n] ?? 0].flat(), most = to ?? from; if (did[i] < from || did[i] > most) wrong.push(`  ${title}: ${n} was started ${did[i]} times and not ${from}${most > from ? ` to ${most}` : ''}`); });
    const left = S.hands.processes().filter((p) => old.includes(p.pid) && !/<defunct>/.test(p.what));
    if (left.length) wrong.push(`  ${title}: ${left.length} of the ${old.length} old processes still run: ${left.map((p) => p.what.slice(0, 60)).join(' | ')}`);
    t.say(`  ${title}: "${last?.say}" after ${lines.length} lines and ${Math.round(took / 1000)} s; away for ${(p.gap / 1000).toFixed(1)} s, ${p.refused} calls refused; started anew: ${NAMES.map((n, i) => `${n} ${did[i]}`).join(', ')}${old.length ? `; ${old.length} old processes ended${names.length ? `, with them ${[...new Set(names)].join(', ')}` : ''}` : ''}${lines.some((l) => l.step === 'wait') ? '; what was at work could end first' : ''}`);
    return { gap: p.gap, lines, after };
  };
  const far = (r, title) => { if (r?.gap > 5000) wrong.push(`  ${title}: away for ${(r.gap / 1000).toFixed(1)} s, 5 were agreed`); return r; };
  const ALL = { 'sid-be': 1, 'sid-be-consumer': 1, 'sid-be-editor': 1, 'face-service': 1 };
  return { round, press, deploy, follow, force, hear, counts, far, ALL };
}

/** Deploying with the real button. GitHub is a folder here, and the versions are made on the spot. null when this stand can't. */
async function deploys(S, t, wrong) {
  const B = await atButtons(S, t, wrong);
  if (!B) return null;
  const nobody = { GIT_AUTHOR_NAME: 'A test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'A test', GIT_COMMITTER_EMAIL: 'test@example.com' };
  const git = (at, ...args) => execFileSync('git', ['-C', at, ...args], { encoding: 'utf8', env: { ...process.env, ...nobody }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const remote = path.join(S.run, 'remote.git'), work = path.join(S.run, 'next'), lies = () => git(S.home, 'rev-parse', 'HEAD');
  git(S.run, 'clone', '--quiet', '--bare', `file://${S.home}`, remote);
  git(remote, 'update-ref', 'refs/heads/main', lies()); git(remote, 'config', 'receive.shallowUpdate', 'true');
  git(S.run, 'clone', '--quiet', '--branch', 'main', `file://${remote}`, work);
  git(S.home, 'remote', 'set-url', 'origin', `file://${remote}`);
  const release = (name) => { git(work, 'add', '-A'); git(work, 'commit', '--quiet', '-m', name); git(work, 'push', '--quiet', 'origin', 'HEAD:main'); return git(work, 'rev-parse', 'HEAD'); };
  /** These words at the top of a file. Gives back what takes them out again. */
  const put = (file, words) => { const f = path.join(work, file), was = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, `${words}\n${was}`); return () => fs.writeFileSync(f, was); };
  const go = async (title) => {
    S.pulse();
    const from = S.hands.written(), at = Date.now(), b = await B.deploy(), { last, lines } = b.job ? await B.follow(b.job, 400_000) : { last: null, lines: [b] }, p = S.pulse();
    t.say(`  ${title}: "${last?.say}" after ${Math.round((Date.now() - at) / 1000)} s; away for ${(p.gap / 1000).toFixed(1)} s, ${p.refused} calls refused; started: ${['sid-be', 'sid-be-consumer', 'sid-be-editor'].map((n) => `${n} ${S.hands.starts(n, from)}`).join(', ')}`);
    return { last, lines, gap: p.gap };
  };
  let good = lies(), n = 0;
  return {
    /** A version that has to go through. */
    async goes(title, write) {
      fs.copyFileSync(S.hands.file, path.join(work, 'ecosystem.config.cjs')); write(put);      // PM2 gets the settings of this stand from it
      good = release(title);
      const { last, lines, gap } = await go(title);
      if (last?.end !== 'done' || lies() !== good) { wrong.push(`  ${title}: it did not go through, so nothing more could be proved: ${JSON.stringify(lines.slice(-3))}`); return false; }
      if (gap > 5000) wrong.push(`  ${title}: away for ${(gap / 1000).toFixed(1)} s, 5 were agreed`);
      const dead = await S.dead(1000); if (dead.length) wrong.push(`  ${title}: the button said that all is well, and this had not begun: ${dead.join(', ')}`);
      return true;
    },
    /** One that has to be taken back by the button itself, in the middle of work. */
    async fails(title, name, file, words) {
      const back = put(file, words), bad = release(title); back();
      const one = await around(S, t, `gb${n += 1}`, ['chat', 'learn', 'video', 'tool'], 1500, async () => {
        const { last, lines } = await go(title), dead = await S.dead(30_000);
        if (last?.end !== 'failed' || last.code !== 'WENT_BACK') wrong.push(`  ${title}: it ended with ${last?.end} ${last?.code ?? ''} and not with failed WENT_BACK: ${JSON.stringify(lines.slice(-3))}`);
        else if (!lines.some((l) => l.step === 'back' && l.say?.includes(name))) wrong.push(`  ${title}: it went back for another reason than ${name}: ${JSON.stringify(lines.filter((l) => l.step === 'back'))}`);
        if (lies() !== good) wrong.push(`  ${title}: ${lies() === bad ? 'the broken version lies there' : 'another version lies there'}`);
        if (dead.length) wrong.push(`  ${title}: this does not work afterwards: ${dead.join(', ')}`);
      });
      wrong.push(...one.bad);
    },
  };
}

export const scenes = {
  /** Somebody presses the button twice, and a third time while the new one begins. */
  async twice(S, t) {
    const { bad } = await around(S, t, 'tw', MIX, 2500, async () => {
      const first = S.restart('normal', { hold: 15_000 });
      await sleep(400);
      await Promise.all([first, S.restart('plain')]);
      await sleep(300);
      await S.restart('normal', { hold: 15_000 });
    });
    return bad;
  },

  /** "Force it now" in the middle of a normal restart. */
  async forced(S, t) {
    const { bad } = await around(S, t, 'fo', MIX, 2500, async () => {
      const force = { now: false }, going = S.restart('normal', { hold: 60_000, force });
      await sleep(900); force.now = true;
      await going;
    });
    return bad;
  },

  /** The broker is gone, work comes in, the server restarts, the broker comes back. */
  async broker(S, t) {
    if (!S.broker && !S.rabbit) return ['no broker to take away'];
    const { bad } = await around(S, t, 'br', ['video', 'chat'], 800, async (b) => {
      const back = S.broker ? await S.broker.away() : await S.rabbit.away();
      await sleep(600);
      for (const k of ['video', 'picture', 'lipsync', 'audio', 'mesh', 'download', 'chat']) b.give(k);
      await sleep(2500);
      await S.restart('normal', { hold: 10_000 });
      for (const k of ['picture', 'audio', 'chat']) b.give(k);
      await sleep(3000);
      await back();
    });
    return bad;
  },

  /** The broker is gone for five seconds and nobody restarts anything: what was ordered meanwhile? */
  async quiet(S, t) {
    if (!S.broker && !S.rabbit) return ['no broker to take away'];
    const { bad } = await around(S, t, 'qu', ['video', 'chat'], 800, async (b) => {
      const back = S.broker ? await S.broker.away() : await S.rabbit.away();
      await sleep(600);
      for (const k of ['video', 'picture', 'lipsync', 'audio', 'mesh', 'download', 'chat']) b.give(k);
      await sleep(4500);
      await back();
    });
    return bad;
  },

  /** The disk is full for a while, and the server restarts meanwhile. */
  async disk(S, t) {
    const { bad, orders } = await around(S, t, 'di', ['join', 'cobalt', 'tool', 'prepare', 'chat'], 1200, async (b) => {
      S.free(0);
      for (const k of ['join', 'cobalt', 'tool', 'prepare', 'room', 'drawing', 'chat']) b.give(k);
      await sleep(1500);
      await S.restart('normal', { hold: 15_000 });
      await sleep(1500);
      S.free(null);
      for (const k of ['join', 'tool', 'chat']) b.give(k);
    });
    const later = orders.slice(-3).filter((o) => t.verdict(o) !== 'once').map((o) => `after there is room again ${o.kind} ended as "${t.verdict(o)}"`);
    return [...bad, ...later];
  },

  /** Work that kills its process every time. It must not go round for ever, and the others must get their turn. */
  async poison(S, t) {
    const words = [], file = path.join(S.run, 'poison'), died = path.join(S.run, 'died'), wrong = [];
    const b = t.book('po');
    fs.rmSync(died, { force: true }); S.calm();
    // One after the other: each takes the process with it, and the next order has to find one.
    const bad = [], wordOf = (o) => (o.kind === 'room' ? `room_${o.v.mark.replace(/-/g, '_')}` : o.v.mark);
    for (const k of ['drawing', 'room', 'chat']) {
      const o = b.give(k, { poison: true });
      bad.push(o); words.push(wordOf(o));
      fs.writeFileSync(file, words.join('\n'));
      await sleep(5000);
    }
    for (const k of ['join', 'audio', 'chat', 'tool', 'learn']) b.give(k);
    await b.settle(90_000, t.say);
    fs.rmSync(file, { force: true });
    await b.close();
    const deaths = fs.existsSync(died) ? fs.readFileSync(died, 'utf8').trim().split('\n') : [];
    bad.forEach((o, i) => {
      const n = deaths.filter((d) => d.startsWith(`${words[i]} `)).length, v = t.verdict(o);
      if (!n && v !== 'line broke') wrong.push(`  ${o.kind}: it never killed anything, so this proved nothing (${v})`);
      if (n > 3) wrong.push(`  ${o.kind} ended its process ${n} times, three at most were agreed`);
      if (!['told', 'line broke'].includes(v)) wrong.push(`${t.tellFault(o)}; it ended its process ${n} times`);
      else t.say(`  ${o.kind} ended its process ${n} times, then: ${o.say.slice(0, 100)}`);
    });
    wrong.push(...t.faults(b.orders.filter((o) => !o.poison)).map(t.tellFault));
    return wrong;
  },

  /** A new version comes while everybody works: the same steps as .github/workflows/deploy.yml. */
  async deploy(S, t) {
    const { bad } = await around(S, t, 'de', MIX, 2500, async () => { await S.restart('deploy', { hold: 15_000 }); });
    return bad;
  },

  /**
   * All programs on the PC are ended by force in the middle of their jobs, three times: every job comes again and is done
   * exactly once. Where the server has the button, the order goes that way: the owner presses, the PC takes
   * it, says step by step what it did, and the log of the press has to end well.
   */
  async pc(S, t) {
    const wrong = [], b = t.book('pc'), owner = S.visitor(), vault = owner.vault(), button = (await owner.ask('GET', '/api/admin/care/pc', undefined, vault)).http === 200;
    S.calm();
    let pc = null, key = null;
    if (button) {
      pc = (await import('../pc/fakePc.mjs')).fakePc(S.base, S.token);
      key = (await owner.say('POST', '/api/admin/care/open', { password: S.pass }, vault)).key;
    } else t.say('  this version has no button for the PC yet, so its programs are ended without one');
    for (let round = 1; round <= 3; round += 1) {
      const from = Date.now();
      for (const k of ['video', 'picture', 'lipsync', 'audio', 'mesh', 'download']) b.give(k);
      for (const end = Date.now() + 8000; S.pc.busy(from) < 4 && Date.now() < end;) await sleep(20);
      const caught = S.pc.busy(from);
      if (caught < 3) wrong.push(`  round ${round}: only ${caught} jobs were at work, so this proved little`);
      if (!button) { await S.pc.cut(); await sleep(500); await S.pc.start(); await sleep(2500); continue; }
      await pc.say();
      const coming = pc.ask(), { job } = await owner.say('POST', '/api/admin/care/pc', { do: 'restart', program: 'all', mode: 'force' }, { headers: { ...vault.headers, 'x-care-key': key } });
      const order = (await coming).orders?.[0];
      if (!order || order.do !== 'restart' || order.mode !== 'force') { wrong.push(`  round ${round}: the PC was given ${JSON.stringify(order)}`); break; }
      await pc.step(order, 'asked'); await S.pc.cut(); await pc.step(order, 'cut');
      if ((await pc.ask({ signal: AbortSignal.timeout(1200) }).catch(() => ({ orders: [] }))).orders?.length) wrong.push(`  round ${round}: the same order came a second time`);
      await sleep(300); await S.pc.start(); await pc.step(order, 'started'); await pc.step(order, 'done');
      const log = await owner.ask('GET', `/api/admin/care/jobs/${job.id ?? job}/events?after=0`, undefined, { ...vault, ms: 10_000 }).catch((err) => ({ text: err.message }));
      if (!/"(state|how|step)":"?(done|end)/.test(log.text ?? '')) wrong.push(`  round ${round}: the log of the press does not end well: ${(log.text ?? '').slice(-160)}`);
      await sleep(2500);
    }
    await b.settle(75_000, t.say);
    await b.close();
    const again = b.orders.filter((o) => S.pc.begun(o.what?.id) > 1).length;
    t.say(`  ${b.orders.length} jobs, ${again} of them were begun a second time after their program was ended`);
    if (!again) wrong.push('  no job was caught in the middle, so this proved nothing');
    return [...wrong, ...t.faults(b.orders).map(t.tellFault)];
  },

  /**
   * A picture costs money the moment its answer is out. The API is killed so many ms after that: from when on is it kept,
   * and how wide is the moment in which it has to be painted a second time? 150 ms are the most.
   */
  async paid(S, t) {
    const wrong = [], rows = [];
    for (const after of [0, 20, 50, 150, 300, 600]) {
      const b = t.book(`pd${after}x`), o = b.give('drawing');
      S.calm();
      let seen = null;
      for (const end = Date.now() + 30_000; !seen && Date.now() < end; await sleep(1)) seen = S.outside.list.find((s) => s.what === 'drawing' && s.whole && s.marks.includes(o.v.mark));
      if (!seen) { wrong.push(`  ${after} ms: the picture was never painted`); await b.close(); continue; }
      while (Date.now() < seen.done + after) await sleep(1);
      const late = Date.now() - seen.done;
      await S.restart('crash', { only: ['sid-be'] });
      await b.settle(60_000, t.say); await b.close();
      const n = S.outside.count('drawing', o.v.mark), v = t.verdict(o);
      rows.push(`${late} ms: ${n === 1 ? 'painted once' : `painted ${n} times`}`);
      if ((n !== 1 && late >= 150) || n > 2 || n < 1 || !['once', 'twice'].includes(v)) wrong.push(`${t.tellFault(o)}, killed ${late} ms after the answer was out`);
    }
    t.say(`  the API killed so long after the answer was out: ${rows.join(' | ')}`);
    return wrong;
  },

  /**
   * The owner has the log of a job open on the Server tab while the API restarts, and presses buttons for the PC all the
   * while; the PC has its long question open. The log has to end in order, come back by itself and go on without a gap
   * and without a line twice. An order has to reach the PC once, or the log of the press says that nothing was done there.
   */
  async watched(S, t) {
    const wrong = [], owner = S.visitor(), vault = owner.vault(), folder = path.join(S.home, 'data', 'care');
    if ((await owner.ask('GET', '/api/admin/care/pc', undefined, vault)).http !== 200) { t.say('  this version has no Server tab yet'); return wrong; }
    S.calm();
    const { fakePc } = await import('../pc/fakePc.mjs'), stamp = () => new Date().toISOString();
    for (const how of ['normal', 'plain', 'force', 'crash']) {
      // The job on the Server tab, written by the script, which lives on while the API restarts.
      const id = `${stamp().replace(/[-:.]/g, '')}-restart-${Math.random().toString(16).slice(2, 10).padEnd(8, '0')}`, file = path.join(folder, `${id}.jsonl`);
      let written = 0, on = true;
      const write = (line) => { fs.appendFileSync(file, `${JSON.stringify({ at: stamp(), ...line })}\n`); written += 1; };
      fs.mkdirSync(folder, { recursive: true });
      write({ step: 'start', say: 'Restart', kind: 'restart', ids: ['all'], by: 'script' });
      fs.writeFileSync(path.join(S.run, 'care-busy.json'), JSON.stringify({ busy: { id } }));
      const writer = setInterval(() => write({ step: 'item', say: `line ${written + 1}` }), 100);

      // The page, by the rules of care/follow.js there: on again after 0.3 s when it had heard something, else after 2 s.
      const page = { n: 0, seen: [], ends: [], codes: [], gone: 0, longest: 0, over: null };
      const reading = (async () => {
        while (on && !page.over) {
          let heard = false;
          try {
            const res = await fetch(`${S.base}/api/admin/care/jobs/${id}/events?after=${page.n}`, { headers: { ...vault.headers, accept: 'text/event-stream' } });
            if (!res.ok) { page.codes.push(res.status); await res.body?.cancel(); } else {
              if (page.gone) { page.longest = Math.max(page.longest, Date.now() - page.gone); page.gone = 0; }
              let text = '';
              try {
                for await (const part of res.body) {
                  text += Buffer.from(part).toString();
                  for (let i; (i = text.indexOf('\n\n')) >= 0; text = text.slice(i + 2)) {
                    const line = /^data: (.*)$/m.exec(text.slice(0, i)); if (!line) continue;
                    const d = JSON.parse(line[1]); page.seen.push(d.n); page.n = Math.max(page.n, d.n); heard = true;
                    if (d.end) page.over = d;
                  }
                }
                page.ends.push('in order');
              } catch { page.ends.push('broken'); }
            }
          } catch { /* nobody there */ }
          if (!page.gone) page.gone = Date.now();
          if (!page.over) await sleep(heard ? 300 : 2000);
        }
      })();

      // The PC, with the waits of remote.py: 1.2 to 1.8 s in the first minute without an answer, at once after a quiet one.
      const pc = fakePc(S.base, S.token), had = [], held = [], line = { heard: 0, answers: [], gone: 0, longest: 0, pause: false, broken: 0 };
      let off = null;
      const listening = (async () => {
        for (let tries = 0; on;) {
          if (line.pause) { await sleep(20); continue; }
          const from = Date.now(); off = new AbortController();
          // A question that stays open for a moment is one the server has taken.
          const taken = () => { if (line.gone) { line.longest = Math.max(line.longest, from - line.gone); line.gone = 0; } }, soon = setTimeout(taken, 400);
          try {
            const a = await pc.ask({ signal: off.signal });
            if (a.status !== 200) throw new Error(`${a.status} ${a.code}`);
            if (a.orders?.length) taken();
            for (const o of a.orders ?? []) {
              had.push(o);
              if (o.mode === 'force') { held.push(o); continue; }      // this one it only speaks about when the server is back
              await pc.step(o, 'asked').catch(() => {}); await pc.step(o, 'done').catch(() => {});
            }
            if (a.orders?.length) tries = 0; else if (Date.now() - from < 5000) { line.gone ||= Date.now(); await sleep(2000 * 2 ** Math.min(tries++, 3)); } else tries = 0;
          } catch (err) { if (!on) return; if (line.pause) continue; if (Date.now() - from > 250) line.broken += 1; clearTimeout(soon); line.answers.push(err.message.slice(0, 40)); line.gone ||= from; await sleep(1200 + 600 * Math.random()); } finally { clearTimeout(soon); }
        }
      })();

      // The owner, who presses something else every 0.3 s. The second key ends with the process, so the password is asked for again.
      let key = null;
      const open = async () => { key = (await owner.say('POST', '/api/admin/care/open', { password: S.pass }, vault)).key; };
      await sleep(600); await open();
      const presses = [], names = ['comfyui', 'pictures', 'sound', 'downloads', 'sentinel', 'learning'];
      const pressing = (async () => {
        for (let i = 0; i < 18 && on; i += 1) {
          const press = { program: names[i % 6], do: ['restart', 'stop', 'start'][Math.floor(i / 6)], mode: 'normal' };
          const go = async () => { const r = await owner.ask('POST', '/api/admin/care/pc', press, { headers: { ...vault.headers, 'x-care-key': key }, ms: 8000 }); return { http: r.http, code: r.body?.code ?? r.code, job: r.data?.job?.id ?? r.data?.job }; };
          presses.push(press);
          void (async () => {
            try { Object.assign(press, await go()); if (press.http === 403) { await open(); Object.assign(press, await go(), { again: true }); } } catch (err) { press.http ??= 0; press.cut = err.message.slice(0, 60); }
          })();
          await sleep(300);
        }
      })();

      // Whether the server answers an ordinary call, every 50 ms, each on a line of its own.
      const door = { longest: 0, good: Date.now() }, knock = setInterval(async () => { try { const r = await fetch(`${S.base}/api/health`, { headers: { connection: 'close' }, signal: AbortSignal.timeout(3000) }); await r.arrayBuffer(); if (r.ok) { const now = Date.now(); door.longest = Math.max(door.longest, now - door.good); door.good = now; } } catch { /* away */ } }, 50);
      await sleep(1200);
      // One order is at the PC, and the PC has not said a word about it yet when the server ends.
      const quiet = { program: 'learning', do: 'restart', mode: 'force' };
      presses.push(quiet);
      try { const r = await owner.ask('POST', '/api/admin/care/pc', quiet, { headers: { ...vault.headers, 'x-care-key': key }, ms: 8000 }); Object.assign(quiet, { http: r.http, code: r.code, job: r.data?.job?.id ?? r.data?.job }); } catch (err) { Object.assign(quiet, { http: 0, cut: err.message }); }
      for (const end = Date.now() + 1000; !held.length && Date.now() < end;) await sleep(10);
      if (!held.length) wrong.push(`  ${how}: no order was at the PC when the server ended, so this proved little (${quiet.http} ${quiet.code ?? ''})`);
      // Its line has just broken and it waits for a moment: what is pressed now has not gone out when the server ends.
      line.pause = true; off?.abort(); await sleep(700);
      const restart = S.restart(how, { hold: 8000 });
      await sleep(300); line.pause = false;
      await restart;
      // Now it has done it and says so, to a server that knows nothing of it any more.
      for (const o of held) for (const step of ['asked', 'stopped', 'started', 'done']) for (let tries = 0; tries < 10; tries += 1) { const r = await pc.step(o, step).catch(() => null); if (r?.status === true) break; await sleep(500); }
      await pressing;
      await sleep(6500);                                  // the PC may be in its longest pause
      clearInterval(writer); clearInterval(knock);
      write({ end: 'done', freedBytes: null, code: null, say: 'Done.' });
      for (const end = Date.now() + 8000; !page.over && Date.now() < end;) await sleep(50);
      on = false; off?.abort(); await Promise.race([Promise.all([reading, listening]), sleep(3000)]);
      fs.rmSync(path.join(S.run, 'care-busy.json'), { force: true });

      // The log
      const twice = page.seen.length - new Set(page.seen).size, missing = Array.from({ length: written }, (_, i) => i + 1).filter((n) => !page.seen.includes(n));
      if (page.over?.end !== 'done') wrong.push(`  ${how}: the log on the page did not come to its end (${JSON.stringify(page.over)})`);
      if (twice) wrong.push(`  ${how}: ${twice} lines of the log were sent twice`);
      if (missing.length) wrong.push(`  ${how}: ${missing.length} of ${written} lines of the log are missing, the first is number ${missing[0]}`);
      if (['normal', 'plain'].includes(how) && page.ends[0] !== 'in order') wrong.push(`  ${how}: the stream of the log broke instead of ending`);
      if (['normal', 'plain'].includes(how) && line.broken) wrong.push(`  ${how}: the open question of the PC broke ${line.broken} times instead of being answered`);
      if (page.ends.length < 2) wrong.push(`  ${how}: the stream was not cut, so this proved nothing`);
      t.say(`  ${how}: the log of ${written} lines, ${missing.length} missing, ${twice} twice, back after ${(page.longest / 1000).toFixed(1)} s (${page.ends.join(', ')}${page.codes.length ? `, refused ${page.codes.join(' ')}` : ''})`);

      // The orders
      const sum = { once: 0, 'told that nothing was done': 0, 'told that it went out and nobody knows how it ended': 0, 'not taken, and the owner hears so at once': 0, 'no answer to the press': 0 };
      for (const p of presses) {
        const n = had.filter((o) => o.program === p.program && o.do === p.do && o.mode === p.mode).length, what = `${how}: ${p.do} ${p.program}`;
        if (n > 1) wrong.push(`  ${what}: the PC got it ${n} times`);
        if (p.http !== 202) { if (n && p.http) wrong.push(`  ${what}: refused with ${p.http} ${p.code}, and the PC got it all the same`); sum[p.http ? 'not taken, and the owner hears so at once' : 'no answer to the press'] += 1; continue; }
        const log = await owner.ask('GET', `/api/admin/care/jobs/${p.job}/events?after=0`, undefined, { ...vault, ms: 10_000 }).catch((err) => ({ text: err.message })), last = [...(log.text ?? '').matchAll(/^data: (.*)$/gm)].map((m) => JSON.parse(m[1])).findLast((l) => l.end);
        if (!last) { wrong.push(`  ${what}: its log never ends: ${(log.text ?? '').slice(-120)}`); continue; }
        const nothing = /nothing (was|has been) done/i.test(last.say);
        if (p === quiet) t.say(`  ${how}: the order that was just at the PC: it got it ${n} times, the log ends with ${last.end}: "${last.say}"`);
        if (last.end === 'done' && n === 1) sum.once += 1;
        else if (!n && nothing) sum['told that nothing was done'] += 1;
        // Written down before the answer goes out, and that can still be lost on its way: then the PC got it once or not at all.
        else if (/after the order had gone out/.test(last.say)) sum['told that it went out and nobody knows how it ended'] += 1;
        else wrong.push(`  ${what}: the PC got it ${n} times, and its log ends with ${last.end}: "${last.say}"`);
      }
      t.say(`  ${how}: ${presses.length} presses: ${Object.entries(sum).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ')}. The PC listened again after ${(line.longest / 1000).toFixed(1)} s (${line.answers.join(', ') || 'never refused'}). Ordinary calls went unanswered for ${(door.longest / 1000).toFixed(1)} s`);
      await S.hands.ready?.(`${S.base}/api/health`);
    }
    return wrong;
  },

  /**
   * The button itself, with the real scripts/care.sh and the real PM2 behind it: in the middle of work, pressed twice, for
   * one program alone, with a program that was stopped on purpose, and with the API killed while the script is at work. Each
   * program has to be restarted once and not more, the log has to end as it should, and no order may get lost.
   */
  async button(S, t) {
    const wrong = [], B = await atButtons(S, t, wrong);
    if (!B) return wrong;
    const { round, press, follow, counts, far, ALL } = B;

    const { bad, orders } = await around(S, t, 'bu', [...MIX, 'cut'], 2500, async () => { far(await round('everything, pressed twice', 'all', ALL, { twice: true }), 'everything'); });
    wrong.push(...bad, ...orders.filter((o) => o.state === 'cut').map((o) => `  ${o.kind}: its line broke, though what is at work may end first`));
    // Two of the three don't answer calls, so nobody may notice anything.
    const alone = await round('the consumer alone', 'sid-be-consumer', { 'sid-be-consumer': 1 });
    if (alone?.gap > 1500) wrong.push(`  the consumer alone: calls went unanswered for ${(alone.gap / 1000).toFixed(1)} s`);
    await round('the API alone', 'sid-be', { 'sid-be': 1 });

    await S.hands.stop('sid-be-editor');
    const r = await round('everything, with the editor stopped on purpose', 'all', { 'sid-be': 1, 'sid-be-consumer': 1, 'face-service': 1 });
    if (r && r.after['sid-be-editor'].status !== 'stopped') wrong.push(`  the editor was stopped on purpose, and now it is "${r.after['sid-be-editor'].status}"`);
    await press('sid-be-editor').then((p) => p.job && follow(p.job));
    if ((await counts())['sid-be-editor'].status !== 'online') wrong.push('  the button for the editor alone did not start it');

    // The script is no child of the API, so it has to go on. PM2 starts the killed API, and the script once more after that.
    const end = await around(S, t, 'bk', ['chat', 'learn', 'join', 'video'], 1500, () => round('everything, and the API is killed meanwhile', 'all', { ...ALL, 'sid-be': 2 }, { during: async () => { await sleep(1500); await S.restart('crash', { only: ['sid-be'] }); } }));
    return [...wrong, ...end.bad];
  },

  /**
   * The buttons for force: everything is killed in the middle of work with all it has started, and comes back once. Also
   * while a restart in order waits for what is at work, and when PM2 lets a program wait because it fell many times.
   */
  async atonce(S, t) {
    const wrong = [], B = await atButtons(S, t, wrong);
    if (!B) return wrong;
    const { round, press, follow, force, hear, counts, far, ALL } = B, off = { 'sid-be': 1, 'sid-be-consumer': 1, 'face-service': 1 };
    const one = await around(S, t, 'fo', MIX, 2500, async () => far(await round('by force, everything', 'all', ALL, { mode: 'force' }), 'by force'));
    wrong.push(...one.bad);

    // It can only be forced while something is waited for, so work is ordered anew until that is so.
    const whileWaiting = async (title, tag, kinds, want, more = {}) => {
      let said = null;
      for (let i = 0; i < 3 && said?.http !== 202; i += 1) {
        const two = await around(S, t, `${tag}${i}`, kinds, 700, async () => {
          far(await round(title, 'all', want, { ...more, during: async ({ job }) => {
            if (await hear(job, (l) => l.step === 'wait', 20_000)) said = await force(job).catch((err) => ({ http: err.message }));
            t.say(`  "Force it now" was answered with ${said?.http ?? 'nothing'} ${said?.code ?? ''}`);
          } }), title);
        });
        wrong.push(...two.bad);
      }
      if (said?.http !== 202) wrong.push(`  ${title}: nothing was waited for in three tries, so this proved nothing (${said?.http ?? 'no answer'} ${said?.code ?? ''})`);
    };
    await whileWaiting('in order, and then "Force it now"', 'fw', ['chat', 'chat', 'cut', 'join', 'tool', 'video', 'learn'], ALL);
    const late = await press('sid-be-consumer').then(async (p) => { await follow(p.job); return force(p.job); }), none = await force('20270101T000000000Z-restart-00000000');
    if (late.http !== 409 || none.http !== 404) wrong.push(`  forcing one that is over was answered with ${late.http} ${late.code ?? ''}, one that never was with ${none.http} ${none.code ?? ''}`);

    /** Falls, one after the other: PM2 waits longer before each new start. */
    const fall = async (names, times) => {
      for (let i = 0; i < times; i += 1) {
        await S.hands.look(); const old = names.map(S.hands.pid); S.hands.crash(names);
        for (const end = Date.now() + 25_000; Date.now() < end; await sleep(100)) { await S.hands.look(); if (names.every((n, k) => S.hands.pid(n) && S.hands.pid(n) !== old[k] && S.hands.known(n).status === 'online')) break; }
      }
      await S.hands.ready(`${S.base}/api/health`);
    };
    await fall(['sid-be', 'sid-be-consumer'], 10);
    far(await round('by force, after ten falls', 'all', { ...ALL, 'sid-be': [1, 2], 'sid-be-consumer': [1, 2] }, { mode: 'force' }), 'by force after ten falls');
    for (const mode of ['normal', 'force']) {
      const name = 'sid-be-consumer';
      await fall([name], 11);
      await S.hands.look(); const old = S.hands.pid(name); S.hands.crash([name]); await sleep(300); await S.hands.look();
      const status = S.hands.known(name).status, from = Date.now(); let took = Infinity;
      await round(`the consumer alone, ${mode}, while PM2 says "${status}"`, name, { [name]: [1, 2] }, { mode, during: async () => { for (const end = from + 30_000; Date.now() < end; await sleep(100)) { await S.hands.look(); if (S.hands.pid(name) && S.hands.pid(name) !== old && S.hands.known(name).status === 'online') { took = Date.now() - from; return; } } } });
      t.say(`  it was back ${(took / 1000).toFixed(1)} s after the button was pressed; PM2 alone would have waited 8.6 s`);
      if (status !== 'waiting restart') wrong.push(`  ${mode}: PM2 did not wait ("${status}"), so this proved nothing`);
      if (took > 7000) wrong.push(`  ${mode}: the button did not end the wait of PM2`);
      const first = S.hands.pid(name); await sleep(9000); await S.hands.look();
      if (S.hands.pid(name) !== first) wrong.push(`  ${mode}: the old wait of PM2 started it once more`);
    }

    await S.hands.stop('sid-be-editor');
    await round('by force, with the editor stopped on purpose', 'all', off, { mode: 'force', within: 60_000 });
    await whileWaiting('in order, then "Force it now", with the editor stopped on purpose', 'fs', ['chat', 'chat', 'join', 'video', 'learn'], off);
    if ((await counts())['sid-be-editor'].status !== 'stopped') wrong.push('  the editor was stopped on purpose, and force started it');
    await press('sid-be-editor', 'force').then((p) => p.job && follow(p.job));
    if ((await counts())['sid-be-editor'].status !== 'online') wrong.push('  the button for the editor alone did not start it');
    return wrong;
  },

  /**
   * A new version whose editor can't even be loaded, brought by the real button: PM2 calls such a program online. The
   * button has to see it and to go back by itself, and everything works as before. First a good version, else nobody
   * would know whether this stand can deploy at all.
   */
  async goesback(S, t) {
    const wrong = [], D = await deploys(S, t, wrong);
    if (!D || !await D.goes('a good version', () => {})) return wrong;
    // The first one ends by itself (helpers/start.js), so PM2 starts it again and again. Of the second one nothing runs that could end it.
    await D.fails('the editor asks for something that is not there', 'sid-be-editor', 'workers/editor.js', "import { notThere } from '../helpers/logger.js';");
    await D.fails('the first file of the editor fails', 'sid-be-editor', 'workers/videoEditor.js', "throw new Error('made to fail');");
    return wrong;
  },

  /** A version that needs 40 seconds to start and is healthy has to go through. Then one whose consumer can't be loaded, and back to the slow one. */
  async slowstart(S, t) {
    const wrong = [], D = await deploys(S, t, wrong), slow = 'await new Promise((done) => { setTimeout(done, 40_000); });';
    S.holdsBack?.('a version that is slow on purpose');
    if (!D || !await D.goes('editor and consumer need 40 s to start', (put) => { put('workers/editor.js', slow); put('consumers/consumer.js', slow); })) return wrong;
    await D.fails('the consumer asks for something that is not there', 'sid-be-consumer', 'consumers/consumer.js', "import { notThere } from '../helpers/logger.js';");
    return wrong;
  },

  /**
   * What does a page get to know of the gap? The same restarts, seen through an Nginx that passes everything on, as in
   * front of the real server. Once with one address behind it, once with a name that has two, as "localhost" may have:
   * there Nginx leaves an address alone for ten seconds after a failure, and both fail while the server is away.
   */
  async front(S, t) {
    const wrong = [], to = Number(new URL(S.base).port), fronts = [];
    if (!nginxThere()) return ['  this needs Nginx'];
    const six = await fetch(`http://[::1]:${to}/api/health`).then((r) => r.ok, () => false);
    if (!six) t.say('  the server does not answer on [::1] here, so a name with two addresses could not be tried');
    try {
      for (const [title, hosts] of [['one address', ['127.0.0.1']], ...(six ? [['a name with two addresses', ['127.0.0.1', '[::1]']]] : [])]) fronts.push({ title, known: hosts.length > 1, ...(await startFront({ run: S.run, port: to + 20 + fronts.length, to, hosts })) });
      for (const how of ['normal', 'force']) for (const f of fronts) {
        await sleep(11_000); S.calm();                     // what Nginx remembers of the restart before is over by then
        const v = visitor({ base: f.base, vault: S.vault }); v.mark = `mark-${t.PORT}${how[0]}${fronts.indexOf(f)}-1`;
        const { run } = await v.say('POST', '/api/swarm/messages', { text: `a slow answer please, take your time ${v.mark}` }), url = `/api/swarm/runs/${run.runId}/events?after=0`;
        // A page that listens. EventSource comes back by itself after a broken line (3 s in Chrome, or what the server says), but never after another answer than 200.
        const page = (async () => {
          let end, wait = 3000;
          try { const res = await fetch(f.base + url, { headers: v.headers() }); let text = ''; for await (const part of res.body) text += Buffer.from(part).toString('utf8'); end = 'ended in order'; wait = Number(/^retry: (\d+)/m.exec(text)?.[1] ?? wait); } catch (err) { end = `broke off (${err.cause?.code ?? err.message})`; }
          await sleep(wait);
          const r = await fetch(f.base + url, { headers: v.headers(), signal: AbortSignal.timeout(5000) }).then(async (x) => { await x.body?.cancel(); return x.status; }, (err) => err.cause?.code ?? err.name);
          return `${end}, and ${(wait / 1000).toFixed(0)} s later it got ${r}`;
        })();
        // An order whose answer comes on its own line, in the middle of its work.
        const end = watchFront(f.base); await sleep(1000);
        const order = S.kinds.cut.order(v).then(() => 'got its answer', (err) => (err instanceof Refused ? `got ${err.http}: ${err.message.replace(/\s+/g, ' ').slice(0, 90)}` : `broke off (${err.message})`));
        await sleep(300);
        await S.restart(how, { hold: 8000 });
        await sleep(13_000);
        const seen = seenThrough(await end()), title = `${how}, ${f.title}`;
        t.say(`  ${title}: no good answer for ${(seen.away / 1000).toFixed(1)} s, ${seen.bad} of ${seen.all} calls; a bad one took ${seen.slowest} ms at most, a good one ${seen.longest} ms`);
        for (const [k, n] of Object.entries(seen.kinds)) t.say(`      ${n} × ${k}`);
        t.say(`      an order on its own line ${await order}; a page that listens: ${await Promise.race([page, sleep(30_000).then(() => 'still the same line')])}`);
        if (!seen.bad) wrong.push(`  ${title}: nothing was refused, so this proved nothing`);
        // How the real one is written nobody of us can see, so the second form is told and doesn't count as a fault of the server.
        if (seen.away > 5000) { if (f.known) t.say(`  LOOK HERE: with two addresses the site is away for ${(seen.away / 1000).toFixed(1)} s, though the server was back long before`); else wrong.push(`  ${title}: away for ${(seen.away / 1000).toFixed(1)} s, 5 were agreed`); }
      }
      for (const f of fronts) { const words = f.log().split('\n').map((l) => /\[error\][^:]*: \*\d+ ([^,]*?)(?: \(\d+: ([^)]*)\))?(?: while ([a-z ]+))?,/.exec(l)?.slice(1).filter(Boolean).join(', ')).filter(Boolean); t.say(`  what Nginx wrote, ${f.title}: ${Object.entries(words.reduce((o, w) => ({ ...o, [w]: (o[w] ?? 0) + 1 }), {})).map(([w, n]) => `${n} × ${w}`).join(' | ') || 'nothing'}`); }
    } finally { for (const f of fronts) await f.close(); }
    return wrong;
  },

  /**
   * The log of the database is put into its file by a thread of the API. The API is killed while that happens, again and
   * again, and many visitors press a heart all the while: whoever heard a yes stands in the database, the database is
   * whole, and the thread works again in the next process. After ends in order the counts of the calls are complete too.
   */
  async ledger(S, t) {
    const wrong = [], file = path.join(S.home, 'data', 'sid.db'), { PLAYABLE } = await import('../../services/games/playable.js'), games = [...PLAYABLE];
    const db = S.db(), there = db.prepare('SELECT COUNT(*) n FROM game_likes WHERE game = ? AND whoHash = ?'), who = (v) => createHash('sha256').update(`likes:browser:${v.key}`).digest();
    const counted = () => db.prepare("SELECT COALESCE(SUM(calls), 0) n FROM api_metrics WHERE endpoint LIKE '%games/like%'").get().n;
    const yes = [], no = {}, before = counted();
    let on = true, rest = false, busy = 0, answered = 0, cut = 0, biggest = 0, checked = 0, n = 0;
    const writers = Promise.all(Array.from({ length: 12 }, async () => {
      while (on) {
        if (rest) { await sleep(20); continue; }
        const v = S.visitor(), game = games[(n += 1) % games.length];
        busy += 1;
        try {
          const r = await v.ask('POST', '/api/games/like', { game, on: true }, { ms: 15_000 }); answered += 1;
          if (r.http === 200 && r.data?.mine === true) yes.push({ v, game }); else { const k = `${r.http} ${r.code ?? ''}`; no[k] = (no[k] ?? 0) + 1; }
        } catch (err) { if (err.message !== 'ECONNREFUSED') cut += 1; await sleep(40); }
        busy -= 1;
        await sleep(15);
      }
    }));
    const look = (title) => {
      const some = yes.slice(checked), lost = some.filter(({ v, game }) => there.get(game, who(v)).n !== 1).length, whole = db.pragma('quick_check', { simple: true });
      checked += some.length;
      try { biggest = Math.max(biggest, fs.statSync(`${file}-wal`).size); } catch { /* none */ }
      if (lost) wrong.push(`  ${title}: ${lost} of ${some.length} hearts that got a yes are not in the database`);
      if (whole !== 'ok') wrong.push(`  ${title}: the database is not whole: ${String(whole).slice(0, 200)}`);
      return some.length;
    };
    try {
      await sleep(1500);
      if (look('before any restart') < 20 || wrong.length) { wrong.push(`  only ${yes.length} hearts got a yes before the first restart (${JSON.stringify(no)}), so this can prove nothing`); return wrong; }
      const from = S.hands.written?.() ?? 0;
      for (let i = 1; i <= 4; i += 1) { await sleep(600 + 900 * Math.random()); await S.restart('normal', { hold: 3000 }); look(`normal ${i}`); }
      rest = true;
      for (const end = Date.now() + 20_000; busy && Date.now() < end;) await sleep(50);
      for (const end = Date.now() + 15_000; counted() - before < answered && Date.now() < end;) await sleep(300);
      const calls = counted() - before, ends = S.hands.ends?.('sid-be', from) ?? [];
      t.say(`  4 restarts in order: ${answered} calls were answered, ${calls} are counted, ${cut} broke off; the API ended with ${[...new Set(ends)].join(', ') || 'nothing in the log of PM2'}`);
      if (calls < answered || calls > answered + cut) wrong.push(`  in order: ${answered} calls were answered and ${calls} are counted`);
      if (ends.some((e) => !e.startsWith('0'))) wrong.push(`  in order: the API did not end well each time: ${ends.join(', ')}`);

      rest = false; let hits = 0, kills = 0;
      for (let i = 0; i < 10; i += 1) {
        await sleep(1200);
        // Every other time at the very moment the thread writes into the file.
        if (i % 2 === 0) { const was = fs.statSync(file).mtimeMs; for (const end = Date.now() + 6000; Date.now() < end; await sleep(1)) if (fs.statSync(file).mtimeMs !== was) { hits += 1; break; } } else await sleep(1500 * Math.random());
        await S.restart(i % 5 === 4 ? 'force' : 'crash', i % 3 === 2 ? {} : { only: ['sid-be'] }); kills += 1;
        look(`kill ${kills}`);
      }
      await sleep(6000); look('at the end');
      const words = fs.readFileSync(S.log, 'utf8'), fails = (words.match(/The thread for the log of the database fails|database\/write\.js ended/g) ?? []).length;
      if (fails) wrong.push(`  the thread for the log failed ${fails} times`);
      if (!hits) wrong.push('  the thread never wrote while this looked, so the kills proved nothing about it');
      if (biggest > 64 * 1024 * 1024) wrong.push(`  the log of the database grew to ${Math.round(biggest / 1e6)} MB`);
      t.say(`  ${kills} kills, ${hits} of them while the thread wrote: ${yes.length} hearts got a yes, each of them was looked for; the database is whole; its log had ${(biggest / 1e6).toFixed(1)} MB at most; refused: ${JSON.stringify(no)}; ${cut} broke off`);
    } finally { on = false; await writers; }
    return wrong;
  },

  /** A file half sent: the page goes on with the next piece after a restart of each kind. */
  async half(S, t) {
    const wrong = [], bytes = fs.readFileSync(S.clips.one);
    for (const how of ['normal', 'force', 'crash']) {
      const v = S.visitor();
      try {
        const begun = await v.say('POST', '/api/editor/media', { name: 'clip.mp4', bytes: bytes.length, type: 'video/mp4', fingerprint: `${v.key}` }), size = begun.media.chunkBytes, all = Math.ceil(bytes.length / size);
        const piece = (i) => v.say('PUT', `/api/editor/media/${begun.media.id}/chunks/${i}`, Buffer.from(bytes.subarray(i * size, (i + 1) * size)), { headers: { 'content-type': 'application/octet-stream' } });
        await piece(0);
        const late = all > 1 ? piece(1).catch((err) => err) : null;
        await S.restart(how, { hold: 8000 });
        await late;
        const again = await v.say('POST', '/api/editor/media', { name: 'clip.mp4', bytes: bytes.length, type: 'video/mp4', fingerprint: `${v.key}` });
        if (again.media.id !== begun.media.id) wrong.push(`  ${how}: the upload began again from nothing`);
        for (let i = 0; i < all; i += 1) if (!again.received.includes(i)) await v.say('PUT', `/api/editor/media/${again.media.id}/chunks/${i}`, Buffer.from(bytes.subarray(i * size, (i + 1) * size)), { headers: { 'content-type': 'application/octet-stream' } });
        await v.say('POST', `/api/editor/media/${again.media.id}/complete`);
        let status; for (const end = Date.now() + 60_000; Date.now() < end; await sleep(400)) { const r = await v.ask('GET', `/api/editor/media/${again.media.id}`).catch(() => null); status = (r?.data?.media ?? r?.data)?.status; if (['ready', 'failed'].includes(status)) break; }
        if (status !== 'ready') wrong.push(`  ${how}: the file ended as "${status}"`);
      } catch (err) { wrong.push(`  ${how}: ${err instanceof Refused ? 'refused, ' : err instanceof Cut ? 'line broke, ' : ''}${err.message.slice(0, 200)}`); }
    }
    // A whole upload in one request, cut in the middle: its half must not stay on the disk.
    const folder = path.join(S.home, 'data', 'combine-uploads'), v = S.visitor(), before = fs.readdirSync(folder).length;
    const slow = new ReadableStream({ async start(c) { const e = new TextEncoder(); c.enqueue(e.encode('--x\r\nContent-Disposition: form-data; name="file"; filename="clip.mp4"\r\nContent-Type: video/mp4\r\n\r\n')); for (let i = 0; i < 40; i += 1) { try { c.enqueue(new Uint8Array(20_000)); } catch { return; } await sleep(250); } try { c.enqueue(e.encode('\r\n--x--\r\n')); c.close(); } catch { /* gone */ } } });
    const sent = fetch(`${S.base}/api/combine/upload`, { method: 'POST', duplex: 'half', headers: v.headers({ 'content-type': 'multipart/form-data; boundary=x' }), body: slow }).then((r) => r.status, () => 'cut');
    await sleep(1500);
    await S.restart('force');
    const what = await sent;
    await sleep(1500);
    if (what !== 'cut') wrong.push(`  the upload was not in the middle of anything (${what}), so this proved nothing`);
    const files = () => fs.readdirSync(folder), halves = files().filter((f) => f.startsWith('.half-')), left = files().length - before - halves.length;
    if (left > 0) wrong.push(`  ${left} half upload(s) stay on the disk after a force restart, under the name of a whole one`);
    // Nobody may take away what somebody still writes, so a half has to be old. Here it is an hour old at once.
    for (const f of halves) fs.utimesSync(path.join(folder, f), new Date(Date.now() - 3_600_000), new Date(Date.now() - 3_600_000));
    await S.restart('plain');
    for (const end = Date.now() + 20_000; files().some((f) => f.startsWith('.half-')) && Date.now() < end;) await sleep(300);
    const stay = files().filter((f) => f.startsWith('.half-')).length;
    if (stay) wrong.push(`  ${stay} half upload(s) from an hour ago stay on the disk after the next start`);
    if (!halves.length && left <= 0) wrong.push('  the kill left nothing of the upload at all, so this proved nothing about halves');
    t.say(`  the half of an upload: ${halves.length} marked as a half after the kill, ${stay} after the next start`);
    return wrong;
  },

  /** 200 pages that listen to runs, all cut at once: every one has to be back and to hear the end. */
  async streams(S, t) {
    const wrong = [], b = t.book('st'), v = S.visitor();
    S.calm();
    const run = await v.say('POST', '/api/swarm/messages', { text: `a slow answer please, take your time ${v.mark = `mark-${t.PORT}st-1`}` }), id = run.run.runId;
    const pages = Array.from({ length: 200 }, (_, i) => ({ i, ended: false, back: 0, cuts: 0, longest: 0, last: 0, refused: 0 }));
    let on = true;
    const listen = async (p) => {
      for (let wait = 1000; on && !p.ended;) {
        const from = Date.now();
        try {
          const res = await fetch(`${S.base}/api/swarm/runs/${id}/events?after=${p.last}`, { headers: v.headers({ 'x-real-ip': `10.77.${p.i % 40}.${(p.i / 40) | 0}` }) });
          if (res.status !== 200) { p.refused += 1; await res.body?.cancel(); await sleep(wait); continue; }
          if (p.gone) { p.back += 1; p.longest = Math.max(p.longest, Date.now() - p.gone); p.gone = 0; }
          let text = '';
          for await (const part of res.body) {
            text += Buffer.from(part).toString('utf8');
            for (let at; (at = text.indexOf('\n\n')) >= 0; text = text.slice(at + 2)) { const f = text.slice(0, at), n = /^id: (\d+)/m.exec(f)?.[1]; if (n) p.last = Number(n); if (/"run\.(done|failed|stopped)"/.test(f) || /^event: end/m.test(f)) p.ended = true; }
            if (p.ended) break;
          }
        } catch { /* cut */ }
        if (!p.ended && on) { p.cuts += 1; p.gone ||= from > Date.now() - 50 ? from : Date.now(); await sleep(wait); }
      }
    };
    const all = Promise.all(pages.map(listen));
    await sleep(2500);
    await S.restart('normal', { hold: 1500 });
    await Promise.race([all, sleep(90_000)]);
    on = false;
    const ended = pages.filter((p) => p.ended).length, back = pages.filter((p) => p.cuts && p.back).length, cut = pages.filter((p) => p.cuts).length, longest = pages.map((p) => p.longest).sort((x, y) => x - y);
    t.say(`  200 streams: ${cut} were cut, ${back} came back by themselves after ${(longest[100] / 1000).toFixed(1)} s as a rule and ${(longest.at(-1) / 1000).toFixed(1)} s at most, ${ended} heard the end`);
    if (cut < 180) wrong.push(`  only ${cut} of 200 streams were open when the server went, so this proved nothing`);
    if (ended < 200) wrong.push(`  only ${ended} of 200 pages heard the end of the run`);
    await b.close();
    return wrong;
  },

  /** 24 people in three arenas of eight, and 24 in one: eight play, sixteen watch. */
  async match(S, t) {
    const wrong = [];
    for (const how of ['normal', 'force']) {
      const v = S.visitor(), rooms = [];
      try {
        for (let i = 0; i < 2; i += 1) rooms.push(await openMatch(S, v, { game: 'tin-tanks', seats: 6 }));
        rooms.push(await openMatch(S, v, { game: 'ribbon-arena', seats: 8, watchers: 16 }));
      } catch (err) { wrong.push(`  ${how}: the match did not begin: ${err.message.split('\n')[0]}`); continue; }
      await sleep(1500);
      await S.restart(how, { hold: 6000 });
      for (const end = Date.now() + 30_000; Date.now() < end && !rooms.every((m) => m.all.every((p) => p.back > 0 && !p.busy)); await sleep(200));
      const states = await Promise.all(rooms.map((m) => m.look())), people = rooms.flatMap((m) => m.all), back = people.filter((p) => p.back).length;
      t.say(`  ${how}: ${back} of ${people.length} people are back, the last after ${(Math.max(...rooms.map((m) => m.longest)) / 1000).toFixed(1)} s`);
      states.forEach((s, i) => { if (s.state !== 'done') wrong.push(`  ${how}: room ${i + 1}: ${s.state}, ${s.say}`); });
      await Promise.all(rooms.map((m) => m.close()));
    }
    return wrong;
  },

  /**
   * How long is the site away? For three kinds of visitors, one after the other: callers who come on
   * a new connection each time, as behind a proxy that keeps none; three connections that stay open
   * and are always in use, which a server that waits for them never sees end; and three open tabs
   * that listen to several streams at once: a chat, a training and a video from the PC.
   */
  async away(S, t) {
    const wrong = [], KINDS = { 'a new connection for each call': null, 'connections that stay open': () => S.keepers(3), 'tabs that listen to three streams': () => tabs(S, 3) };
    for (const how of ['normal', 'force']) for (const [who, begin] of Object.entries(KINDS)) {
      const gaps = [], refused = [], back = [], own = [];
      for (let i = 0; i < 3; i += 1) {
        await sleep(1200); S.calm();
        const stop = await begin?.();
        await sleep(600); S.pulse();
        const r = await S.restart(how, { hold: 15_000 });
        await sleep(500);
        const p = S.pulse();
        if (stop) await sleep(3500);
        const k = await stop?.();
        gaps.push(Math.max(p.gap, k?.gap ?? 0)); own.push(gaps.at(-1) - r.pause); refused.push(p.refused); if (k?.back) back.push(...k.back);
      }
      gaps.sort((x, y) => x - y); own.sort((x, y) => x - y); back.sort((x, y) => x - y);
      const say = `${how}, ${who}`, lost = back.filter((ms) => ms === Infinity).length;
      t.say(`  ${say}: away for ${(gaps[1] / 1000).toFixed(1)} s as a rule, ${(gaps[2] / 1000).toFixed(1)} s at most, ${Math.round(refused.reduce((x, y) => x + y) / 3)} calls refused (20 come in a second)${own[2] < gaps[2] ? `; without the wait of PM2, which grows with each fall, ${(own[1] / 1000).toFixed(1)} s as a rule and ${(own[2] / 1000).toFixed(1)} s at most` : ''}${back.length ? `; ${back.length - lost} of ${back.length} streams came back, after ${(back[back.length >> 1] / 1000).toFixed(1)} s as a rule` : ''}`);
      if (own[2] > 5000) wrong.push(`  ${say}: away for ${(own[2] / 1000).toFixed(1)} s, 5 were agreed`);
      if (lost) wrong.push(`  ${say}: ${lost} streams did not come back by themselves`);
    }
    return wrong;
  },

  /** The same with one page open that listens to a job, as in life. */
  async page(S, t) {
    const v = S.visitor(), stop = new AbortController();
    const { jobId } = await v.say('POST', '/api/ai-video/generate', { prompt: 'A red kite', provider: 'optimized', mode: 'preview' });
    fetch(`${S.base}/api/events/job/${jobId}`, { headers: v.headers(), signal: stop.signal }).then(async (r) => { for await (const _ of r.body) void _; }).catch(() => {});
    await sleep(800); S.pulse();
    await S.restart('normal', { hold: 15_000 });
    await sleep(400); stop.abort();
    const p = S.pulse();
    t.say(`  away for ${(p.gap / 1000).toFixed(1)} s, ${p.refused} calls refused`);
    return p.gap > 5000 ? [`  away for ${(p.gap / 1000).toFixed(1)} s with one page open, 5 were agreed`] : [];
  },
};
