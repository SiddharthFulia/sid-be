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
  ['a look that was cut off counts as nobody', 'clean', (s) => s.replace('[[ ${USES[-1]} != all ]]; then WHY=$UNSEEN; return 1; fi', '[[ ${USES[-1]} != all ]]; then USES=(); return 0; fi')],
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
  ['a word of cron counts although cron went somewhere else before', 'heldElsewhere', (s) => s.replace('{ here = 0; continue }', '{ continue }'), 'care.sh', 'cron goes somewhere else first'],
  ['the folder somebody stood in before PM2 counts', 'heldElsewhere', (s) => s.replace('} | sed -E \'s/"OLDPWD"', '} | sed -E \'s/"NOTHING"'), 'care.sh', 'somebody stood in it before'],
  ['the trash asks the settings before each thing', 'heldElsewhere', (s) => s.replace(/^ {2}local SETTLED=yes .*from here on only.*$/m, '  :'), 'care.sh', 'before each thing it is asked'],
  ['what the kernel shows is read like a script', 'heldElsewhere', (s) => s.replace('if [[ $t == "$R"/@(proc|sys|dev|run/docker|var/run/docker|var/lib/@(apt|containerd|docker|dpkg|snapd))/* ]]; then continue; fi', ':')],
  ['a sign before a path in a service hides it', 'heldElsewhere', (s) => s.replace('if [[ $BARE != --* ]]; then while', 'if false; then while'), 'care.sh', 'whatever sign'],
  ['only one sign before a path is taken away', 'heldElsewhere', (s) => s.replace('BARE=${BARE:1}; done; fi', 'BARE=${BARE:1}; break; done; fi'), 'care.sh', 'whatever sign'],
  ['a program in a folder of its own at the top is not looked for', 'heldElsewhere', (s) => s.replace('data|mnt|etc$also)(', 'data|mnt|etc)('), 'care.sh', 'not one of the usual'],
  ['a service that begins in such a folder itself is passed over', 'heldElsewhere', (s) => s.replace('mnt|etc$also)([^[:alnum:]_.-]|\\$)|', 'mnt|etc$also)/|'), 'care.sh', 'every way.*/app'],
  ['the network of a container that runs is read like a script', 'heldElsewhere', (s) => s.replace('dev|run/docker|var/run/docker|', 'dev|'), 'care.sh', 'container that runs'],
  ['a word of nothing but signs ends the look', 'heldElsewhere', (s) => s.replace('if [[ -z $t ]]; then continue; fi ', ': '), 'care.sh', 'container that runs'],
  ['an empty file is read like a script', 'heldElsewhere', (s) => s.replace('[[ -f $t && -s $t ||', '[[ -f $t ||'), 'care.sh', 'container that runs'],
  ['a unit and the files beside it are read each by itself', 'heldElsewhere', (s) => s.replace('then n=${f%.d/*}; n=${n##*/}\n', 'then :\n'), 'care.sh', 'every way.*/app'],
  ['a name alone in the folder a service begins in is not followed', 'heldElsewhere', (s) => s.replace('! $t =~ ^[[:alnum:]_.] ]]; then continue', '-n $t ]]; then continue'), 'care.sh', 'every way.*/app'],
  ['cron is not known to begin in the home folder', 'heldElsewhere', (s) => s.replace('then where["$n"]=$HOME', 'then where["$n"]=$R/nowhere'), 'care.sh', 'every way.*home folder is'],
  ['~ and %h alone are no folder', 'heldElsewhere', (s) => s.replace(`\\~|%h|'$HOME'|'\${HOME}') BARE=$HOME ;;`, `'') ;;`), 'care.sh', 'every way.*home folder is'],
  ['of two services with the same script only the first counts', 'heldElsewhere', (s) => s.replace('if switched_on "$w" || ! switched_on "$who"; then continue; fi', 'continue'), 'care.sh', 'one of two services'],
  ['settings given by a pattern are not read', 'heldElsewhere', (s) => s.replace('EnvironmentFile=(.*[]*?[].*)$ ]]', 'EnvironmentFile=(.*[]*?[].*)$ && -z yes ]]'), 'care.sh', 'one of many files'],
  ['it does not ask where links and named paths lead', 'heldElsewhere', (s) => s.replace('near "$@" && far "$@" || rc=1', 'near "$@" || rc=1')],
  ['it does not read the settings that services are given', 'heldElsewhere', (s) => s.replace('if (( ${#PLACES[@]} )); then\n', 'if false; then\n')],
  // the second part of the script, and only the tests that are about it
  ['needrestart may restart services after packages went', 'unused', (s) => s.replaceAll('NEEDRESTART_SUSPEND=1 ', ''), 'care-unused.sh', 'old kernels go first'],
  ['a Docker that sleeps is asked, and woken by it', 'unused', (s) => s.replace(/^docker_runs\(\) \{.*$/m, 'docker_runs() { scan; }'), 'care-unused.sh', 'Docker: a daemon'],
  ['the code of the site is not read', 'unused', (s) => s.replace(/^site_says\(\) \{.*$/m, 'site_says() {\n  FOUND=(); return 0'), 'care-unused.sh', 'the code of the site names it'],
  ['the other programs of PM2 are not looked at', 'unused', (s) => s.replace(/^pm2_says\(\) \{.*$/m, 'pm2_says() {\n  return 1'), 'care-unused.sh', 'who comes back for it'],
  ['what a script starts belongs to the first service that starts the script, also when that is switched off', 'unused', (s) => s.replace('if switched_on "$w" || ! switched_on "$who"; then continue; fi', 'continue'), 'care.sh', 'of two services'],
  ['a script that another script starts is not followed', 'unused', (s) => s.replace('for (( n = 0; n < 4 && ${#at[@]}; n++ ))', 'for (( n = 0; n < 1 && ${#at[@]}; n++ ))'), 'care.sh', 'who comes back for it'],
  ['a program cron calls by its name alone is not found', 'unused', (s) => s.replace('LOCAL["$l"]=$p; l=', 'l='), 'care.sh', 'who comes back for it'],
  ['a name in the settings of the site is no sign', 'unused', (s) => s.replace('if (( p != 1 )); then SAY=', 'if false; then SAY='), 'care-unused.sh', 'is a sign'],
  ['a disk that keeps no time of reading counts as not used', 'unused', (s) => s.replace('[[ -z $reads ]] || ', ''), 'care-unused.sh', 'the disk does not keep'],
  ['a model that somebody has read two months ago is enough', 'unused', (s) => s.replace('LONG=$(( 60 * DAY ))', 'LONG=$(( 50 * DAY ))'), 'care-unused.sh', '59 days'],
  ['the words for kangaroo and llama are Ollama', 'unused', (s) => s.replace('(^|[^o])ollama|(^|[^r])oollama|(^|[^a])roollama|', 'ollama|'), 'care-unused.sh', 'kangaroo'],
  ['a program of a package counts like one of the owner', 'unused', (s) => s.replace('if [[ -n $of && ${of%%:*} != $2 ]]; then continue; fi', ':'), 'care-unused.sh', 'came with a package'],
  ['a look into programs that was cut off has found nothing', 'unused', (s) => s.replace("if (( rc > 1 )); then SAY='Nothing was found that uses it, but not every", "if false; then SAY='Nothing was found that uses it, but not every"), 'care-unused.sh', 'such programs was cut off'],
  ['what the site itself measures counts as a use', 'unused', (s) => s.replaceAll('"${w[*]} " == *"$MEASURES"*', '-z yes'), 'care.sh', 'the site measures the disk'],
  ['what lies beside a script of a service is not read', 'unused', (s) => s.replace(/^folders_say\(\) \{.*$/m, 'folders_say() {\n  return 1'), 'care-unused.sh', 'second file|beside it'],
  ['a look at the settings of programs that was cut off counts as none', 'unused', (s) => s.replace('if [[ -z $seen ]]; then WHY=$UNSEEN; return 0; fi', ''), 'care-unused.sh', 'has not said all'],
  ['an address under another name in the settings of the site is no sign', 'unused', (s) => s.replace('if site_has_address; then', 'if false; then'), 'care-unused.sh', 'its code reads it'],
  ['it goes although somebody has used it since it was recommended', 'unused', (s) => s.replace('if [[ -n $RECENT ]] && (( RECENT >= SINCE )); then return 0; fi', ':'), 'care.sh', 'Ollama, which (is recommended|a script names)'],
  ['it goes although the advice is stricter than the page has shown', 'unused', (s) => s.replace('if [[ $2 == @(any|look) || $VERDICT', 'if [[ -n $2 || $VERDICT'), 'care.sh', 'became stricter'],
  ['of several things the others go although one has changed', 'unused', (s) => s.replace('if (( ${#order[@]} > 1 )) && [[', 'if false && [['), 'care.sh', 'of several things'],
  ['a last use that can no longer be told counts as none', 'unused', (s) => s.replace('[[ -n $UNTOLD && -z $UNKNOWN ]] && has_root', 'false'), 'care.sh', 'can no longer be told'],
  ['what somebody used since goes into the trash', 'home', (s) => s.replace('if used_since; then LAST_WORD=$MARK', 'if false; then LAST_WORD=$MARK'), 'care.sh', 'used after the page'],
  ['what somebody used since goes with the trash', 'home', (s) => s.replace('if used_since; then why=$J; fi', ':'), 'care.sh', 'used after the page'],
  ['a program of somebody is named', 'unused', (s) => s.replace("  WHOSE='A program'\n", '  WHOSE=$1\n'), 'care.sh', 'is not named'],
  ['nvm in a line of cron is not followed', 'unused', (s) => s.replace('(NODE_VERSION=|nvm[[:space:]]+[a-z-]+)', '(NEVER=)'), 'care-unused.sh', 'because of cron|nobody can follow'],
  ['an image by its full name is another one', 'unused', (s) => s.replace('(docker\\\\.io/)?(library/)?', ''), 'care-unused.sh', 'by its full name'],
  ['the settings of the loader are not read', 'unused', (s) => s.replace('kinds["told ${BASH_REMATCH[1]}"]=${BASH_REMATCH[1]}-x; ', ''), 'care-unused.sh', 'was told to take'],
  ['libraries are recommended like kernels', 'unused', (s) => s.replace("else DOUBT=others; fi", "fi"), 'care-unused.sh', 'old kernels go first'],
  ['when somebody last read a model of Ollama does not count', 'unused', (s) => s.replace(' || (( EPOCHSECONDS - LAST < LONG )); then', '; then'), 'care-unused.sh', 'a few days ago'],
  ['when somebody last read a model of the site does not count', 'unused', (s) => s.replace(/^lately\(\) \{.*$/m, 'lately() { return 1; }'), 'care-unused.sh', 'nobody read for 30 days'],
  ['when somebody last used a version of Node does not count', 'unused', (s) => s.replace('elif lately; then date_of "$LAST"; VERDICT=look SAY="Nothing that runs', 'elif false; then date_of "$LAST"; VERDICT=look SAY="Nothing that runs'), 'care-unused.sh', 'used one of them a few days ago'],
  ['when somebody last used a package is not said', 'unused', (s) => s.replace('if lately; then date_of "$LAST"; SAY="Ubuntu', 'if false; then date_of "$LAST"; SAY="Ubuntu'), 'care-unused.sh', 'used one of them a few days ago'],
  ['a container that ran and left nothing behind does not count for the images', 'unused', (s) => s.replace('if (( OUT > RECENT )); then RECENT=$OUT; fi', ':'), 'care-unused.sh', 'a container ran with one and left nothing behind'],
  ['the folder of an interpreter belongs to the program of PM2', 'unused', (s) => s.replace('|| ! wide "$d"; then at+=("$d"); continue; fi', '|| true; then at+=("$d"); continue; fi'), 'care-unused.sh', 'does not make /usr/bin'],
  ['that somebody reads the settings of a package is a use', 'unused', (s) => s.replace(' && $f != @(/etc|/lib/systemd|/usr/lib/systemd)/*', ''), 'care-unused.sh', 'settings and units is no use'],
  ['a version of Node that PM2 has saved may go', 'unused', (s) => s.replace('node_used "${i##*/}" PM2;', ':;').replace('PM2) node_used "$d" PM2 ;;', 'PM2) ;;'), 'care-unused.sh', 'because of the saved list'],
  ['the kernel that runs may go', 'unused', (s) => s.replace("kernel=$(uname -r) || return 0", "kernel=''"), 'care-unused.sh', 'old kernels go first'],
  ['a program that runs may lose its package', 'unused', (s) => s.replace('stays "${of["$f"]}"; by_whose', ':'), 'care-unused.sh', 'packages: one stays'],
  ['without its second part nobody is asked about Ollama', 'unused', (s) => s.replace('ollama_named() { WHY=$UNSEEN; }', 'ollama_named() { return 1; }'), 'care.sh', 'without this part'],
  ['its own settings count as those of somebody else when a link starts it', 'unused', (s) => s.replace('"$UNITS"/?(*.target.wants/)ollama', '"$UNITS"/ollama'), 'care.sh', 'the link that starts it'],
  ['a pattern for its own settings is not read', 'unused', (s) => s.replace(/^given_files\(\) \{.*$/m, 'given_files() {\n  bare "$1"; GIVEN=("$R$BARE"); return 0'), 'care.sh', 'say another port'],
  ['a folder in /var/lib belongs to nobody', 'unused', (s) => s.replace('/usr/local/*/?*|/var/*/?*|/home/*/?*) ;;', '/usr/local/*/?*|/home/*/?*) ;;'), 'care-unused.sh', 'begins in /var/lib'],
  ['an address that is built in is no sign', 'unused', (s) => s.replace(/^built_in\(\) \{.*$/m, 'built_in() {\n  return 1'), 'care-unused.sh', 'that is no text'],
  ['a path that is put together at the start is no doubt', 'unused', (s) => s.replace('here "$f"; then LOST+=("$f"); fi', 'here "$f"; then :; fi'), 'care.sh', 'put together|by a variable'],
  ['Docker that says no time lets nothing go', 'unused', (s) => s.replace('ALSO=1 in_docker 30 image inspect', 'in_docker 30 image inspect'), 'care-unused.sh', 'Docker says no time'],
  ['the file Docker wrote says nothing', 'unused', (s) => s.replace('images+=$\'\\n\'${OUT//"$f/"/sha256:}$\'\\n\'', 'images+=$\'\\n\''), 'care-unused.sh', 'Docker says no time'],
  ['half a look recommends like a whole one', 'unused', (s) => s.replace('if ! sure && [[ $VERDICT == remove ]]; then', 'if false; then'), 'care-unused.sh', 'the last of the questions was killed'],
  ['a press does not wait for a look', 'unused', (s) => s.replace('flock -w 200 7 || true', ':'), 'care.sh', 'one look at a time'],
  ['a package that something else depends on goes', 'unused', (s) => s.replace('then stays "$i"; f=yes; fi', 'then f=yes; fi'), 'care-unused.sh', 'what would go with one stays'],
  ['a kernel goes although its folder is named', 'unused', (s) => s.replace('reach "${at[@]}" || return 0', 'REACH=()'), 'care-unused.sh', 'a folder of an old kernel'],
  ['it does not look again before something goes', 'unused', (s) => s.replaceAll('if ollama_used || ollama_named; then', 'if false; then'), 'care.sh', 'since it was recommended'],
  ['what is in use may go into the trash', 'home', (s) => s.replace("  WHY=${HELD[\"$1\"]-}\n  [[ -z $WHY ]] || return 1", "  WHY=''")],
];
if (only === 'texts') {
  const good = (where) => fs.readFileSync(`${from}/scripts/${where}`, 'utf8').replaceAll('\r\n', '\n'), lost = CASES.filter(([, , change, where = 'care.sh']) => change(good(where)) === good(where)).map(([n]) => n);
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
  const at = copy(n);
  for (let c; (c = todo.shift());) {
    const [name, file, change, where = 'care.sh', about] = c, good = fs.readFileSync(`${from}/scripts/${where}`, 'utf8').replaceAll('\r\n', '\n'), bad = change(good);
    if (bad === good) { console.log('NOT BROKEN ', `${name}: the text it changes is not in ${where} any more`); missed += 1; continue; }
    fs.writeFileSync(`${at}/scripts/${where}`, bad); const r = await run(at, file, about); fs.writeFileSync(`${at}/scripts/${where}`, good); const seen = [...new Set(r.red)].filter((l) => !/\.test\.mjs$/.test(l)); if (!r.code) missed += 1;
    console.log(r.code ? 'seen   ' : 'MISSED ', `${name} (${file}): ${seen.slice(0, 4).join(' | ')}`);
  }
}));
console.log(missed ? `${missed} not seen` : 'every one was seen'); process.exit(missed ? 1 : 0);
