// Docker answers everything but the age of its images (a newer store has no such time): is that a doubt, or can nothing ever go?
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { box } = await import(`${at}/care/box.mjs`);
const ID = (c) => `sha256:${c.repeat(64)}`;
for (const [what, age] of [['the age is told', `cut -d' ' -f1 "$F" | sed 's/$/ 1700000000/'`], ['the age is refused', `echo 'template parsing error: map has no entry for key "LastTagTime"' >&2; exit 1`]]) test(`Docker: ${what}`, async () => {
  const b = box(); for (const n of ['systemctl', 'dpkg', 'dpkg-query', 'apt-get']) b.tool(n, 'exit 0'); b.pm2();
  b.folder('/var/lib/docker/containers'); b.process(40, ['/usr/bin/dockerd', '-H', 'fd://']);
  b.put('/images', `${ID('a')} postgres ${ID('1')}\n${ID('b')} redis ${ID('2')}`); b.put('/unused', '1.5GB (60%)');
  b.tool('docker', `F="${b.R}/images"; case "$1 \${2-}" in
  "ps -aq") echo c1 ;;
  "inspect --type") echo "${ID('b')}" ;;
  "image ls") if [[ $3 == -q ]]; then cut -d' ' -f1 "$F"; else cat "$F"; fi ;;
  "image inspect") ${age} ;;
  "system df") echo "Images|$(cat "${b.R}/unused")"; echo "Build Cache|200MB" ;;
  "info --format") echo overlay2 ;;
  "image prune") echo "0B" >"${b.R}/unused" ;;
  esac`);
  const i = JSON.parse(b.care(['advice']).out).items.find((x) => x.id === 'docker-unused'); const r = await b.job('clean', 'docker-unused');
  console.log(`${what} -> can ${i.can}, ${i.advice?.verdict}: ${i.advice?.why} | the press: ${r.end}`); assert.equal(i.can, true); assert.equal(r.end, 'done');
});
