// Ollama is in use at the very moment of the press, or was a moment ago. Nobody names it. Does the press leave it?
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const HEAD = '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode\n', BLOB = '/usr/share/ollama/.ollama/models/blobs/sha256-1';
const line = (n, here, there, inode) => `   ${n}: ${here} ${there} 01 00000000:00000000 00:00000000 00000000  1000        0 ${inode} 1 0 100 0 0 10 0\n`;
const both = HEAD + line(1, '0100007F:C350', '0100007F:2CAA', 777) + line(2, '0100007F:2CAA', '0100007F:C350', 778);
const runner = (b) => { b.process(501, ['/usr/local/bin/ollama', 'runner', '--model', BLOB, '--port', '40001'], { open: [BLOB], exe: '/usr/local/bin/ollama' }); b.put('/proc/501/cgroup', '0::/system.slice/ollama.service\n'); };
const CASES = {
  'a program asks it right now': [(b) => { b.put('/proc/net/tcp', both); b.process(70, ['python3', 'x.py'], { open: ['socket:[777]'] }); runner(b); }, true],
  'somebody at a terminal talks to it': [(b) => { b.put('/proc/net/tcp', both); b.process(71, ['ollama', 'run', 'llama3'], { open: ['socket:[777]'], exe: '/usr/local/bin/ollama' }); b.put('/proc/71/cgroup', '0::/user.slice/user-1000.slice/session-4.scope\n'); runner(b); }, true],
  'somebody at a terminal has it open and asks nothing': [(b) => { b.process(71, ['ollama', 'run', 'llama3'], { exe: '/usr/local/bin/ollama' }); b.put('/proc/71/cgroup', '0::/user.slice/user-1000.slice/session-4.scope\n'); }, true],
  'another computer asks it right now': [(b) => { b.put('/proc/net/tcp', HEAD + line(1, '0A00000A:2CAA', '0B00000A:C350', 778)); runner(b); }, true],
  'a program reads one of its files right now': [(b) => b.process(72, ['python3', 'y.py'], { open: [BLOB] }), true],
  'a model is loaded since the last question, nobody is connected': [runner, null],
  'it was asked a moment ago and nothing is left of it': [(b) => fs.utimesSync(b.at(BLOB), new Date(), new Date()), null],
  'nobody uses it': [() => {}, false],
};
for (const [what, [plant, stays]] of Object.entries(CASES)) test(what, async () => {
  const b = furnish(); b.pm2(); plant(b);
  const job = await b.job('clean', 'ollama'), there = b.there(BLOB), l = job.lines.filter((x) => x.step === 'ollama').at(-1);
  console.log(`${process.env.UN.split('/').at(-1)} | ${what} -> ${there ? 'stays' : 'GONE'} | ${l?.say}`);
  if (stays !== null) assert.equal(there, stays);
});
