#!/usr/bin/env bash
# Looks after the server this site runs on: cleans its disk, restarts it, brings the newest version.
# Settings, Storage and Server use it through services/care, and it works over SSH just as well:
#
#   bash scripts/care.sh help
#
# What it deletes is written down in here (`targets` and the clean_… functions). A request only ever
# brings an id from that list, a name from NAMES or a key that is looked up in a fresh list; no path,
# no command and no option. Directly before something goes, `fine` looks whether it really lies where
# it should, is no link, has no other disk hung in, and holds nothing the server needs.
#
# One job at a time: whoever works holds data/care/lock (flock), the deploy of GitHub too. A job is no
# child of the one who started it, so it outlives a restart of the API. It writes one line of JSON for
# each thing it does into data/care/<job>.jsonl, the last one says how it ended:
#
#   { at, step, say, bytes?, ok? }   …   { at, end: 'done' | 'failed', freedBytes, code, say }
#
#   code   NOTHING_NEW                          done, there was no newer version
#          NOT_ALL, NOT_DONE                    some of what was asked didn't work, or nothing of it
#          NOT_READY, NO_ROOM, NOT_FETCHED      a deploy that changed nothing
#          WENT_BACK, NOT_UP, DOWN              the version before runs; a program didn't come up; the API doesn't answer
#          GONE, REFUSED                        the key fits nothing any more; in use, a link, another disk
#          TOO_LONG, STOPPED, BROKE             over 40 minutes; somebody ended it; the script itself failed
#
# For the tests: there is no switch. The script takes its root from where it lies,
# <root>/home/<user>/<app>/scripts/care.sh, and on the server that root is `/`. Anywhere else it only
# works if a file <root>/.care-test is there, and then everything, /var/log too, is looked for below <root>.

{   # bash reads the whole file before it begins, so a deploy may replace it meanwhile
set -euo pipefail
export LC_ALL=C TZ=UTC
shopt -s nullglob
unset CDPATH GLOBIGNORE BASH_ENV ENV

readonly IDS=(pip-cache npm-cache apt-cache journal old-logs site-logs join-uploads ollama old-snaps)
readonly NAMES=(sid-be-consumer sid-be-editor face-service sid-be)     # the API last
readonly MOST=2400                                                     # seconds for a whole job
readonly KEEP_JOBS=50
readonly JOURNAL_KEEPS=$(( 200 * 1024 * 1024 ))
readonly NO_RIGHTS='This needs administrator rights, and the server does not give them to the site.'
readonly NOTHING='There is nothing to clean.'

declare -A NAME=() WORDS=()
declare -a T=() USES=() INODES=()
OUT='' RC=0 WHY='' CAN='' BYTES='' ROOT='' FILE='' JOB='' ENDED='' CODE='' FREED=0

quit() { printf '%s\n' "$2" >&2; exit "$1"; }
has() { command -v -- "$1" >/dev/null 2>&1; }

# ── Where everything is ─────────────────────────────────────────

where() {
  local self folder people line
  (( EUID != 0 )) || quit 64 'Not as root, please: run it as the user the site runs as. Where it needs more rights it asks for them itself.'
  (( BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] >= 404 )) || quit 64 'This needs bash 4.4 or newer.'
  self=$(realpath -e -- "${BASH_SOURCE[0]}")
  folder=${self%/*}
  case $folder in
    */scripts) APP=${folder%/scripts} ;;
    */data/care) APP=${folder%/data/care} ;;
    *) quit 64 'This script lies in the wrong folder.' ;;
  esac
  GIVEN_PATH=$PATH
  HOME=${APP%/*}
  people=${HOME%/*}
  R=${people%/*}
  [[ $people == "$R/home" && ${HOME##*/} == ?* && ${APP##*/} == ?* ]] || quit 64 'The app has to lie directly in the home folder of its user.'
  [[ -f $APP/package.json && -f $APP/ecosystem.config.cjs ]] || quit 64 'This is not the folder of the app.'
  if [[ -n $R ]]; then
    [[ -f $R/.care-test ]] || quit 64 'The app has to lie in /home/<user>.'
    PATH=$R/bin:/usr/local/bin:/usr/bin:/bin
  else
    PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin
    local theirs='' uid dir _
    while IFS=: read -r _ _ uid _ _ dir _; do if [[ $uid == "$EUID" ]]; then theirs=$dir; break; fi; done </etc/passwd
    [[ -n $theirs && $(realpath -e -- "$theirs") == "$HOME" ]] || quit 64 'The app has to lie in the home folder of the user who runs this.'
  fi
  [[ -O $HOME && -O $APP ]] || quit 64 'The home folder belongs to somebody else.'
  export HOME PATH
  CARE=$APP/data/care
  UNITS=$R/etc/systemd/system
  TRASH=$HOME/.care-trash
  # What has to stay, whatever else goes wrong in here.
  readonly KEEP=("$HOME" "$APP" "$APP/data" "$APP/data/sid.db" "$APP/data/copies" "$APP/data/ml" "$APP/python" "$APP/node_modules" "$APP/.env"
    "$HOME/.cache" "$HOME/.cache/huggingface" "$HOME/.insightface" "$HOME/.nvm" "$HOME/.nvm/versions" "$HOME/.npm" "$HOME/.pm2" "$HOME/.ssh"
    "$R/usr" "$R/usr/bin" "$R/usr/local" "$R/usr/local/bin" "$R/usr/local/lib" "$R/usr/share" "$R/etc" "$R/etc/passwd" "$UNITS" "$R/var" "$R/var/log")
}

# The tools this cannot do without. Everything else is asked for where it is used.
missing() {
  local t
  LACKS=()
  for t in flock timeout realpath stat find du rm mv cp sha256sum; do has "$t" || LACKS+=("$t"); done
}

care_folder() {
  [[ -d $CARE ]] || mkdir -p -m 700 -- "$CARE"
  [[ -e $CARE/lock ]] || (umask 077; : >>"$CARE/lock")
}

# The surroundings of the API that runs: its Node, its PATH, its port. PM2 writes the variables of
# whoever calls it into every program and keeps them, so it is only ever called with exactly these.
# While the API is down the daemon of PM2 knows them.
surroundings() {   # number of a process
  local kv exe
  [[ -r $R/proc/$1/environ ]] || return 1
  RUN=() RUN_PATH=''
  while IFS= read -r -d '' kv; do
    case $kv in
      PATH=*) RUN_PATH=${kv#*=} ;;
      PORT=*) PORT=${kv#*=} ;;
      USER=*|LOGNAME=*|LANG=*|SHELL=*|PM2_HOME=*) RUN+=("$kv") ;;
    esac
  done <"$R/proc/$1/environ" 2>/dev/null || return 1
  exe=$(readlink -- "$R/proc/$1/exe" 2>/dev/null) || exe=''
  if [[ ${exe##*/} == node && -x $exe ]]; then NODE=$exe; fi
  [[ -n $RUN_PATH ]]
}
newest_node() {   # of nvm: the one that is set as usual, else the highest number
  local usual='' v
  local -a all=("$HOME"/.nvm/versions/node/v*/bin/node)
  (( ${#all[@]} )) || return 1
  { read -r usual <"$HOME/.nvm/alias/default"; } 2>/dev/null || true
  mapfile -t all < <(printf '%s\n' "${all[@]}" | sort -V)
  NODE=${all[-1]}
  if [[ $usual =~ ^v?[0-9][0-9.]*$ ]]; then
    for v in "${all[@]}"; do if [[ $v == "$HOME/.nvm/versions/node/v${usual#v}"[./]* ]]; then NODE=$v; fi; done
  fi
}
runtime() {
  local f pid='' dir='' v
  RUN=() RUN_PATH='' PORT='' NODE=''
  PM2DIR=$HOME/.pm2
  if [[ ${PM2_HOME-} == "$HOME"/?* && -d ${PM2_HOME-} ]]; then PM2DIR=$PM2_HOME; fi
  for f in "$PM2DIR"/pids/sid-be-[0-9]*.pid; do
    read -r pid <"$f" || true
    # The number may belong to something else by now.
    if [[ $pid =~ ^[0-9]+$ && $(said_by "$pid") == *"$APP/server.js"* ]]; then surroundings "$pid" && break; fi
  done
  if [[ -z $RUN_PATH ]]; then
    PORT=''
    pid=''
    { read -r pid <"$PM2DIR/pm2.pid"; } 2>/dev/null || true
    if [[ $pid =~ ^[0-9]+$ && $(said_by "$pid") == *PM2* ]]; then surroundings "$pid" || true; fi
    PORT=''
  fi
  [[ -n $RUN_PATH ]] || RUN_PATH=$GIVEN_PATH:$PATH
  if [[ ${#RUN[@]} == 0 ]]; then RUN+=("USER=$(id -un)" "LOGNAME=$(id -un)"); fi
  [[ -n $NODE ]] || newest_node || NODE=$(PATH=$RUN_PATH:$PATH type -P node) || NODE=''
  if [[ -n $NODE ]]; then
    dir=${NODE%/*}
    [[ $(PATH=$RUN_PATH type -P node || true) == "$NODE" ]] || RUN_PATH=$dir:$RUN_PATH
  fi
  if [[ -n $R ]]; then
    RUN_PATH=$R/bin:$RUN_PATH
    for v in SYSTEMROOT WINDIR TEMP TMP MSYS MSYS2_ARG_CONV_EXCL; do [[ -z ${!v-} ]] || RUN+=("$v=${!v}"); done      # Node on Windows needs them
  fi
  RUN=(env -i "HOME=$HOME" "PATH=$RUN_PATH" "${RUN[@]}")
  PM2=$(PATH=$RUN_PATH type -P pm2) || PM2=''
  if [[ -n $dir && -x $dir/npm && -z $R ]]; then NPM=$dir/npm; else NPM=$(PATH=$RUN_PATH type -P npm) || NPM=''; fi
  if [[ ! $PORT =~ ^[0-9]+$ && -r $APP/.env ]]; then
    while IFS= read -r v || [[ -n $v ]]; do
      if [[ $v =~ ^[[:space:]]*(export[[:space:]]+)?PORT[[:space:]]*=[[:space:]]*[\"\']?([0-9]+) ]]; then PORT=${BASH_REMATCH[2]}; fi
    done <"$APP/.env"
  fi
  [[ $PORT =~ ^[0-9]{1,5}$ ]] || PORT=4001
}

# What a process was started with.
said_by() { tr '\0' ' ' <"$R/proc/$1/cmdline"; } 2>/dev/null

# ── Words ───────────────────────────────────────────────────────

js() {   # a text as JSON, into J
  local s=$1 c i out=''
  if [[ $s != *[[:cntrl:]\"\\]* ]]; then J="\"$s\""; return; fi
  for (( i = 0; i < ${#s}; i++ )); do
    c=${s:i:1}
    case $c in
      '"') out+='\"' ;;
      \\) out+='\\' ;;
      [[:cntrl:]]) printf -v c '\\u%04x' "'$c"; out+=$c ;;
      *) out+=$c ;;
    esac
  done
  J="\"$out\""
}
or_null() { if [[ -n $1 ]]; then js "$1"; else J=null; fi; }

human() {   # bytes, into SIZE
  local b=$1 unit=KB d=1024 tenths
  if (( b >= 1073741824 )); then unit=GB d=1073741824; elif (( b >= 1048576 )); then unit=MB d=1048576; fi
  tenths=$(( (b * 10 + d / 2) / d ))
  if (( tenths % 10 == 0 || tenths >= 1000 || d == 1024 )); then SIZE="$(( (tenths + 5) / 10 )) $unit"; else SIZE="$(( tenths / 10 )).$(( tenths % 10 )) $unit"; fi
}

now() {   # into NOW, UTC with milliseconds
  local t=$EPOCHREALTIME
  printf -v NOW '%(%Y-%m-%dT%H:%M:%S)T' "${t%.*}"
  MS=${t#*.}; MS=${MS:0:3}
  NOW+=.${MS}Z
}

# ── What a job writes down ──────────────────────────────────────

# On a full disk, which is when somebody cleans, a line can't be written. It waits here then and
# goes into the file as soon as there is room. What was cut off is no line of JSON, so readers pass over it.
declare -a WAIT=()
CUT=''
write() {
  [[ -z ${1-} ]] || WAIT+=("$1")
  while (( ${#WAIT[@]} )); do
    if { printf '%s%s\n' "$CUT" "${WAIT[0]}" >>"$FILE"; } 2>/dev/null; then CUT=''; WAIT=("${WAIT[@]:1}"); else CUT=$'\n'; return 0; fi
  done
}

line() {   # step, words, bytes, true|false
  local more=''
  now; js "$2"
  if [[ ${3-} =~ ^[0-9]+$ ]]; then more+=",\"bytes\":$3"; fi
  if [[ -n ${4-} ]]; then more+=",\"ok\":$4"; fi
  write "{\"at\":\"$NOW\",\"step\":\"$1\",\"say\":$J$more}"
}

first_line() {   # words of the order: kind and ids
  local kind=$1 ids='' i
  shift
  for i in "$@"; do js "$i"; ids+=${ids:+,}$J; done
  js "$(says "$kind" "$@")"
  now
  write "{\"at\":\"$NOW\",\"step\":\"start\",\"say\":$J,\"kind\":\"$kind\",\"ids\":[$ids],\"by\":\"script\"}"
}

says() {
  case $1 in
    clean) printf 'Cleaning begins.' ;;
    restart) if [[ $2 == all ]]; then printf 'The server is restarted.'; else printf '%s is restarted.' "$2"; fi ;;
    deploy) printf 'Looking for the newest version.' ;;
    trash) printf 'Something from the home folder goes into the trash.' ;;
    untrash) printf 'Something from the trash is put back.' ;;
    empty-trash) printf 'The trash is emptied.' ;;
  esac
}

finish() {   # done|failed, code, words, freed bytes
  local i freed=${4-} code=null
  [[ -z $ENDED ]] || return 0
  ENDED=yes
  [[ $freed =~ ^[0-9]+$ ]] || freed=null
  if [[ -n $2 ]]; then code="\"$2\""; fi
  now; js "$3"
  write "{\"at\":\"$NOW\",\"end\":\"$1\",\"freedBytes\":$freed,\"code\":$code,\"say\":$J}"
  for (( i = 0; i < 10 && ${#WAIT[@]}; i++ )); do sleep 1; write; done
  rm -f -- "$CARE/at-work.$JOB" 2>/dev/null || true
}

# ── Running other programs ──────────────────────────────────────

# Each one has its time, and the whole job has one too. OUT is what it said, RC how it ended.
limit() { LIMIT=$(( MOST - SECONDS )); if (( LIMIT > $1 )); then LIMIT=$1; fi; if (( LIMIT < 1 )); then LIMIT=1; fi; }
late() { [[ $RC == 124 || $RC == 137 ]]; }
me() { limit "$1"; shift; RC=0; OUT=$(timeout -k 10 "$LIMIT" "$@" </dev/null 2>&1) || RC=$?; return "$RC"; }
# A program of root can only be ended by root, so the time limit stands behind sudo.
root() { limit "$1"; shift; RC=0; OUT=$(sudo -n timeout -k 10 "$LIMIT" "$@" </dev/null 2>&1) || RC=$?; return "$RC"; }
as() { local who=$1; shift; "$who" "$@"; }

has_root() {
  if [[ -z $ROOT ]]; then
    if has sudo && sudo -n true </dev/null >/dev/null 2>&1; then ROOT=yes; else ROOT=no; fi
  fi
  [[ $ROOT == yes ]]
}
who_can() { if has_root; then printf root; else printf me; fi; }

free_room() { local a s; read -r a s < <(stat -f -c '%a %S' -- "$1") || return 1; FREE=$(( a * s )); }

size_of() {   # me|root, paths: what they take on the disk, into BYTES
  local who=$1; shift
  BYTES=0
  (( $# )) || return 0
  as "$who" 120 du -xsc -B1 -- "$@" || true
  OUT=${OUT##*$'\n'}
  if [[ $OUT =~ ^([0-9]+)[[:space:]]total$ ]]; then BYTES=${BASH_REMATCH[1]}; else BYTES=''; fi
}

# ── Who is at work ──────────────────────────────────────────────

# NAME[pid] is the program, and behind an interpreter the script or module too: `python3 pip`.
scan() {
  local d pid a i
  local -a raw w
  NAME=() WORDS=()
  for d in "$R"/proc/[0-9]*; do
    pid=${d##*/} raw=() w=()
    { mapfile -d '' -t raw <"$d/cmdline"; } 2>/dev/null || continue
    for a in "${raw[@]}"; do [[ -z $a ]] || w+=("$a"); done
    (( ${#w[@]} )) || continue
    if [[ ${#w[@]} == 1 && ${w[0]} == *' '* ]]; then set -f; w=(${w[0]}); set +f; fi      # npm calls itself `npm install …`
    a=${w[0]##*/}; a=${a#-}
    case $a in
      python*|node|nodejs|bash|sh|dash|perl|env)
        for (( i = 1; i < ${#w[@]}; i++ )); do
          case ${w[i]} in
            -m) a+=" ${w[i+1]-}"; break ;;
            -c|-e) break ;;
            -*|[A-Z]*=*) ;;
            *) a+=" ${w[i]##*/}"; break ;;
          esac
        done ;;
    esac
    NAME[$pid]=$a WORDS[$pid]=${w[*]}
  done
}
running() {   # pip | npm | apt | joining
  local pid n
  scan
  for pid in "${!NAME[@]}"; do
    n=${NAME[$pid]}
    case $1 in
      pip) if [[ $n =~ (^|\ )pip[0-9.]*$ ]]; then return 0; fi ;;
      # Something that runs for months as `npm start` loads nothing any more.
      npm) if [[ $n =~ (^|\ )npm(-cli\.js)?$ && ${WORDS[$pid]} =~ \ (install|install-.*|i|ci|add|update|up|upgrade|dedupe|cache|audit|rebuild|exec|x|view|pack)(\ |$) ]]; then return 0; fi ;;
      apt) if [[ $n =~ (^|\ )(apt|apt-get|aptitude|dpkg|unattended-upgrades?|apt\.systemd\.daily|do-release-upgrade)$ ]]; then return 0; fi ;;
    esac
  done
  return 1
}

pattern() { local s=$1 c i; Q=''; for (( i = 0; i < ${#s}; i++ )); do c=${s:i:1}; case $c in [\*\?\[\\]) Q+="\\$c" ;; *) Q+=$c ;; esac; done; }

# Everything that is open, loaded, run or stood in at a path or below it, as `/proc/<pid>/… <target>`.
uses() {
  local -a at=()
  local d
  pattern "$1"
  for d in "$R"/proc/[0-9]*; do at+=("$d/fd" "$d/map_files" "$d/cwd" "$d/exe"); done
  USES=()
  (( ${#at[@]} )) || return 0
  limit 60
  local -a how=(timeout -k 5 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  mapfile -d '' -t USES < <("${how[@]}" find "${at[@]}" -maxdepth 1 -type l \( -lname "$Q" -o -lname "$Q/*" \) -printf '%p %l\0' 2>/dev/null </dev/null || true)
}
pid_of() { PID=${1#"$R/proc/"}; PID=${PID%%/*}; }

# The files below a folder somebody has open, as arguments for find: a program goes on writing into a
# log that was put aside until it is told.
not_open() {
  local i
  uses "$1"
  INODES=()
  local -a links=() found=()
  for i in "${USES[@]}"; do if [[ ${i%% *} == */fd/* ]]; then links+=("${i%% *}"); fi; done
  (( ${#links[@]} )) || return 0
  local -a how=()
  if has_root; then how=(sudo -n); fi
  mapfile -t found < <("${how[@]}" stat -L -c %i -- "${links[@]}" 2>/dev/null </dev/null || true)
  for i in "${found[@]}"; do if [[ $i =~ ^[0-9]+$ ]]; then INODES+=(! -inum "$i"); fi; done
}

# ── May it go? ──────────────────────────────────────────────────

# What an id stands for. Nothing else is ever deleted as a whole.
targets() {
  case $1 in
    pip-cache) T=("$HOME/.cache/pip") ;;
    npm-cache) T=("$HOME/.npm/_cacache" "$HOME/.nvm/.cache") ;;
    ollama) T=("$R/usr/share/ollama" "$R/usr/local/lib/ollama" "$R/usr/local/bin/ollama" "$HOME/.ollama" "$UNITS/ollama.service" "$UNITS/ollama.service.d") ;;
    *) T=() ;;
  esac
}
there() { local p; THERE=(); targets "$1"; for p in "${T[@]}"; do if [[ -e $p || -L $p ]]; then THERE+=("$p"); fi; done; (( ${#THERE[@]} )); }

mounted() {   # is another disk, or another folder, hung in at this path or below it?
  local at _
  if [[ ! -r $R/proc/self/mountinfo ]]; then [[ -z $R ]]; return; fi      # nobody can say: then yes
  while read -r _ _ _ _ at _; do
    printf -v at '%b' "$at"
    if [[ $at/ == "$1"/* ]]; then return 0; fi
  done <"$R/proc/self/mountinfo"
  return 1
}

in_place() {   # the folder that really is where its path says, and only on this disk
  local p=$1 above=${1%/*}
  if [[ -L $p ]]; then WHY='It is a link to another place, so it stays.'; return 1; fi
  if [[ $(realpath -e -- "$above" 2>/dev/null) != "$above" ]]; then WHY='A folder above it is a link to another place, so it stays.'; return 1; fi
  if [[ ! -d $p && ! -f $p ]]; then WHY='It is not there any more.'; return 1; fi
  if mounted "$p" || [[ $(stat -c %d -- "$p") != "$(stat -c %d -- "$above")" ]]; then WHY='Another disk or folder is hung in there, so it stays.'; return 1; fi
}

fine() {   # id, path
  local p=$2 t found=''
  targets "$1"
  for t in "${T[@]}"; do if [[ $t == "$p" ]]; then found=yes; fi; done
  if [[ -z $found || $p != "$R"/?*/?* || $p == */ || $p == *//* || $p == */../* || $p == */./* ]]; then WHY='That is not on the list.'; return 1; fi
  for t in "${KEEP[@]}"; do if [[ $t/ == "$p"/* ]]; then WHY='The server needs something in there.'; return 1; fi; done
  # The program itself may be a link into its folder. Only the link goes then.
  if [[ -L $p && $p == "$R/usr/local/bin/ollama" && $(realpath -e -- "${p%/*}") == "${p%/*}" ]]; then return 0; fi
  in_place "$p"
}

delete() {   # id, path, me|root
  local -a away=(rm -rf --one-file-system --preserve-root=all -- "$2")
  fine "$1" "$2" || return 1
  as "$3" 900 "${away[@]}" || true
  # Folders that don't even let their owner delete in them.
  if [[ $3 == me && -d $2 ]] && fine "$1" "$2"; then
    me 300 find "$2" -xdev -type d ! -perm -700 -exec chmod u+rwx -- {} \; || true
    me 900 "${away[@]}" || true
  fi
  # What other users left in a folder of ours, a pip that ran as root for example.
  if [[ $3 == me && ( -e $2 || -L $2 ) ]] && has_root && fine "$1" "$2"; then root 900 "${away[@]}" || true; fi
  if [[ -e $2 || -L $2 ]]; then
    if late; then WHY='It took too long and was stopped. Some of it is still there.'; else WHY='Some of it could not be deleted and is still there.'; fi
    return 1
  fi
}

# ── Cleaning: what can go now ───────────────────────────────────

nothing() { WHY=$NOTHING BYTES=0; }
need() { if has_root; then return 0; fi; WHY=$NO_RIGHTS; return 1; }

# One look at an id. CAN is set when it can go now, else WHY says why not. BYTES is what would get
# free, empty when only the measurement of the whole disk knows.
look() {
  CAN='' WHY='' BYTES=''
  if ! "look_${1//-/_}"; then WHY=${WHY:-'It could not be looked at.'}; fi
  if [[ -z $WHY ]]; then CAN=yes; fi
}
look_pip_cache() { there pip-cache || { nothing; return; }; if running pip; then WHY='pip is at work right now.'; return; fi; all_fine pip-cache; }
look_npm_cache() { there npm-cache || { nothing; return; }; if running npm; then WHY='npm is at work right now.'; return; fi; all_fine npm-cache; }
all_fine() { local p; for p in "${THERE[@]}"; do fine "$1" "$p" || return 0; done; }

apt_files() { APT=("$R"/var/cache/apt/archives/*.deb "$R"/var/cache/apt/archives/partial/* "$R"/var/cache/apt/pkgcache.bin "$R"/var/cache/apt/srcpkgcache.bin); local f; AT=(); for f in "${APT[@]}"; do if [[ -f $f ]]; then AT+=("$f"); fi; done; }
look_apt_cache() {
  if ! has apt-get; then WHY='This server has no apt.' BYTES=0; return; fi
  apt_files
  size_of me "${AT[@]}"
  if [[ $BYTES == 0 ]]; then nothing; return; fi
  need || return 0
  if running apt; then WHY='The package system is at work right now.'; fi
}

look_journal() {
  local at=$R/var/log/journal
  if ! has journalctl || [[ ! -d $at ]]; then WHY='This server keeps no journal on its disk.' BYTES=0; return; fi
  size_of "$(who_can)" "$at"
  if [[ -n $BYTES ]]; then BYTES=$(( BYTES > JOURNAL_KEEPS ? BYTES - JOURNAL_KEEPS : 0 )); fi
  if [[ $BYTES == 0 ]]; then WHY='It is smaller than 200 MB, and so much is kept.'; return; fi
  need || return 0
}

logs_in_place() { if [[ ! -d $R/var/log ]] || ! { in_place "$R/var/log" || mounted_itself "$R/var/log"; }; then return 1; fi; }
# /var/log may be a disk of its own: that is fine, only links and disks further down are not followed (find -xdev).
mounted_itself() { [[ -d $1 && ! -L $1 && $(realpath -e -- "$1") == "$1" ]]; }
# -links makes find look at the size before the file is gone.
old_logs=(-xdev -type f \( -name '*.gz' -o -name '*.[0-9]' \) -links +0)
look_old_logs() {
  local log=$R/var/log b total=0
  logs_in_place || { WHY=${WHY:-'The logs are not where they should be.'}; return; }
  WHY=''
  not_open "$log"
  limit 60
  local -a how=(timeout -k 5 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  while read -r b; do total=$(( total + b * 512 )); done < <("${how[@]}" find "$log" "${old_logs[@]}" ! -path "$log/journal/*" "${INODES[@]}" -printf '%b\n' 2>/dev/null </dev/null || true)
  BYTES=$total
  if (( total == 0 )); then nothing; return; fi
  need || return 0
}

pm2_lives() {   # without its daemon every pm2 command would start an empty one
  local pid=''
  [[ -n $PM2 && -n $NODE && -r $PM2DIR/pm2.pid ]] || return 1
  read -r pid <"$PM2DIR/pm2.pid" || true
  [[ $pid =~ ^[0-9]+$ && -r $R/proc/$pid/cmdline ]] || return 1
  [[ $(said_by "$pid") == *PM2* ]]
}
# pm2 with the surroundings of the API, and without the lock: what it starts lives on.
pm2() { limit "$1"; shift; RC=0; OUT=$(timeout -k 10 "$LIMIT" "${RUN[@]}" "$PM2" "$@" </dev/null 2>&1 9>&-) || RC=$?; return "$RC"; }

look_site_logs() {
  if ! pm2_lives; then WHY='PM2 is not running.'; return; fi
  site_logs
  size_of me "${LOGS[@]}"
  if [[ $BYTES == 0 ]]; then nothing; fi
}
site_logs() { local f; LOGS=(); [[ ! -L $PM2DIR && ! -L $PM2DIR/logs ]] || return 0; for f in "$PM2DIR"/logs/*.log "$PM2DIR/pm2.log"; do if [[ -f $f && ! -L $f ]]; then LOGS+=("$f"); fi; done; }

# Is a film being joined? The table knows, and who has a file open there. A line that is older than
# three hours was left behind by a restart. When the table can't be asked, nobody knows.
joining() {
  local n i
  WHY='Videos are being joined right now.'
  uses "$APP/data/combine-uploads"
  scan
  for i in "${USES[@]}"; do pid_of "$i"; if [[ ${NAME[$PID]-} == ff* ]]; then return 0; fi; done
  [[ -f $APP/data/sid.db ]] || return 1
  WHY='The table of joined films could not be asked, so these files stay for now.'
  [[ -n $NODE ]] || return 0
  n=$(cd -- "$APP" && timeout -k 5 20 "$NODE" -e '
    const Database = require("better-sqlite3");
    const db = new Database("data/sid.db", { readonly: true, fileMustExist: true });
    console.log(db.prepare("SELECT COUNT(*) n FROM combined_videos WHERE status IN (?, ?) AND createdAt > ?").get("queued", "processing", new Date(Date.now() - 3 * 3600e3).toISOString()).n);' 2>/dev/null) || return 0
  n=${n%$'\r'}
  [[ $n =~ ^[0-9]+$ ]] || return 0
  WHY='Videos are being joined right now.'
  if (( n )); then return 0; fi
  WHY=''
  return 1
}
old_uploads=(-mindepth 1 -maxdepth 1 -xdev -type f -mmin +1440)
look_join_uploads() {
  local at=$APP/data/combine-uploads b total=0
  if [[ ! -e $at && ! -L $at ]]; then nothing; return; fi
  in_place "$at" || return 0
  not_open "$at"
  while read -r b; do total=$(( total + b * 512 )); done < <(find "$at" "${old_uploads[@]}" "${INODES[@]}" -printf '%b\n' 2>/dev/null || true)
  BYTES=$total
  if (( total == 0 )); then nothing; return; fi
  if joining; then return; fi
}

# Ollama itself is what its service started, not `ollama run` in somebody's terminal.
is_ollama() { local groups=''; { groups=$(<"$R/proc/$1/cgroup"); } 2>/dev/null || true; [[ $groups == */ollama.service* ]]; }
# Does anything but Ollama itself use it? Then WHY says what.
ollama_used() {
  local f here there_ state inode _ port=11434 hex i words
  local -a clients=()
  if [[ -r $UNITS/ollama.service ]]; then
    words=$(cat -- "$UNITS/ollama.service" "$UNITS"/ollama.service.d/*.conf 2>/dev/null) || words=''
    if [[ $words =~ OLLAMA_HOST=[^[:space:]\"]*:([0-9]{2,5}) ]]; then port=${BASH_REMATCH[1]}; fi
  fi
  printf -v hex ':%04X' "$port"
  scan
  for f in "$R/proc/net/tcp" "$R/proc/net/tcp6"; do
    [[ -r $f ]] || continue
    while read -r _ here there_ state _ _ _ _ _ inode _; do
      [[ $state == 01 ]] || continue
      if [[ $there_ == *"$hex" ]]; then clients+=(-o -lname "socket:\\[$inode\\]")
      elif [[ $here == *"$hex" && $there_ != *7F:* && $there_ != 00000000000000000000000001000000:* ]]; then WHY='Another computer or a container is connected to it right now.'; return 0; fi
    done <"$f"
  done
  if (( ${#clients[@]} )); then
    limit 60
    words=''
    while read -r -d '' i; do
      pid_of "$i"
      words=found
      if ! is_ollama "$PID"; then i=${NAME[$PID]-a program}; WHY="${i%% *} is connected to it right now."; return 0; fi
    done < <(sudo -n timeout -k 5 "$LIMIT" find "$R"/proc/[0-9]*/fd -maxdepth 1 -type l \( "${clients[@]:1}" \) -printf '%p\0' 2>/dev/null </dev/null || true)
    if [[ -z $words ]]; then WHY='Something is connected to it right now.'; return 0; fi
  fi
  for f in "${THERE[@]}"; do
    [[ -d $f && $f != "$UNITS"/* ]] || continue
    uses "$f"
    for i in "${USES[@]}"; do
      pid_of "$i"
      if ! is_ollama "$PID"; then i=${NAME[$PID]-a program}; WHY="${i%% *} uses its files right now."; return 0; fi
    done
  done
  return 1
}
look_ollama() {
  there ollama || { WHY='There is no Ollama on this server.' BYTES=0; return; }
  need || return 0
  local p
  for p in "${THERE[@]}"; do fine ollama "$p" || return 0; done
  size_of root "${THERE[@]}"
  there ollama || true
  if ollama_used; then return; fi
}

# Revisions of a snap that are switched off, next to one of the same name that is switched on. A snap
# somebody switched off on purpose has only the one, and keeps it.
old_snaps() {
  local name _ rev notes i
  local -A on=()
  local -a rows=()
  SNAPS=()
  has snap || return 1
  me 60 snap list --all || return 1
  while read -r name _ rev _ _ notes; do
    [[ $name =~ ^[a-z0-9][a-z0-9_-]*$ && $rev =~ ^x?[0-9]+$ ]] || continue
    if [[ ,$notes, == *,disabled,* ]]; then rows+=("$name $rev"); else on[$name]=yes; fi
  done < <(printf '%s\n' "$OUT")
  for i in "${rows[@]}"; do if [[ -n ${on[${i% *}]-} ]]; then SNAPS+=("$i"); fi; done
}
look_old_snaps() {
  local i b total=0
  if ! old_snaps; then WHY='This server has no snap packages.' BYTES=0; return; fi
  for i in "${SNAPS[@]}"; do b=$(stat -c %b -- "$R/var/lib/snapd/snaps/${i% *}_${i#* }.snap" 2>/dev/null) || b=0; total=$(( total + b * 512 )); done
  BYTES=$total
  if (( ${#SNAPS[@]} == 0 )); then nothing; return; fi
  need || return 0
}

# ── Cleaning: doing it ──────────────────────────────────────────

# Each one returns 0 when it is clean afterwards. GOT is what it took off the disk.
clean_folders() {   # id, me|root
  local p before why=''
  there "$1" || { GOT=0; return 0; }
  local -a all=("${THERE[@]}")
  size_of "$2" "${all[@]}"; before=${BYTES:-0}
  for p in "${all[@]}"; do delete "$1" "$p" "$2" || why=$WHY; done
  GOT=$before
  if there "$1"; then size_of "$2" "${THERE[@]}"; GOT=$(( before > ${BYTES:-0} ? before - ${BYTES:-0} : 0 )); fi
  WHY=$why
  [[ -z $why ]]
}
clean_pip_cache() { clean_folders pip-cache me; }
clean_npm_cache() { clean_folders npm-cache me; }

shrinks() {   # paths, then `--` and a command of root: what the paths lost by it
  local before
  local -a at=()
  while [[ $1 != -- ]]; do at+=("$1"); shift; done
  shift
  size_of root "${at[@]}"; before=${BYTES:-0}
  root 600 "$@" || true
  local rc=$RC
  size_of root "${at[@]}"; GOT=$(( before > ${BYTES:-0} ? before - ${BYTES:-0} : 0 ))
  RC=$rc
  if (( rc == 0 )); then return 0; fi
  if late; then WHY='It took too long and was stopped.'; else WHY='The system refused it.'; fi
  return 1
}
clean_apt_cache() { shrinks "$R/var/cache/apt" -- apt-get clean; }
clean_journal() {
  root 120 journalctl --rotate || true
  shrinks "$R/var/log/journal" -- journalctl --vacuum-size=200M
}
clean_old_logs() {
  local log=$R/var/log b total=0
  not_open "$log"
  limit 600
  GOT=0
  while read -r b; do if [[ $b =~ ^[0-9]+$ ]]; then total=$(( total + b * 512 )); fi; done < <(sudo -n timeout -k 10 "$LIMIT" find "$log" "${old_logs[@]}" ! -path "$log/journal/*" "${INODES[@]}" -delete -printf '%b\n' 2>/dev/null </dev/null || true)
  GOT=$total
  look_old_logs
  if [[ $BYTES == 0 ]]; then WHY=''; return 0; fi
  WHY='Some of them could not be deleted.'
  return 1
}
clean_site_logs() {
  local before
  size_of me "${LOGS[@]}"; before=${BYTES:-0}
  if ! pm2 60 flush; then WHY='PM2 did not do it.'; return 1; fi
  # PM2 only empties those of the programs it has now.
  site_logs
  if (( ${#LOGS[@]} )); then me 60 truncate -s 0 -- "${LOGS[@]}" || true; fi
  size_of me "${LOGS[@]}"; GOT=$(( before > ${BYTES:-0} ? before - ${BYTES:-0} : 0 ))
}
clean_join_uploads() {
  local at=$APP/data/combine-uploads b total=0
  not_open "$at"
  while read -r b; do total=$(( total + b * 512 )); done < <(find "$at" "${old_uploads[@]}" "${INODES[@]}" -delete -printf '%b\n' 2>/dev/null || true)
  GOT=$total
  look_join_uploads
  if [[ $BYTES == 0 ]]; then WHY=''; return 0; fi
  WHY='Some of them could not be deleted.'
  return 1
}
clean_old_snaps() {
  local i total=0 b bad=''
  old_snaps || return 1
  local -a all=("${SNAPS[@]}")
  for i in "${all[@]}"; do
    b=$(stat -c %b -- "$R/var/lib/snapd/snaps/${i% *}_${i#* }.snap" 2>/dev/null) || b=0
    if root 180 snap remove "${i% *}" "--revision=${i#* }"; then total=$(( total + b * 512 )); else bad=yes; fi
  done
  GOT=$total
  if [[ -n $bad ]]; then WHY='Some versions could not be removed.'; return 1; fi
}
ollama_runs() { local p; scan; for p in "${!NAME[@]}"; do if [[ ${NAME[$p]} == ollama ]] || is_ollama "$p"; then return 0; fi; done; return 1; }
ollama_back() {   # it was refused after all: as it was before
  if [[ $1 == *enabled* ]]; then root 60 systemctl enable ollama.service || true; fi
  if [[ $1 == *running* ]]; then root 90 systemctl start ollama.service || true; fi
  WHY+=' Nothing was deleted.'
}
clean_ollama() {
  local i uid home_ who _ was=''
  if [[ -e $UNITS/ollama.service ]]; then
    has systemctl || { WHY='systemctl is missing on this server, so its service cannot be stopped.'; return 1; }
    if root 20 systemctl is-enabled --quiet ollama.service; then was+=enabled; fi
    if root 20 systemctl is-active --quiet ollama.service; then was+=running; fi
    if ! root 90 systemctl stop ollama.service; then WHY='Its service could not be stopped, so nothing was deleted.'; return 1; fi
    root 60 systemctl disable ollama.service || true
    line ollama 'Its service is stopped and switched off.'
  fi
  for (( i = 0; i < 20; i++ )); do ollama_runs || break; sleep 1; done
  if ollama_runs; then WHY='A program of it still runs, started by hand.'; ollama_back "$was"; return 1; fi
  there ollama || true
  if ollama_used; then ollama_back "$was"; return 1; fi
  if grep -qsE 'OLLAMA_MODELS=' -- "$UNITS/ollama.service" "$UNITS"/ollama.service.d/*.conf; then line ollama 'Its service names another folder for its models. That one stays, have a look at it yourself.'; fi
  clean_folders ollama root || return 1
  if [[ -L $UNITS/default.target.wants/ollama.service ]]; then root 30 rm -f -- "$UNITS/default.target.wants/ollama.service" || true; fi
  if has systemctl; then root 60 systemctl daemon-reload || true; fi
  # Its own user, and only if it is the one its installer makes. Never with its home folder.
  while IFS=: read -r who _ uid _ _ home_ _; do
    [[ $who == ollama ]] || continue
    if (( uid < 1000 )) && [[ $home_ == /usr/share/ollama ]]; then
      root 30 userdel ollama || true
      if grep -qs '^ollama:' -- "$R/etc/group"; then root 30 groupdel ollama || true; fi
      if grep -qs '^ollama:' -- "$R/etc/passwd"; then line ollama 'Its user could not be removed. That does no harm.'; fi
    else line ollama 'The user of that name is not the one its installer makes, so the user stays.'; fi
  done <"$R/etc/passwd"
  return 0
}

# The room on every disk that is concerned, each one once.
room_now() {
  local p dev seen=' '
  ROOM=0
  for p in "$APP" "$R/var/log" "$R/var/cache" "$R/var/lib" "$R/usr"; do
    dev=$(stat -c %d -- "$p" 2>/dev/null) || continue
    [[ $seen != *" $dev "* ]] || continue
    seen+="$dev "
    if free_room "$p"; then ROOM=$(( ROOM + FREE )); fi
  done
}

do_clean() {
  local id before good=0 bad=0 sum=0 words
  room_now; before=$ROOM
  for id in "$@"; do
    if (( SECONDS >= MOST )); then CODE=TOO_LONG; bad=$(( bad + 1 )); line "$id" 'Left out: the whole job took too long.' '' false; continue; fi
    GOT=0
    look "$id"
    if [[ -z $CAN ]]; then
      if [[ $BYTES == 0 ]]; then line "$id" "$WHY" 0 true; good=$(( good + 1 )); else line "$id" "$WHY" '' false; bad=$(( bad + 1 )); fi
      continue
    fi
    WHY=''
    if "clean_${id//-/_}"; then human "$GOT"; line "$id" "Done: $SIZE." "$GOT" true; good=$(( good + 1 ))
    else line "$id" "$WHY" "$GOT" false; bad=$(( bad + 1 )); fi
    sum=$(( sum + GOT ))
  done
  # The disk has the last word when it says much less: a deleted file somebody has open still takes its
  # room. A small difference is only what the server wrote meanwhile.
  room_now; FREED=$sum
  if (( before = ROOM > before ? ROOM - before : 0, sum > before + 50 * 1024 * 1024 )); then FREED=$before; fi
  human "$FREED"; words="$SIZE got free."
  if (( sum == 0 )); then words='There was nothing to clean.'
  elif (( sum != FREED )); then human "$sum"; words+=" $SIZE went, so a program still holds some of it, or something new was written meanwhile."; fi
  if (( bad == 0 )); then finish done '' "$words" "$FREED"
  elif (( good == 0 )); then finish failed "${CODE:-NOT_DONE}" "Nothing could be cleaned." "$FREED"
  else finish failed "${CODE:-NOT_ALL}" "Not everything could be cleaned. $words" "$FREED"; fi
}

# ── One job at a time ───────────────────────────────────────────

# Nobody waits for a job: whoever pressed second hears so at once. Only somebody who just looks at the
# lock, for a moment, is waited for.
lock() {
  local i
  exec 9>>"$CARE/lock" || return 1
  for i in 1 2 3 4 5; do
    if flock -n 9; then return 0; fi
    if at_work; then return 1; fi
  done
  return 1
}
at_work() {   # who holds the lock? BUSY is its job, empty for the deploy of GitHub; fails when nobody does
  local f
  BUSY=''
  [[ -e $CARE/lock ]] && has flock || return 1
  for f in once again; do      # a job that just begins gives its name a moment after it took the lock
    if ( exec 8<"$CARE/lock" && flock -s -n 8 ); then return 1; fi
    for f in "$CARE"/at-work.*; do BUSY=${f##*/at-work.}; done
    [[ -z $BUSY ]] || return 0
    sleep 0.4
  done
}

# The order of a request or of the command line. Everything in it is checked here, whoever asks.
order() {
  local kind=${1-} i j known
  (( $# )) && shift
  case $kind in
    clean)
      (( $# >= 1 && $# <= ${#IDS[@]} )) || { WHY='Which one? '"${IDS[*]}"; return 1; }
      for i in "$@"; do
        known=''
        for j in "${IDS[@]}"; do if [[ $i == "$j" ]]; then known=yes; fi; done
        [[ -n $known ]] || { WHY='That is not on the list of what can be cleaned.'; return 1; }
      done ;;
    *) WHY='That is not one of its orders. `bash scripts/care.sh help` lists them.'; return 1 ;;
  esac
}

# Takes the lock, writes the first line and lets go of the job. Ends at once, and with it the last
# thing that ties the job to whoever asked. Says { job } or { busy } or { refused }.
start() {
  local copy i
  local -a old run
  order "$@" || { js "$WHY"; printf '{"refused":%s}\n' "$J"; return 64; }
  missing
  if (( ${#LACKS[@]} )); then js "This is missing on the server: ${LACKS[*]}"; printf '{"refused":%s}\n' "$J"; return 64; fi
  if ! care_folder 2>/dev/null; then printf '{"refused":"The folder for the jobs could not be made."}\n'; return 64; fi
  if ! lock; then
    or_null "$BUSY"; printf '{"busy":%s}\n' "$J"
    return 75
  fi
  touch -- "$CARE/lock" 2>/dev/null || true                            # so old is the job (deploy.yml)
  rm -f -- "$CARE"/at-work.*
  now
  JOB=${NOW//[-:.]/}-$1-$(printf '%04x%04x' "$RANDOM" "$RANDOM")
  FILE=$CARE/$JOB.jsonl
  # The oldest go first: on a disk that is full to the last file there is no place for a new one before.
  old=("$CARE"/*.jsonl)
  for (( i = 0; i < ${#old[@]} - KEEP_JOBS + 1; i++ )); do rm -f -- "${old[i]}"; done
  if ! { (umask 077; : >"$FILE"); } 2>/dev/null && (( ${#old[@]} > 1 )); then rm -f -- "${old[0]}" "${old[1]}"; fi
  { (umask 077; : >>"$FILE"; : >"$CARE/at-work.$JOB"); } 2>/dev/null || true
  first_line "$@"
  # From a copy, and only if it is whole: into a full disk goes an empty one.
  copy=$CARE/run.sh
  if ! { cp -f -- "$APP/scripts/care.sh" "$copy" && [[ $(<"$copy") == "$(<"$APP/scripts/care.sh")" ]]; } 2>/dev/null; then copy=$APP/scripts/care.sh; fi
  run=(env -i "HOME=$HOME" "PATH=$GIVEN_PATH")
  if [[ -n ${PM2_HOME-} ]]; then run+=("PM2_HOME=$PM2_HOME"); fi
  if [[ -n $R ]]; then for i in SYSTEMROOT WINDIR TEMP TMP MSYS MSYS2_ARG_CONV_EXCL; do [[ -z ${!i-} ]] || run+=("$i=${!i}"); done; fi
  if has setsid; then run+=(setsid); fi
  cd -- "$APP"
  ( trap '' HUP; "${run[@]}" bash "$copy" work "$JOB" "$@" </dev/null >/dev/null 2>&1 & )
  printf '{"job":"%s"}\n' "$JOB"
}

# The job itself. It has the lock from `start` and gives it back by ending.
work() {
  JOB=$1; shift
  [[ $JOB =~ ^[0-9]{8}T[0-9]{9}Z-[a-z-]+-[0-9a-f]{8}$ ]] && { : >&9; } 2>/dev/null || exit 64
  order "$@" || exit 64
  FILE=$CARE/$JOB.jsonl
  SECONDS=0
  trap 'broke' EXIT
  trap 'CODE=STOPPED; exit 1' TERM INT
  trap '' HUP PIPE
  [[ -s $FILE ]] || first_line "$@"
  runtime
  local kind=$1; shift
  "do_${kind//-/_}" "$@"
}
broke() {
  trap '' TERM INT
  if [[ $CODE == STOPPED ]]; then finish failed STOPPED 'Somebody ended this before it was done.'
  else finish failed "${CODE:-BROKE}" 'This broke off in the middle. What is written above was done.'; fi
}

# ── What is there now ───────────────────────────────────────────

boots() {
  has systemctl || { J=null; return; }
  local said
  said=$(timeout -k 2 10 systemctl is-enabled "pm2-$(id -un)" 2>/dev/null </dev/null) || true
  case $said in enabled|enabled-runtime) J=true ;; disabled|masked|static|not-found) J=false ;; '') J=false ;; *) J=null ;; esac
}

# The programs of PM2, only what the page needs: everything else in that list is full of secrets, so
# it goes through a pipe and nowhere else.
processes() {
  ROWS=()
  pm2_lives || return 1
  mapfile -t ROWS < <(timeout -k 5 20 "${RUN[@]}" "$PM2" jlist 2>/dev/null </dev/null 9>&- | timeout -k 5 20 "$NODE" -e '
    let said = ""; process.stdin.on("data", (d) => { said += d; }).on("end", () => {
      let list = [];
      for (const { index } of said.matchAll(/^\[/gm)) { try { list = JSON.parse(said.slice(index)); break; } catch { /* words of PM2 come first */ } }
      const n = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
      for (const { name, pid, monit, pm2_env: e = {} } of Array.isArray(list) ? list : []) {
        if (!/^[\w.-]{1,60}$/.test(name)) continue;
        const since = e.status === "online" && Number.isFinite(e.pm_uptime) ? new Date(e.pm_uptime).toISOString() : "-";
        const at = /^[0-9a-f]{40}$/.test(e.versioning?.revision) ? e.versioning.revision : "-";
        console.log([name, /^[\w ]{1,30}$/.test(e.status) ? e.status.replaceAll(" ", "_") : "-", since, n(e.restart_time), n(monit?.memory), n(monit?.cpu), pid || 0, at].join(" "));
      }
    });' 2>/dev/null)
  ROWS=("${ROWS[@]%$'\r'}")
}

in_git() { RC=0; OUT=$(cd -- "$APP" && GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND='ssh -o BatchMode=yes' timeout -k 5 "$1" git "${@:2}" </dev/null 2>/dev/null) || RC=$?; return "$RC"; }
running_version() {   # of the API that runs, as PM2 noted it at its start; else what lies in the folder
  local r
  VERSION=''
  for r in "${ROWS[@]}"; do if [[ $r == 'sid-be '* ]]; then VERSION=${r##* }; fi; done
  if [[ $VERSION =~ ^[0-9a-f]{40}$ ]] && in_git 10 cat-file -e "$VERSION^{commit}"; then return 0; fi
  VERSION=''
  in_git 10 rev-parse --verify 'HEAD^{commit}' || return 1
  VERSION=$OUT
}
version_json() {   # a commit, into J
  local id title at
  J=null
  in_git 10 log -1 '--format=%H%n%cI%n%s' "$1" -- || return 0
  { read -r id; read -r at; IFS= read -r title; } < <(printf '%s\n' "$OUT") || true
  js "$title"; J="{\"id\":\"$id\",\"title\":$J,\"at\":\"$at\""
}

# all | quick: without what needs administrator rights and without what can be cleaned | busy: only who is at work
state() {
  local r name status since restarts memory cpu _ n out='' busy=null version=null i root=null
  if at_work; then or_null "$BUSY"; busy="{\"id\":$J}"; fi
  if [[ $1 == busy ]]; then printf '{"busy":%s}\n' "$busy"; return; fi
  runtime
  missing
  processes || true
  for n in "${NAMES[@]}"; do
    for r in "${ROWS[@]}"; do
      read -r name status since restarts memory cpu _ <<<"$r"
      [[ $name == "$n" ]] || continue
      if [[ $since == - ]]; then since=null; else since="\"$since\""; fi
      out+="${out:+,}{\"name\":\"$name\",\"status\":\"${status//_/ }\",\"since\":$since,\"restarts\":$restarts,\"memory\":$memory,\"cpu\":$cpu}"
    done
  done
  if has git && running_version; then version_json "$VERSION"; if [[ $J != null ]]; then version="$J}"; fi; fi
  boots
  printf '{"busy":%s,"version":%s,"processes":[%s],"bootsByItself":%s' "$busy" "$version" "$out" "$J"
  if [[ $1 == all ]]; then
    if has_root; then root=true; else root=false; fi
    out=''
    for i in "${IDS[@]}"; do
      look "$i"
      or_null "$WHY"
      out+="${out:+,}{\"id\":\"$i\",\"bytes\":${BYTES:-null},\"can\":$([[ -n $CAN ]] && printf true || printf false),\"why\":$J}"
    done
    printf ',"root":%s,"items":[%s]' "$root" "$out"
  fi
  out=''
  for i in "${LACKS[@]}"; do out+="${out:+,}\"$i\""; done
  printf ',"missing":[%s]}\n' "$out"
}

# ── The command line ────────────────────────────────────────────

follow() {   # shows a job line by line until it has ended
  local n=0 l quiet=0
  local -a all
  while :; do
    mapfile -t all <"$FILE"
    for (( ; n < ${#all[@]}; n++ )); do
      l=${all[n]}
      [[ $l == *'}' ]] || break
      if [[ $l =~ \"say\":\"(([^\"\\]|\\.)*)\" ]]; then printf '%s\n' "${BASH_REMATCH[1]//\\\"/\"}"; fi
      if [[ $l == *'"end":"done"'* ]]; then return 0; elif [[ $l == *'"end":"failed"'* ]]; then return 1; fi
      quiet=0
    done
    sleep 0.5
    quiet=$(( quiet + 1 ))
    if (( quiet % 20 == 0 )) && ! at_work; then printf 'It ended without a word about how.\n'; return 1; fi
  done
}

help() {
  cat <<'WORDS'
care.sh looks after this server.
  state                    what can be done now, as JSON. Changes nothing
  clean <id> [<id> ...]    pip-cache npm-cache apt-cache journal old-logs site-logs join-uploads ollama old-snaps
One job runs at a time. It goes on when the line breaks off; data/care has what each one did.
WORDS
}

main() {
  local said rc=0
  case ${1-help} in
    help|-h|--help) help; return ;;
  esac
  where
  case $1 in
    state) case ${2-} in quick|busy) state "$2" ;; *) state all ;; esac ;;
    start) shift; start "$@" ;;
    work) shift; work "$@" ;;
    *)
      said=$(start "$@") || rc=$?
      if (( rc == 75 )); then quit 75 'Another job is at work. Try again when it is done.'; fi
      if (( rc )); then said=${said#*\"refused\":\"}; quit "$rc" "${said%\"*}"; fi
      said=${said#*\"job\":\"}
      FILE=$CARE/${said%\"*}.jsonl
      follow ;;
  esac
}

main "$@"
exit
}
