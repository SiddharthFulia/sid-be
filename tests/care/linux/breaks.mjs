// Are the tests of scripts/care.sh awake? This breaks a copy of it on purpose, one thing at a time, and looks
// whether they turn red. Each fault is one that would matter: something goes that should stay, or the site stays down.
// Some minutes on purpose, two side by side. It prints a line for each.   node tests/care/linux/breaks.mjs [only]
// With `texts` it breaks nothing and only names those that no longer find what they would change.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const from = process.cwd(), only = process.argv[2], to = fs.mkdtempSync(path.join(os.tmpdir(), 'breaks-'));
const CASES = [
  ['it does not look who has a file open', 'clean', (s) => s.replace(/^not_open\(\) \{$/m, 'not_open() {\n  INODES=(); return 0')],
  ['a look that was cut off counts as nobody', 'clean', (s) => s.replace('  WHY=$UNSEEN\n  return 1\n}', '  USES=()\n  return 0\n}')],
  ['the lock is not asked', 'api', (s) => s.replace('if flock -n 9; then return 0; fi', 'return 0')],
  ['links are followed', 'clean', (s) => s.replace(/^fine\(\) \{.*$/m, (l) => `${l}\n  return 0`)],
  ['it does not go back when the API does not answer', 'deploy', (s) => s.replace("then go_back 'The new version does not answer.'; return; fi", 'then :; fi')],
  ['the packages are not put back', 'deploy', (s) => s.replace('! mv -T -- "$CARE/before" "$APP/node_modules" 2>/dev/null', 'false')],
  ['it does not see that PM2 has started something meanwhile', 'deploy', (s) => s.replace(/then RESTARTED=yes; fi/, 'then :; fi')],
  ['an old leftover counts as the good version', 'deploy', (s) => s.replace('&& ! { [[ $VERSION == "$OLD" ]] && is_well; }', '')],
  ['the trash writes over something of the same name', 'home', (s) => s.replace("if [[ -e $HOME/$TITLE || -L $HOME/$TITLE ]]; then stop REFUSED 'Something of that name is in the home folder again, so it stays in the trash.'; return; fi", '').replace('if [[ -e $2 || -L $2 || ', 'if [[ ').replace('mv -T -n --', 'mv -T -f --')],
  ['a full disk does not keep it from a restart', 'deploy', (s) => s.replace(/^readonly START_NEEDS=.*$/m, 'readonly START_NEEDS=0')],
  ['the logs get no room set aside after they were emptied', 'clean', (s) => s.replace(/^pm2_room\(\) \{$/m, 'pm2_room() {\n  return 0')],
  ['it does not look what containers have hung in', 'heldElsewhere', (s) => s.replace(/^elsewhere\(\) \{$/m, 'elsewhere() {\n  INSIDE=() ABOVE=(); return 0')],
  ['the trash is emptied under whoever uses it', 'heldElsewhere', (s) => s.replace('why=${why:-${HELD["$TITLE"]-}}', "why=''")],
  ['the trash is asked only once, before its first thing', 'heldElsewhere', (s) => s.replace('if (( i )) && ! held "$TRASH"', 'if false')],
  ['it does not look who comes back for Ollama', 'heldElsewhere', (s) => s.replace(/^said_in_settings\(\) \{.*$/m, 'said_in_settings() {\n  return 1')],
  ['settings that could not be read count as read', 'heldElsewhere', (s) => s.replace('if (( rc > 1 )) && {', 'if false && {').replace('if (( rc )) && { (( WATCHING', 'if false && { (( WATCHING').replace(/^sure\(\) \{.*$/m, 'sure() { :; }')],
  ['a helper that ended badly has said something', 'heldElsewhere', (s) => s.replace(/^answered\(\) \{.*$/m, 'answered() {\n  return 0')],
  ['a helper that saw something vanish has said nothing', 'heldElsewhere', (s) => s.replace(/^just_gone\(\) \{.*$/m, 'just_gone() {\n  return 1')],
  ['it does not see a second mount without a container', 'heldElsewhere', (s) => s.replace('hung self "$R/proc/self/mountinfo" "$1"; fi', 'fi')],
  ['it does not see a file that is mounted as a disk', 'heldElsewhere', (s) => s.replace('"$R"/sys/block/loop*/loop/backing_file', '"$R"/sys/nothing*')],
  ['what the kernel shows is read like a script', 'heldElsewhere', (s) => s.replace('if [[ $t == "$R"/@(proc|sys|dev|run/docker|var/run/docker|var/lib/@(apt|containerd|docker|dpkg|snapd))/* ]]; then continue; fi', ':')],
  ['a sign before a path in a service hides it', 'heldElsewhere', (s) => s.replace('if [[ $BARE != --* ]]; then while', 'if false; then while'), 'care.sh', 'whatever sign'],
  ['only one sign before a path is taken away', 'heldElsewhere', (s) => s.replace('BARE=${BARE:1}; done; fi', 'BARE=${BARE:1}; break; done; fi'), 'care.sh', 'whatever sign'],
  ['a program in a folder of its own at the top is not looked for', 'heldElsewhere', (s) => s.replace('data|mnt$also)(', 'data|mnt)('), 'care.sh', 'not one of the usual'],
  ['a service that begins in such a folder itself is passed over', 'heldElsewhere', (s) => s.replace('mnt$also)([^[:alnum:]_.-]|\\$)|', 'mnt$also)/|'), 'care.sh', 'every way.*/app'],
  ['the network of a container that runs is read like a script', 'heldElsewhere', (s) => s.replace('dev|run/docker|var/run/docker|', 'dev|'), 'care.sh', 'container that runs'],
  ['an empty file is read like a script', 'heldElsewhere', (s) => s.replace('[[ -f $p && -s $p ]]', '[[ -f $p ]]'), 'care.sh', 'container that runs'],
  ['a unit and the files beside it are read each by itself', 'heldElsewhere', (s) => s.replace('then n=${f%.d/*}; n=${n##*/};', 'then :;'), 'care.sh', 'every way.*/app'],
  ['a name alone in the folder a service begins in is not followed', 'heldElsewhere', (s) => s.replace('! $t =~ ^[[:alnum:]_.] ]]; then continue', '-n $t ]]; then continue'), 'care.sh', 'every way.*/app'],
  ['cron is not known to begin in the home folder', 'heldElsewhere', (s) => s.replace('then where["$n"]=$HOME', 'then where["$n"]=$R/nowhere'), 'care.sh', 'every way.*home folder is'],
  ['~ and %h alone are no folder', 'heldElsewhere', (s) => s.replace(`\\~|%h|'$HOME'|'\${HOME}') BARE=$HOME ;;`, `'') ;;`), 'care.sh', 'every way.*home folder is'],
  ['of two services with the same script only the first counts', 'heldElsewhere', (s) => s.replaceAll('had["$f"$\'\\036\'"$p"]', 'had["$p"]'), 'care.sh', 'one of two services'],
  ['settings given by a pattern are not read', 'heldElsewhere', (s) => s.replace('EnvironmentFile=(.*[]*?[].*)$ ]]', 'EnvironmentFile=(.*[]*?[].*)$ && -z yes ]]'), 'care.sh', 'one of many files'],
  ['it does not ask where links and named paths lead', 'heldElsewhere', (s) => s.replace('near "$@" && far "$@" || rc=1', 'near "$@" || rc=1')],
  ['it does not read the settings that services are given', 'heldElsewhere', (s) => s.replace('if (( ${#PLACES[@]} )); then\n', 'if false; then\n')],
  ['what is in use may go into the trash', 'home', (s) => s.replace("  WHY=${HELD[\"$1\"]-}\n  [[ -z $WHY ]] || return 1", "  WHY=''")],
];
if (only === 'texts') {
  const good = fs.readFileSync(`${from}/scripts/care.sh`, 'utf8').replaceAll('\r\n', '\n'), lost = CASES.filter(([, , change]) => change(good) === good).map(([n]) => n);
  fs.rmdirSync(to); console.log(JSON.stringify({ cases: CASES.length, lost })); process.exit(0);
}
fs.mkdirSync(to, { recursive: true });
const copy = (n) => {
  const at = `${to}/${n}`; fs.mkdirSync(`${at}/tmp`, { recursive: true });
  for (const d of fs.readdirSync(from, { withFileTypes: true })) if (!['.git', 'node_modules', 'data', 'python', 'uploads', '.env'].includes(d.name)) fs.cpSync(path.join(from, d.name), path.join(at, d.name), { recursive: true, force: true });
  if (!fs.existsSync(`${at}/node_modules`)) fs.symlinkSync(fs.realpathSync(`${from}/node_modules`), `${at}/node_modules`, 'junction');
  return at;
};
const run = (at, file, about) => new Promise((done) => {
  const p = spawn(process.execPath, ['--test', '--test-concurrency=1', ...(about ? [`--test-name-pattern=${about}`] : []), `tests/care/${file}.test.mjs`], { cwd: at, env: { ...process.env, TEMP: `${at}/tmp`, TMP: `${at}/tmp`, TMPDIR: `${at}/tmp` } });
  let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); const t = setTimeout(() => p.kill(), 400_000);
  p.on('close', (code) => { clearTimeout(t); done({ code, red: [...out.matchAll(/^\s*(?:not ok \d+ - |✖ )(.+?)(?: \([\d.]+ms\))?$/gm)].map((m) => m[1]) }); });
});
const todo = CASES.filter(([n]) => !only || n.includes(only)); let missed = 0;
await Promise.all([0, 1].map(async (n) => {
  const at = copy(n), good = fs.readFileSync(`${from}/scripts/care.sh`, 'utf8').replaceAll('\r\n', '\n');
  for (let c; (c = todo.shift());) {
    const [name, file, change, , about] = c, bad = change(good);      // about: only the tests whose name fits
    if (bad === good) { console.log('NOT BROKEN ', name); missed += 1; continue; }
    fs.writeFileSync(`${at}/scripts/care.sh`, bad); const r = await run(at, file, about), seen = [...new Set(r.red)].filter((l) => !/\.test\.mjs$/.test(l)); if (!r.code) missed += 1;
    console.log(r.code ? 'seen   ' : 'MISSED ', `${name} (${file}): ${seen.slice(0, 4).join(' | ')}`);
  }
}));
console.log(missed ? `${missed} not seen` : 'every one was seen'); process.exit(missed ? 1 : 0);
