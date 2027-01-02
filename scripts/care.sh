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
#          NOT_READY, NO_ROOM, NOT_FETCHED      a deploy or a restart that changed nothing
#          WENT_BACK, NOT_UP, DOWN              the version before runs; a program didn't come up; the API doesn't answer
#          GONE, REFUSED                        the key fits nothing any more; in use, a link, another disk
#          WALL, MISSING                        the room for programs: a wall doesn't hold; something isn't on the server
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

readonly IDS=(pip-cache npm-cache apt-cache journal old-logs site-logs join-uploads ollama old-snaps docker-unused old-node old-packages crash-dumps old-models)
readonly NAMES=(sid-be-consumer sid-be-editor sid-be-judge face-service sid-be)     # the API last
MOST=2400                                                              # seconds for a whole job
readonly KEEP_JOBS=50
readonly START_NEEDS=$(( 200 * 1024 * 1024 ))                           # free on the disk, or nothing is restarted
readonly FLUSH_NEEDS=$(( 50 * 1024 * 1024 ))                            # free on the disk, or the log of PM2 itself isn't emptied
readonly JOURNAL_KEEPS=$(( 200 * 1024 * 1024 ))
readonly NO_RIGHTS='This needs administrator rights, and the server does not give them to the site.'
readonly NOTHING='There is nothing to clean.'
LATER=()                                                                # ids `state` leaves to `advice`, see care-unused.sh
readonly UNSEEN='Who uses it could not be looked at, so it stays.'
readonly HALF='Not everything could be looked at, so this is not certain.'
readonly MEANWHILE='It was used after this page has shown it, so it stays. Look at it again, then you can press again.'
# How the site itself measures the disk (services/admin/diskUsage.js). It names every large folder, and uses none.
readonly MEASURES='du -x -0 -a -d1 -B1 -- '

declare -A NAME=() WORDS=()
declare -A MINE=() PROGRAM=()
declare -A HELD=() OWN=() TWICE=()
declare -a NODES=() MODELS=() BY=() DIRS=() LOST=() GIVEN=()                                      # filled by care-unused.sh
declare -a T=() USES=() INODES=() INSIDE=() ABOVE=() SAYS=() STARTS=() ENVS=() BOXES=() REACH=() LEADS=() PLACES=() HOMES=() HOW=()
PM2_SAID='' PLACE='' SETTLED='' BARE='' OLLAMA_SAYS=''
SINCE='' UNKNOWN='' RECENT='' UNTOLD='' MARK=''                           # see as_shown
OUT='' RC=0 WAS_FULL='' WHY='' CAN='' BYTES='' ROOT='' FILE='' JOB='' ENDED='' CODE='' FREED=0 LAST_WORD=''

quit() { printf '%s\n' "$2" >&2; exit "$1"; }
has() { command -v -- "$1" >/dev/null 2>&1; }

# ── Where everything is ─────────────────────────────────────────

where() {
  local self folder people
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

# On a disk that is full to the last byte not even an empty folder can be made, and that is when
# somebody cleans. So the folder is there from the start of the API on (services/care/index.js), with a
# megabyte in the file `room` that a job gives away before it writes anything, and sets aside again at its end.
care_folder() {
  rm -f -- "$CARE/room" 2>/dev/null || true
  [[ -d $CARE ]] || (umask 077; mkdir -p -- "$CARE") || return 1
  [[ -e $CARE/lock ]] || (umask 077; : >>"$CARE/lock")
}
set_aside() { { (umask 077; head -c 1048576 /dev/zero >"$CARE/room"); } 2>/dev/null || rm -f -- "$CARE/room" 2>/dev/null || true; }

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
    if pm2_pid; then surroundings "$PM2_PID" || true; fi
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
# The number of PM2's main process. It stands in pm2.pid, but not when PM2 started on a full disk.
is_pm2() {
  local name='' home
  [[ $1 =~ ^[1-9][0-9]*$ && -O $R/proc/$1 ]] || return 1
  { IFS= read -r -d '' name <"$R/proc/$1/cmdline"; } 2>/dev/null || true
  [[ $name =~ ^PM2\ v[^\ ]+\ God\ Daemon\ \((.+)$ ]] || return 1
  home=${BASH_REMATCH[1]%)}                            # the system cuts a long name off
  [[ ${PM2DIR#"$R"} == "$home"* ]]
}
pm2_pid() {
  local d
  PM2_PID=''
  { read -r PM2_PID <"$PM2DIR/pm2.pid"; } 2>/dev/null || true
  if is_pm2 "$PM2_PID"; then return 0; fi
  for d in "$R"/proc/[0-9]*; do PM2_PID=${d##*/}; if is_pm2 "$PM2_PID"; then return 0; fi; done
  PM2_PID=''
  return 1
}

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
  more+=${5-}
  write "{\"at\":\"$NOW\",\"step\":\"$1\",\"say\":$J$more}"
}

first_line() {   # words of the order: kind and ids
  local kind=$1 ids='' i mode='' say
  shift
  js "$(says "$kind" "$@")"; say=$J
  case $kind in
    deploy) set -- ;;
    restart) mode=",\"mode\":\"${2-normal}\""; set -- "$1" ;;
  esac
  for i in "$@"; do
    if [[ $kind == @(clean|trash|empty-trash) ]]; then i=${i%%:*}; fi
    if [[ $kind != empty-trash ]]; then js "$i"; ids+=${ids:+,}$J; fi
  done
  now
  write "{\"at\":\"$NOW\",\"step\":\"start\",\"say\":$say,\"kind\":\"$kind\",\"ids\":[$ids]$mode,\"by\":\"script\"}"
}

says() {
  case $1 in
    clean) printf 'Cleaning begins.' ;;
    restart) if [[ $2 == all ]]; then printf 'The server is restarted'; else printf '%s is restarted' "$2"; fi; if [[ ${3-} == force ]]; then printf ' by force'; fi; printf '.' ;;
    deploy) printf 'Looking for the newest version.' ;;
    trash) printf 'Something from the home folder goes into the trash.' ;;
    untrash) printf 'Something from the trash is put back.' ;;
    empty-trash) printf 'The trash is emptied.' ;;
    judge)
      case $2 in
        plan) printf 'The room for programs: what would come, and how large it is.' ;;
        install) printf 'The room for programs is put in place. This can take half an hour.' ;;
        check) printf 'The room for programs: every wall and every language is tried.' ;;
        look) printf 'The room for programs: one room is opened.' ;;
        undo) printf 'The room for programs and its compilers are taken away.' ;;
        switch-*) printf 'The room for programs: the renewal once a day is switched %s.' "${2#switch-}" ;;
        *) printf 'The room for programs: is there a newer gVisor?' ;;
      esac ;;
  esac
}

finish() {   # done|failed, code, words, freed bytes
  local i freed=${4-} code=null
  [[ -z $ENDED ]] || return 0
  ENDED=yes
  [[ $freed =~ ^[0-9]+$ ]] || freed=null
  if [[ -n $2 ]]; then code="\"$2\""; fi
  now; js "$3"
  write "{\"at\":\"$NOW\",\"end\":\"$1\",\"freedBytes\":$freed,\"code\":$code,\"say\":$J$LAST_WORD}"
  for (( i = 0; i < 10 && ${#WAIT[@]}; i++ )); do sleep 1; write; done
  set_aside
  # A log that couldn't be written while the disk was full is opened again. PM2 answers a little earlier.
  if [[ -n $WAS_FULL ]] && room_to_start && pm2_lives && pm2 60 reloadLogs; then sleep 1; fi
  pm2_room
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

# ── What counts as an answer ────────────────────────────────────

# While a look is watched, every helper it asks goes through `watched`, so that no look decides for itself if
# one that ended badly has said something. Whatever `answered` doesn't know means that nobody can tell, and then
# what was looked at stays. Most helpers run behind a pipe, where nothing can be remembered, so there is a file
# that is gone as soon as one of them fails. It is empty: a full disk has room for that.
readonly HELPERS=(sudo timeout grep find sort awk sed tr cat od stat uname realpath sha256sum crontab systemctl)
NOTED='' WATCHING=0

answered() {   # program, how it ended, what it complained about
  case $1:$2 in
    *:0|grep:1|true:*) return 0 ;;                            # `sudo true` is the question if there are rights
    test:1|journalctl:1) [[ -z $3 ]]; return ;;               # no, and no line of that kind
    crontab:1) [[ $3 == 'no crontab for '* ]]; return ;;
    grep:2|find:1|stat:1|realpath:1|cat:1|sha256sum:1|od:1) if just_gone "$3"; then return 0; fi ;;
  esac
  [[ -n ${ALSO-} && " $ALSO " == *" $2 "* ]]                  # named where it is asked, with the reason
}
# Is all it says that a file or a process is not there any more? One that has ended and wasn't fetched yet has
# no list of what is hung in, and that is called an invalid argument.
just_gone() {
  local l
  [[ -n $1 ]] || return 1
  while IFS= read -r l; do
    if [[ $l == *': No such file or directory' || $l == *': No such process' ]]; then continue; fi
    # Without administrator rights what belongs to others can't be asked. Only what belongs to us goes then.
    if [[ $ROOT == no && ( $l == *': Permission denied' || $l == *': Operation not permitted' ) ]]; then continue; fi
    [[ $l =~ /proc/([0-9]+)/[a-z]+\'?:\ Invalid\ argument$ ]] || return 1
    { read -r l <"$R/proc/${BASH_REMATCH[1]}/stat"; } 2>/dev/null || continue
    [[ ${l##*) } == Z* ]] || return 1
  done <<<"$1"
}
watched() {   # the helper and what it is asked
  local i name=$1 rc=0 said=''
  for i in "$@"; do case $i in sudo|timeout|env|nice|-*|*=*|[0-9]*) ;; *) name=${i##*/}; break ;; esac; done
  # It only says how large something is, and that is no question of who uses it.
  if [[ $name == du ]]; then command "$@"; return; fi
  { said=$(command "$@" 2>&1 >&4 4>&-) || rc=$?; } 4>&1
  if [[ -n $said ]]; then printf '%s\n' "$said" >&2; fi
  if [[ -n $NOTED ]] && ! answered "$name" "$rc" "$said"; then command rm -f -- "$NOTED"; fi
  return "$rc"
}
watch() {
  local i
  WATCHING=$(( WATCHING + 1 ))
  (( WATCHING == 1 )) || return 0
  for i in /dev/shm "${TMPDIR:-/tmp}" "$CARE"; do if NOTED=$(mktemp "$i/care-look.XXXXXXXX" 2>/dev/null); then break; fi; NOTED=''; done
  for i in "${HELPERS[@]}"; do if type -P "$i" >/dev/null; then eval "$i() { watched $i \"\$@\"; }"; fi; done
}
sure() { [[ -n $NOTED && -e $NOTED ]]; }
unwatch() { WATCHING=$(( WATCHING - 1 )); (( WATCHING == 0 )) || return 0; unset -f "${HELPERS[@]}" || true; if [[ -n $NOTED ]]; then rm -f -- "$NOTED"; fi; NOTED=''; }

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
    if [[ ${#w[@]} == 1 && ${w[0]} == *' '* ]]; then read -r -d '' -a w <<<"${w[0]}" || true; fi      # npm calls itself `npm install …`
    if [[ "${w[*]} " == *"$MEASURES"* ]]; then continue; fi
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
      # Who only asks what it would do changes nothing. A look of our own does that.
      apt) if [[ $n =~ (^|\ )(apt|apt-get|aptitude|dpkg|unattended-upgrades?|apt\.systemd\.daily|do-release-upgrade)$ && ! ${WORDS[$pid]} =~ \ (-s|--simulate|--just-print|--dry-run|--recon|--no-act)(\ |$) ]] && ! ours "$pid"; then return 0; fi ;;
    esac
  done
  return 1
}

# Was it started by a look of this script, in another process, or does it measure the disk for the site? Such a one
# reads and uses nothing. When its parents can't be told, it counts as somebody else.
ours() {   # pid
  local p=$1 i l
  local -a w=()
  { mapfile -d '' -t w <"$R/proc/$p/cmdline"; } 2>/dev/null || true
  if [[ "${w[*]} " == *"$MEASURES"* ]]; then return 0; fi
  for i in 1 2 3 4 5 6 7 8 9; do
    { read -r l <"$R/proc/$p/stat"; } 2>/dev/null || return 1
    l=${l##*) } l=${l#* } p=${l%% *}
    [[ $p =~ ^[0-9]+$ ]] && (( p > 1 )) || return 1
    w=()
    { mapfile -d '' -t w <"$R/proc/$p/cmdline"; } 2>/dev/null || return 1
    if [[ " ${w[*]} " == *care.sh\ @(advice|state|home|hidden)\ * ]]; then return 0; fi
  done
  return 1
}

pattern() { local s=$1 c i; Q=''; for (( i = 0; i < ${#s}; i++ )); do c=${s:i:1}; case $c in [\*\?\[\\]) Q+="\\$c" ;; *) Q+=$c ;; esac; done; }

# Links of processes that lead to something, as `/proc/<pid>/… <target>`, into USES: places, `--`, what
# find should look for. Processes vanish all the time, so how find ends says little. It says `/proc` itself
# as its very last place, and only if that came it has seen everything. Else nobody can tell, and WHY says so.
links() {
  local -a at=()
  while [[ $1 != -- ]]; do at+=("$1"); shift; done
  shift
  # A server can hide the processes of others. Then the list of them that came in here is too short.
  if [[ -z $R && ! -r /proc/1/cmdline ]]; then WHY=$UNSEEN; return 1; fi
  limit 60
  local -a how=(timeout -k 5 "$LIMIT") all=()
  local -A mine=()
  local i
  if has_root; then how=(sudo -n "${how[@]}"); fi
  mapfile -d '' -t USES < <("${how[@]}" find "${at[@]}" "$R/proc" -maxdepth 1 \( -path "$R/proc" -printf 'all\0' -prune \) -o \( -type l \( "$@" \) -printf '%p %l\0' \) 2>/dev/null </dev/null || true)
  if (( ${#USES[@]} == 0 )) || [[ ${USES[-1]} != all ]]; then WHY=$UNSEEN; return 1; fi
  unset 'USES[-1]'
  for i in "${USES[@]}"; do
    pid_of "$i"
    if [[ -z ${mine["$PID"]-} ]]; then if ours "$PID"; then mine["$PID"]=yes; else mine["$PID"]=no; fi; fi
    if [[ ${mine["$PID"]} == no ]]; then all+=("$i"); fi
  done
  USES=("${all[@]}")
}
# Everything that is open, loaded, run or stood in at a path or below it.
uses() {
  local -a at=()
  local d
  pattern "$1"
  for d in "$R"/proc/[0-9]*; do at+=("$d/fd" "$d/map_files" "$d/cwd" "$d/exe"); done
  links "${at[@]}" -- -lname "$Q" -o -lname "$Q/*"
}
pid_of() { PID=${1#"$R/proc/"}; PID=${PID%%/*}; }

# The files below a folder somebody has open, as arguments for find: a program goes on writing into a
# log that was put aside until it is told.
not_open() {
  local i
  INODES=()
  uses "$1" || return 1
  local -a open=() found=()
  for i in "${USES[@]}"; do if [[ ${i%% *} == */fd/* ]]; then open+=("${i%% *}"); fi; done
  (( ${#open[@]} )) || return 0
  local -a how=()
  if has_root; then how=(sudo -n); fi
  # The app comes last: then it was told about all of them.
  mapfile -t found < <("${how[@]}" stat -L -c %i -- "${open[@]}" "$APP" 2>/dev/null </dev/null || true)
  if (( ${#found[@]} == 0 )) || [[ ${found[-1]} != "$(stat -c %i -- "$APP")" ]]; then WHY='Who uses it could not be looked at, so it stays.'; return 1; fi
  unset 'found[-1]'
  for i in "${found[@]}"; do if [[ $i =~ ^[0-9]+$ ]]; then INODES+=(! -inum "$i"); fi; done
}

# ── Who uses it under another name ──────────────────────────────

# What a path is called on its own file system, which is how mountinfo counts: DEV and INNER. OWN is the
# list of what is hung in here.
on_disk() {
  local dev top at most=-1 _
  DEV='' INNER=${1#"$R"} OWN=()
  if [[ ! -r $R/proc/self/mountinfo ]]; then [[ -n $R ]]; return; fi
  while read -r _ _ dev top at _; do
    OWN["$dev $top $at"]=yes
    printf -v at '%b' "$at"; printf -v top '%b' "$top"
    if [[ $at == / ]]; then at=$R; fi
    if [[ $1/ == "$at"/* ]] && (( ${#at} >= most )); then most=${#at} DEV=$dev INNER=${top%/}${1#"$at"}; fi
  done <"$R/proc/self/mountinfo"
  (( most >= 0 ))
}
# A container calls a folder of this server by a name of its own, and that name is all the links of its
# processes show. What it has of the folder at this path stands in its own list of what is hung in:
#   INSIDE   `<process> <what comes behind the path>`: a part of it, or all of it, was given to the container
#   ABOVE    what the path is called in a container that was given something further up
# Every process may be asked that, and those with the same list are asked once.
elsewhere() {
  local sum f own='' seen=' ' _
  local -a all=("$R"/proc/[0-9]*/mountinfo) lists=()
  INSIDE=() ABOVE=() MINE=()
  on_disk "$1" || { WHY=$UNSEEN; return 1; }
  if [[ -r $R/proc/self/mountinfo ]]; then read -r own _ < <(sha256sum <"$R/proc/self/mountinfo") || true; hung self "$R/proc/self/mountinfo" "$1"; fi
  if (( ${#all[@]} )); then mapfile -t lists < <(sha256sum -- "${all[@]}" 2>/dev/null || true); fi
  if (( ${#lists[@]} == 0 )) && [[ -z $R || ${#all[@]} != 0 ]]; then WHY=$UNSEEN; return 1; fi
  for f in "${lists[@]}"; do
    sum=${f%% *} f=${f#* ?}
    if [[ $sum == "$own" || $seen == *" $sum "* ]]; then continue; fi
    seen+="$sum "
    pid_of "$f"
    hung "$PID" "$f" "$1"
  done
}
# One such list. The one of this script itself is asked as `self`: that is a second place without a container,
# and MINE says of a name in ABOVE that it is one of this server.
hung() {   # process, its list, the path
  local dev top at back _
  while read -r _ _ dev top at _; do
    if [[ ( -n $DEV && $dev != "$DEV" ) || ( $1 != self && -n ${OWN["$dev $top $at"]-} ) ]]; then continue; fi
    printf -v at '%b' "$at"; printf -v top '%b' "$top"
    if [[ $top/ == "$INNER"/* ]]; then
      back=${top#"$INNER"}
      if [[ $1 != self || $R${at#"$R"} != "$3${back%/}" ]]; then INSIDE+=("$1 $back"); fi
    fi
    if [[ $INNER/ == "${top%/}"/* ]]; then
      back=${INNER#"${top%/}"}
      # A service that is shut off from the rest sees the same folders under their own names.
      if [[ ${at%/}$back != "${3#"$R"}" ]]; then
        if [[ $1 == self ]]; then at=$R${at#"$R"}; if [[ ${at%/}$back == "$3" ]]; then continue; fi; MINE["${at%/}$back"]=yes; fi
        ABOVE+=("${at%/}$back")
      fi
    fi
  done <"$2" 2>/dev/null || true
}
# What processes have open below these names that containers have for a folder, into USES.
above() {
  local i
  local -a at=() names=()
  USES=()
  (( ${#ABOVE[@]} )) || return 0
  for i in "${ABOVE[@]}"; do pattern "$i"; names+=(-o -lname "$Q/*"); done
  for i in "$R"/proc/[0-9]*; do at+=("$i/fd" "$i/map_files" "$i/cwd" "$i/exe"); done
  links "${at[@]}" -- "${names[@]:1}"
}
# ── Does anything outside reach it? ─────────────────────────────

# The one question for the folders of Ollama, for what is put away from the home folder, and for each thing in
# the trash before it is gone for good. REACH gets `<path in there>\036<how>\036<who>`:
#   open      this process has it open or loaded, runs it or stands in it
#   named     the same, under the name it has in a container
#   mounted   this process has it mounted somewhere else too; `self` is this server, without a container
#   disk      a file in there is mounted as a disk, so no process has it open
#   link      a link leads there, and this is where it lies
#   says      this file of settings names it, as it is or by a link; `PM2` and `program` are what was started with it
# When one of those who were asked could not say, it fails, and WHY says so: then everything stays.
reach() {   # files and folders
  local rc=0
  REACH=()
  watch
  near "$@" && far "$@" || rc=1
  if (( rc )) || ! sure; then WHY=$UNSEEN rc=1; fi
  unwatch
  return "$rc"
}
near() {
  local p i f d n
  scan
  for p in "$@"; do
    [[ -d $p ]] || continue
    uses "$p" || return 1
    for i in "${USES[@]}"; do pid_of "$i"; REACH+=("${i#* }"$'\036'"open"$'\036'"$PID"); done
    elsewhere "$p" || return 1
    for i in "${INSIDE[@]}"; do REACH+=("$p${i#* }"$'\036'"mounted"$'\036'"${i%% *}"); done
    above || return 1
    for i in "${USES[@]}"; do
      pid_of "$i"; i=${i#* }
      for f in "${ABOVE[@]}"; do if [[ $i == "$f"/* ]]; then REACH+=("$p${i#"$f"}"$'\036'"$([[ -n ${MINE["$f"]-} ]] && printf open || printf named)"$'\036'"$PID"); fi; done
    done
    for d in "$R"/sys/block/loop*/loop/backing_file; do
      f=''
      { read -r f <"$d"; } 2>/dev/null || [[ -n $f || ! -e $d ]] || return 1
      for n in "$p" "${!MINE[@]}"; do
        n=${n#"$R"} f=${f#"$R"}
        if [[ $f == "$n"/* ]]; then REACH+=("$p${f#"$n"}"$'\036'"disk"$'\036'); fi
      done
    done
  done
}
# The links where things are kept, and every path that is named by settings, by the scripts behind them, by PM2
# and by what was started: each may be a link, or lie behind one. LEADS says of each where it really leads, as
# `<where>\036<link, or who says it>\036<the path itself>`. PLACES and HOMES are where was looked. Of a file called
# .env nothing is read here.
gather() {
  if [[ $SETTLED == yes ]]; then return 0; fi
  local i r p token='(~|%h|[$]HOME|[$][{]HOME[}])?/[^][:space:]"'"'"'\\;,&|()<>=:]+'
  local -a at=() tops=("$HOME") bins=()
  LEADS=()
  settings || return 1
  PLACES=() HOMES=()
  for i in "$R/etc" "$R/usr/local/etc" "$R/usr/lib/systemd" "$R/lib/systemd"; do if [[ -d $i && ! -L $i && ! -L ${i%/*} ]]; then PLACES+=("$i"); fi; done
  with_rights 20
  mapfile -d '' -t HOMES < <("${HOW[@]}" find "$HOME" -maxdepth 2 \( -name '*.service' -o -name '*.conf' -o -name '*.yml' -o -name '*.yaml' -o -name '*.json' \) -xtype f -size -1000k -print0 2>/dev/null </dev/null)
  for i in "${SAYS[@]}" "${STARTS[@]}"; do i=${i%%$'\036'*}; if [[ $i != "$R"/etc/* ]]; then at+=("$i"); fi; done
  PM2_SAID=$(pm2_lists | tr '\0' '\n') || return 1
  for i in opt srv data mnt media root var/www var/lib usr/local etc; do if [[ -d $R/$i && ! -L $R/$i ]]; then tops+=("$R/$i"); fi; done
  for i in "$R"/home/*; do if [[ -d $i && ! -L $i && $i != "$HOME" ]]; then tops+=("$i"); fi; done
  for i in "$R"/usr/{bin,sbin,lib}; do if [[ -d $i && ! -L $i ]]; then bins+=("$i"); fi; done
  r=$(sed 's/[].[*^$#+?(){}|\\]/\\&/g' <<<"$R"); p=$(sed 's/[#&\\]/\\&/g' <<<"$R")
  i=$(sed 's/[#&\\]/\\&/g' <<<"${HOME#"$R"}")
  with_rights 60
  # Everything comes to the last one as its input, because everybody can read what a program was started with.
  mapfile -d '' -t LEADS < <({
    "${HOW[@]}" find "$R/" -maxdepth 2 \( -path "$R/proc" -o -path "$R/sys" -o -path "$R/dev" -o -path "$R/run" -o -path "$R/snap" \) -prune -o -type l -printf 'link\036%p\0'
    if (( ${#bins[@]} )); then "${HOW[@]}" find "${bins[@]}" -maxdepth 1 -type l -printf 'link\036%p\0'; fi
    "${HOW[@]}" find "${tops[@]}" -maxdepth 4 \( -name node_modules -o -name .git -o -path "$R/var/lib/docker" -o -path "$R/var/lib/containerd" -o -path "$R/var/lib/snapd" \) -prune -o -type l -printf 'link\036%p\0'
    {
      if (( ${#PLACES[@]} + ${#at[@]} + ${#HOMES[@]} )); then "${HOW[@]}" grep -rIHZoE --exclude='.env*' -e "$token" -- "${PLACES[@]}" "${at[@]}" "${HOMES[@]}" | tr '\0' '\036' || true; fi
      { grep -aoE -e "$token" <<<"$PM2_SAID" || true; } | sed 's/^/PM2\x1e/'
      { printf '%s\n' "${WORDS[@]}" | grep -aoE -e "$token" || true; } | sed 's/^/program\x1e/'
    } | sed -E "s#\x1e(~|%h|[$]HOME|[$][{]HOME[}])/#\x1e$i/#; s#\x1e($r)?/#\x1e$p/#; s#/+\$##; \#\x1e$r/(usr/s?bin|s?bin|dev|proc|sys)(/|\$)#d" | sort -u | tr '\n' '\0'
  } 2>/dev/null </dev/null | "${HOW[@]}" bash -c '
    set -o pipefail
    said=() paths=()
    # Of what is not there, a pattern or a file that is still to come, the folder it would lie in counts.
    while IFS= read -r -d "" l; do p=${l#*$'"'\036'"'}; while [[ -n $p && ! -e $p ]]; do [[ $p == */* ]] && p=${p%/*} || p=; done; if [[ -n $p ]]; then said+=("$l") paths+=("$p"); fi; done
    if (( ${#paths[@]} )); then
      mapfile -d "" -t to < <(printf "%s\0" "${paths[@]}" | xargs -0 realpath -m -z -- && printf "all\0")
      (( ${#to[@]} == ${#paths[@]} + 1 )) && [[ ${to[-1]} == all ]] || exit 1
      for i in "${!paths[@]}"; do printf "%s\036%s\0" "${to[i]}" "${said[i]}"; done
    fi
    printf "all\0"' gather 2>/dev/null)
  if (( ${#LEADS[@]} == 0 )) || [[ ${LEADS[-1]} != all ]]; then LEADS=(); return 1; fi
  unset 'LEADS[-1]'
}
far() {
  local i r p to
  gather || return 1
  for i in "${LEADS[@]}"; do
    to=${i%%$'\036'*}
    for p in "$@"; do
      if [[ $to != "$p" && $to != "$p"/* ]]; then continue; fi
      i=${i#*$'\036'} r=${i%%$'\036'*} i=${i#*$'\036'}
      if [[ $r == link ]]; then REACH+=("$to"$'\036'"link"$'\036'"$i"); else REACH+=("$to"$'\036'"says"$'\036'"$r"$'\036'"$i"); fi
      break
    done
  done
}
# The time limit and, where there are any, administrator rights, into HOW.
with_rights() { limit "$1"; HOW=(timeout -k 5 "$LIMIT"); if has_root; then HOW=(sudo -n "${HOW[@]}"); fi; }
where_of() {   # a file or a link, for the beginning of a sentence, into PLACE. Of the home folder it says no name.
  PLACE=${1#"$R"}
  if [[ $1 == PM2 ]]; then PLACE='A program of PM2'
  elif [[ $1 == program ]]; then PLACE='A program that runs'
  elif [[ $1 == "$HOME"/* ]]; then PLACE='Something in the home folder'
  elif [[ ! $PLACE =~ ^/[A-Za-z0-9/._@:+-]{1,120}$ ]]; then PLACE=${PLACE#/}; PLACE="Something in /${PLACE%%/*}"; [[ $PLACE =~ ^[A-Za-z0-9\ /._-]+$ ]] || PLACE='Something on this server'; fi
}

# What `reach` has found in this folder, by the name of the thing that lies directly in it: HELD says why it
# stays, and PROGRAM has the name when that is a program. What a thing says about itself doesn't hold it.
hold() {   # folder
  local i to way who
  HELD=() PROGRAM=()
  for i in "${REACH[@]}"; do
    to=${i%%$'\036'*} i=${i#*$'\036'} way=${i%%$'\036'*} who=${i#*$'\036'}
    [[ $to == "$1"/* ]] || continue
    to=${to#"$1"/}; to=${to%%/*}; who=${who%%$'\036'*}
    if [[ -z $to || -n ${HELD["$to"]-} || ( $way == @(link|says) && $who/ == "$1/$to"/* ) ]]; then continue; fi
    if [[ $way == open ]]; then PROGRAM["$to"]=${NAME[$who]-A}; PROGRAM["$to"]=${PROGRAM["$to"]%% *}; fi
    holds_it "$way" "$who"; HELD["$to"]=$J
  done
}
holds_it() {   # how, who: the sentence, into J
  case $1 in
    open) J=${NAME[$2]-A program}; J="${J%% *} uses it right now." ;;
    named) J='A container uses it right now.' ;;
    mounted) if [[ $2 == self ]]; then J='It is mounted at a second place too.'; else J='A container has it hung in.'; fi ;;
    disk) J='Something in it is mounted as a disk.' ;;
    link) where_of "$2"; if [[ $PLACE == /* ]]; then J="$PLACE is a link that leads to it."; else J='A link from elsewhere leads to it.'; fi ;;
    says) where_of "$2"; J="$PLACE names it." ;;
  esac
}
# Was it used since the page has shown it to whoever pressed? Nobody has said yes to that, whatever the advice was. RECENT
# has the time, or UNTOLD says that it could not be told just now, which whoever pressed has to know before, as UNKNOWN. With
# `always` it stays even so. J is the sentence then, and MARK what the page gets with it.
used_since() {
  [[ -n $SINCE ]] || return 1
  MARK=',"used":true' J=$MEANWHILE
  if [[ -n $RECENT ]] && (( RECENT >= SINCE )); then return 0; fi
  MARK='' J='When it was last used could not be told just now, so it stays.'
  [[ $UNTOLD == always ]] || { [[ -n $UNTOLD && -z $UNKNOWN ]] && has_root; }
}
# After `look`: is this thing still what the page has shown, or has it been used or has the advice become stricter? An
# order without a time comes from the command line, where nobody was shown anything.
as_shown() {   # id, the advice on show: `none` when it had none yet, `any` for a page that has none at all
  [[ -n $SINCE ]] || return 0
  if [[ -z $CAN ]]; then
    # Nothing of it is there any more, or all of it is used now.
    if [[ $BYTES == 0 && ( $1 != old-@(node|packages|models) || $WHY == "$NOTHING" ) ]]; then return 0; fi
    weigh "$1"; MARK='' J=$WHY
    if [[ $VERDICT == keep || $BYTES == 0 ]]; then MARK=',"used":true'; fi
    return 1
  fi
  weigh "$1"
  if used_since; then return 1; fi
  if [[ $2 == @(any|look) || $VERDICT == @(remove|fine) ]]; then return 0; fi
  MARK=',"used":true'
  if [[ $SAY == "$HALF" ]]; then MARK=''; fi
  J="Something has changed since this page has shown it. $SAY"
  if [[ $2 == none ]]; then J="This page had no advice for it yet. $SAY"; fi
  return 1
}
held() { reach "$1" || return 1; hold "$1"; }

# The lines of these files that say it, `<file>\036<line>`, into FOUND. Fails when one could not be read.
# Not \1 between them: bash itself marks with that byte what is quoted.
declare -a FOUND=()
lines_with() {   # extended pattern, files
  local what=$1 rc=0
  shift
  FOUND=()
  (( $# )) || return 0
  limit 30
  local -a how=(timeout -k 5 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  mapfile -t FOUND < <("${how[@]}" grep -IHZiE -e "$what" -- "$@" 2>/dev/null </dev/null | tr '\0' '\036')
  wait "$!" || rc=$?
  if (( rc > 1 )) && { (( WATCHING == 0 )) || ! sure; }; then WHY=$UNSEEN; return 1; fi
}
# What is written down about each container, also one that is stopped. Docker itself isn't asked: that
# would wake it, and with it containers. Without administrator rights nobody can read it.
containers() {
  local d
  BOXES=()
  for d in "$R"/var/lib/docker "$R"/var/snap/docker/common/var-lib-docker; do
    if [[ -d $d ]] && has_root && root 10 test -d "$d/containers"; then BOXES+=("$d/containers"); fi
  done
}
by() { local i; for i in "${BY[@]}"; do if [[ $i == "$1" ]]; then return 0; fi; done; BY+=("${1:0:60}"); }
# The name of a program for the beginning of a sentence, into WHOSE. Only if it is one of the system
# or of PM2's list: the others may tell what somebody has in the home folder.
public() {
  local n=${1%% *} i
  WHOSE='A program'
  [[ -n $1 ]] || return 1
  n=${n%:}
  for i in "${NAMES[@]}"; do if [[ $n == "$i" ]]; then WHOSE=$n; return 0; fi; done
  if [[ $n =~ ^[A-Za-z0-9][A-Za-z0-9._+-]{0,40}$ && ( $n == node || $n == PM2 || $n == python3 || -e $R/usr/bin/$n || -e $R/usr/sbin/$n || -e $R/usr/local/bin/$n ) ]]; then WHOSE=$n; return 0; fi
  return 1
}
# Everything that says what this server starts by itself and what it hands on to whom: units, cron, the
# web servers and containers, into SAYS. And into STARTS the scripts they start, `<script>\036<who starts it>`,
# and into DIRS the folders they start something in. Of files called .env only the names of the lines may be
# read, so they stand apart, in ENVS. LOST are units with a path that is only put together when they start.
settings() {
  if [[ $SETTLED == yes ]]; then return 0; fi
  local p l n rc=0 many=0 list='' also=''
  local -a at=()
  local -A WHOM=() LOCAL=() ON=()
  TWICE=()
  SAYS=() STARTS=() DIRS=() ENVS=() LOST=()
  for p in "$R"/etc/systemd/{system,user} "$R"/run/systemd/{system,user,transient} "$R"/usr/{local/lib,lib}/systemd/{system,user} "$HOME"/{.config,.local/share}/systemd/user \
    "$R"/etc/{crontab,anacrontab,rc.local,init.d} "$R"/etc/cron.{d,hourly,daily,weekly,monthly} "$R/var/spool/cron" "$R"/etc/{nginx,apache2,caddy,haproxy,supervisor}; do
    if [[ -e $p ]]; then at+=("$p"); fi
  done
  containers; at+=("${BOXES[@]}")
  if (( ${#at[@]} )); then
    limit 30
    local -a how=(timeout -k 5 "$LIMIT")
    if has_root; then how=(sudo -n "${how[@]}"); fi
    mapfile -d '' -t SAYS < <("${how[@]}" find -H "${at[@]}" -maxdepth 6 -xtype f -size -1000k ! -name '*-json.log*' ! -name '.env*' -print0 2>/dev/null </dev/null)
    wait "$!" || rc=$?
  fi
  if (( rc )) && { (( WATCHING == 0 )) || ! sure; }; then WHY=$UNSEEN; return 1; fi
  # Folders with a name of their own at the top and in /var may hold programs as well.
  for p in "$R"/*/ "$R"/var/*/; do
    p=${p%/}; p=${p#"$R"/}
    case $p in
      bin|boot|dev|etc|lib|lib32|lib64|libx32|'lost+found'|proc|run|sbin|snap|sys|tmp|usr|var) ;;
      var/backups|var/cache|var/crash|var/lock|var/log|var/mail|var/run|var/snap|var/spool|var/tmp) ;;
      *) also+="|$(sed 's/[].[*^$+?(){}|\\]/\\&/g' <<<"$p")" ;;
    esac
  done
  # Programs of one's own can be called by their name alone.
  for p in "$R"/usr/local/{bin,sbin}/* "$HOME"/{bin,.local/bin}/*; do
    l=${p##*/}
    if [[ -f $p && $l =~ ^[A-Za-z0-9_][A-Za-z0-9._+-]+$ ]]; then LOCAL["$l"]=$p; l=${l//./\\.}; list+="|${l//+/\\+}"; fi
  done
  local what="/(home|opt|srv|root|usr/local|data|mnt|etc$also)([^[:alnum:]_.-]|\$)|"'(~|%h)(/|[^[:alnum:]]|$)|\./|\$HOME|\$\{HOME\}|\.(sh|py|[cm]?js|pl|rb)([^[:alnum:]]|$)'
  if [[ -n $list ]]; then what+="|(^|[^[:alnum:]_./+-]|=[-@+!:]+)(${list#|})([^[:alnum:]_./+-]|\$)"; fi
  # A script may start another one, and that one a third.
  at=("${SAYS[@]}")
  for (( n = 0; n < 4 && ${#at[@]}; n++ )); do
    # A service or cron may start something by a name alone. In a script that would be each word of it.
    if (( n == 0 )); then p="|^[[:space:]]*((Exec[A-Za-z]+|EnvironmentFile|WorkingDirectory)=|[0-9*@])"; else p=''; fi
    lines_with "$what$p" "${at[@]}" || return 1
    rc=${#STARTS[@]}
    starts "$what" || return 1
    at=()
    for l in "${STARTS[@]:rc}"; do
      l=${l%%$'\036'*}
      case ${l#"$R"} in
        /usr/bin/*|/usr/sbin/*|/usr/lib/*) ;;
        /etc/*) if (( n == 0 )); then at+=("$l"); fi ;;      # settings a service reads, not those of the whole system behind them
        *) at+=("$l"); many=$(( many + 1 )) ;;
      esac
    done
    if (( many > 500 )); then WHY=$UNSEEN; return 1; fi
  done
}
# Which scripts do the lines in FOUND start? Into STARTS. What a script starts is started by whoever
# starts that script.
starts() {   # extended pattern: an absolute path only counts in a line that says it
  local p f='' who='' w in='' whole='' l t n word='[^][:space:]"'"'"';,&|()<>=]+'
  local -a names=() try=() ask=()
  local -A where=() lies=()
  for l in "${FOUND[@]}"; do
    if [[ ${l%%$'\036'*} != "$f" ]]; then
      f=${l%%$'\036'*}; who=${WHOM["$f"]-$f} n=$f
      # A unit and the files beside it, x.service.d/y.conf, belong together. Cron begins in the home folder.
      if [[ $who != "$f" ]]; then where["$n"]=${f%/*}$'\036'
      elif [[ $f == */systemd/* ]]; then n=${f%.d/*}; n=${n##*/}
      elif [[ $f == */cron* ]]; then where["$n"]=$HOME$'\036'; fi
    fi
    l=${l#*$'\036'}; l=${l//'\ '/$'\2'} in='' whole=''
    if [[ $who != "$f" || $l =~ $1 ]]; then whole=yes; fi
    if [[ $l =~ WorkingDirectory=|(^|[^[:alnum:]_])cd[[:space:]]|--(project-)?directory|--chdir ]]; then in=yes; fi
    if [[ $l =~ ^[[:space:]]*EnvironmentFile=(.*[]*?[].*)$ ]]; then
      given_files "${BASH_REMATCH[1]}" || { WHY=$UNSEEN; return 1; }
      for t in "${GIVEN[@]}"; do names+=("$n"$'\036'"$who"$'\036\036'"$t"); done
    fi
    if [[ $f == */systemd/* && $l =~ ^[[:space:]]*(Exec[A-Za-z]+|EnvironmentFile|WorkingDirectory)=(.*[[:space:]])?[-@+!:\"]*(/[^[:space:]]*%[a-su-zA-Z]|%[a-gi-su-zA-Z](/|$)|[$][{]?[A-Za-z_]+[}]?/) && ${BASH_REMATCH[3]} != [$]*HOME* ]] && here "$f"; then LOST+=("$f"); fi
    while [[ $l =~ $word ]]; do
      t=${BASH_REMATCH[0]}; l=${l#*"$t"}; bare "${t//$'\2'/ }"; t=$BARE
      if [[ -z $t ]]; then continue; fi                           # only signs
      if [[ -n ${LOCAL["$t"]-} ]]; then names+=("$n"$'\036'"$who"$'\036\036'"${LOCAL["$t"]}"); fi
      case $t in
        /*)
          if [[ -z $whole ]]; then continue; fi
          t=$R${t#"$R"}
          # What the kernel shows is no script, and some of it can't be read. Docker names it beside each container,
          # and the networks it keeps in /run as well.
          if [[ $t == "$R"/@(proc|sys|dev|run/docker|var/run/docker|var/lib/@(apt|containerd|docker|dpkg|snapd))/* ]]; then continue; fi
          if [[ -n $in && -d $t ]]; then DIRS+=("${t%/}"$'\036'"$who"); fi
          if [[ -d $t ]]; then where["$n"]+=${t%/}$'\036'; continue; fi
          if hidden_from_us "$t" && has_root; then ask+=("$t"); fi ;;
        ./*|*.sh|*.py|*.js|*.mjs|*.cjs|*.pl|*.rb) ;;
        # Any other word may be a file in the folder it begins in. What is written down about a container has too many.
        *) if [[ $who != "$f" || $f == */containers/* || ! $t =~ ^[[:alnum:]_.] ]]; then continue; fi ;;
      esac
      names+=("$n"$'\036'"$who"$'\036'"$in"$'\036'"$t")
    done
  done
  closed "${ask[@]}"
  for l in "${names[@]}"; do      # first the folders among them, since a name may stand before its folder
    t=${l##*$'\036'}
    if [[ ${lies["$t"]-} == d ]]; then n=${l%%$'\036'*} l=${l#*$'\036'}; where["$n"]+=${t%/}$'\036'; if [[ $l == *$'\036'yes$'\036'* ]]; then DIRS+=("${t%/}"$'\036'"${l%%$'\036'*}"); fi; fi
  done
  ask=()
  for p in no yes; do      # the second time those that only root can see
    for l in "${names[@]}"; do
      n=${l%%$'\036'*} l=${l#*$'\036'}; who=${l%%$'\036'*} t=${l##*$'\036'}; try=("$t")
      if [[ $t != /* ]]; then try=(); in=${where["$n"]-}; while [[ -n $in ]]; do try+=("${in%%$'\036'*}/${t#./}"); in=${in#*$'\036'}; done
      # A script may put the folder together by itself. Then its own is the likely one.
      elif [[ $n == /* && $n != "$who" ]]; then try+=("${n%/*}/${t##*/}"); fi
      for t in "${try[@]}"; do
        w=${WHOM["$t"]-}
        if [[ $w == "$who" || $t == "$APP"/* ]]; then continue; fi
        if [[ -n $w ]]; then
          TWICE["$t"]+=$'\036'$who                              # somebody else as well
          # The first one may be switched off, and this one not. Then what it starts is this one's, from here on.
          if switched_on "$w" || ! switched_on "$who"; then continue; fi
          WHOM["$t"]=$who; started "$t"; continue
        fi
        # An empty one says nothing, and what the kernel shows as an empty file can't be read.
        if [[ -f $t && -s $t || ${lies["$t"]-} == f ]]; then WHOM["$t"]=$who; started "$t"
        elif [[ $p == no && -z ${lies["$t"]-} ]] && hidden_from_us "$t" && has_root; then ask+=("$t"); fi
      done
    done
    if [[ $p == yes ]] || (( ${#ask[@]} == 0 )); then break; fi
    closed "${ask[@]}"
  done
}
switched_on() { local WHO; if [[ -z ${ON["$1"]-} ]]; then if author "$1"; then ON["$1"]=yes; else ON["$1"]=no; fi; fi; [[ ${ON["$1"]} == yes ]]; }
# What are these, which lie where we may not look? Into lies: d for a folder, f for a file with something in it.
closed() {
  local p
  (( $# )) || return 0
  for p in "$@"; do lies["$p"]=-; done
  limit 20
  while IFS= read -r -d '' p; do lies["${p:1}"]=${p:0:1}; done < <(sudo -n timeout -k 5 "$LIMIT" find -H "$@" -maxdepth 0 \( -type d -printf 'd%p\0' -o -type f ! -empty -printf 'f%p\0' \) 2>/dev/null </dev/null || true)
}
# The files behind `EnvironmentFile=`, into GIVEN: one, or all that fit a pattern. Fails when nobody can look there.
given_files() {
  local t=$1
  bare "${t%"${t##*[![:space:]]}"}"; t=$R${BARE#"$R"}
  GIVEN=("$t")
  [[ $t == *[]*?[]* ]] || return 0
  GIVEN=()
  if ! has_root && { hidden_from_us "$t" || [[ -d ${t%/*} && ! -r ${t%/*} ]]; }; then return 1; fi
  as "$(who_can)" 10 bash -c 'compgen -G "$0" || true' "$t" || return 1
  if [[ -n $OUT ]]; then mapfile -t GIVEN <<<"$OUT"; fi
}
# Was this unit written on this server, or did it come with a package?
here() { local f; f=$(realpath -e -- "$1" 2>/dev/null) || f=$1; [[ $f != "$R"/@(usr/lib|lib)/* ]]; }
started() { if [[ ${1##*/} == .env* ]]; then ENVS+=("$1"$'\036'"$who"); else STARTS+=("$1"$'\036'"$who"); fi; }
# systemd lets signs stand before a path, also several of them: `-` when it may be missing or may fail, and @ + ! : for
# how a program is started. The path behind them, into BARE. Whoever takes one out of a line asks this.
bare() {
  BARE=${1%\"}
  if [[ $BARE != --* ]]; then while [[ $BARE == [-@+!:\"]* ]]; do BARE=${BARE:1}; done; fi
  case $BARE in \~|%h|'$HOME'|'${HOME}') BARE=$HOME ;; \~/*) BARE=$HOME/${BARE:2} ;; '%h/'*) BARE=$HOME/${BARE:3} ;; '$HOME/'*) BARE=$HOME/${BARE:6} ;; '${HOME}/'*) BARE=$HOME/${BARE:8} ;; esac
}
# Is it not there, or does it lie in a folder we may not look into?
hidden_from_us() { local p=$1; [[ ! -e $p ]] || return 1; p=${p%/*}; while [[ -n $p && ! -e $p ]]; do p=${p%/*}; done; [[ -n $p && ! -x $p ]]; }
# A service that is switched off, doesn't run and is wanted by nobody needs nothing. When systemd doesn't
# say exactly that, it counts as on.
is_on() {
  local l said=''
  if [[ $1 == *@* ]] || ! has systemctl; then return 0; fi
  while read -r l; do
    case $l in
      ActiveState=inactive) said=yes ;;
      ''|UnitFileState=|UnitFileState=disabled|UnitFileState=masked*|WantedBy=|RequiredBy=|TriggeredBy=) ;;
      *) return 0 ;;
    esac
  done < <(timeout -k 2 10 systemctl show -p ActiveState,UnitFileState,WantedBy,RequiredBy,TriggeredBy -- "$1".{service,timer,socket,path} 2>/dev/null </dev/null || true)
  [[ -z $said ]]
}
# Who has written this line, into WHO. Fails for a service that is switched off.
author() {
  local n
  case $1 in
    "$HOME"/*) WHO='A service of the user' ;;
    */containers/*) WHO='A container' ;;
    */systemd/*)
      n=${1#*/systemd/*/}
      if [[ $n == *.service.@(wants|requires)/* ]]; then n=${n%/*}; fi
      n=${n%.d/*}; n=${n##*/}; n=${n%.wants}; n=${n%.requires}; n=${n%.*}
      [[ $n =~ ^[A-Za-z0-9@._:\\-]{1,60}$ ]] || n='A service'
      WHO=$n
      [[ $1 == */systemd/user/* ]] || is_on "$n" ;;
    */cron*|*/anacrontab) WHO='A line of cron' ;;
    */rc.local|*/init.d/*) WHO='The start of the server' ;;
    *) n=${1#"$R/etc/"}; WHO=${n%%/*} ;;
  esac
}
# Does one of these settings, or a file they start or give to a program, say this? WHO is its author then, and
# SCRIPT that file. What only comes before or behind something, or is described, isn't needed.
# Returns 1 when nobody does, and 2 when it could not be looked at.
said_in_settings() {   # extended pattern, pattern of files that don't count
  local l f i
  local -a scripts=()
  SCRIPT='' WHO=''
  settings && lines_with "$1" "${SAYS[@]}" || return 2
  for l in "${FOUND[@]}"; do
    f=${l%%$'\036'*} l=${l#*$'\036'}
    # shellcheck disable=SC2053
    if [[ ( $f == $2 && $f != *.service.@(wants|requires)/* ) || $l =~ ^[[:space:]]*([#\;]|After=|Before=|Description=|Documentation=) ]]; then continue; fi
    if author "$f"; then return 0; fi
  done
  for i in "${STARTS[@]}"; do f=${i%%$'\036'*}; scripts+=("$f"); done
  lines_with "$1" "${scripts[@]}" || return 2
  for l in "${FOUND[@]}"; do
    if [[ ${l#*$'\036'} =~ ^[[:space:]]*(#|//) ]]; then continue; fi
    for i in "${STARTS[@]}"; do if [[ ${i%%$'\036'*} == "${l%%$'\036'*}" ]] && author "${i#*$'\036'}"; then SCRIPT=${i%%$'\036'*}; return 0; fi; done
  done
  return 1
}

# The list PM2 saved, and the one it has now. Where somebody stood before he began to start them is of no use to anybody.
pm2_lists() {
  {
    if [[ -e $PM2DIR/dump.pm2 ]]; then cat -- "$PM2DIR/dump.pm2"; else printf '[]'; fi
    printf '\0'
    if pm2_lives; then timeout -k 5 20 "${RUN[@]}" "$PM2" jlist 2>/dev/null </dev/null 9>&- 7<&-; else printf '[]'; fi
  } | sed -E 's/"OLDPWD"( ?: ?)"([^"\\]|\\.)*"/"OLDPWD"\1""/g'
}
# Does a program name this, one that runs or one in the lists of PM2, or a line in the settings of the
# site? Then WHY says so, but never what stands there. Nobody can say: that counts as yes.
named_by_programs() {   # extended patterns: for words, for the names of settings, for the lists of PM2
  local pid said=''
  for pid in "${!WORDS[@]}"; do
    # Not this script, and not what only looks at sizes and files.
    case ${NAME[$pid]} in du|find|stat|rm|grep|sudo|timeout|*care.sh|*run.sh) continue ;; esac
    if ! is_ollama "$pid" && [[ ${WORDS[$pid]} =~ $1 ]]; then public "${NAME[$pid]}" || true; WHY="$WHOSE was started with its name, so it stays."; return 0; fi
  done
  if [[ ! -e $PM2DIR/dump.pm2 ]] && ! pm2_lives; then return 1; fi
  WHY=$UNSEEN
  [[ -n $NODE ]] || return 0
  # Of each version PM2 also keeps the title, and that may speak of anything.
  said=$(pm2_lists | timeout -k 5 30 "$NODE" -e '
    let said = ""; process.stdin.on("data", (d) => { said += d; }).on("end", () => {
      const list = (text) => { for (const { index } of text.matchAll(/^\[/gm)) { try { return JSON.parse(text.slice(index)); } catch { /* words of PM2 come first */ } } throw new Error(); };
      const text = JSON.stringify(said.split("\0").map(list), (name, value) => (name === "versioning" ? undefined : value));
      console.log(new RegExp(process.argv[1], "i").test(text) ? "yes" : "no");
    });' "$3" 2>/dev/null) || return 0
  case ${said%$'\r'} in
    no) WHY=''; return 1 ;;
    yes) WHY='A program of PM2 names it, so it stays.' ;;
  esac
}

# ── May it go? ──────────────────────────────────────────────────

# What an id stands for. Nothing else is ever deleted as a whole.
targets() {
  case $1 in
    pip-cache) T=("$HOME/.cache/pip") ;;
    npm-cache) T=("$HOME/.npm/_cacache" "$HOME/.nvm/.cache") ;;
    ollama) T=("$R/usr/share/ollama" "$R/usr/local/lib/ollama" "$R/usr/local/bin/ollama" "$HOME/.ollama" "$UNITS/ollama.service" "$UNITS/ollama.service.d") ;;
    packages) T=("$CARE/before" "$CARE/part" "$CARE/broken") ;;
    old-node) T=("${NODES[@]/#/$HOME/.nvm/versions/node/}") ;;
    old-models) T=("${MODELS[@]}") ;;
    trash) T=("$TRASH" "${LYING[@]/#/$TRASH/}") ;;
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
  local p=$2 t listed=''
  targets "$1"
  for t in "${T[@]}"; do if [[ $t == "$p" ]]; then listed=yes; fi; done
  if [[ -z $listed || $p != "$R"/?*/?* || $p == */ || $p == *//* || $p == */../* || $p == */./* ]]; then WHY='That is not on the list.'; return 1; fi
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
  watch
  if ! declare -F "look_${1//-/_}" >/dev/null || ! "look_${1//-/_}"; then WHY=${WHY:-'It could not be looked at.'}; fi
  if ! sure; then if [[ $BYTES == 0 ]]; then WHY=$UNSEEN BYTES=''; else WHY=${WHY:-$UNSEEN}; fi; fi
  unwatch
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
  not_open "$log" || return 0
  limit 60
  local -a how=(timeout -k 5 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  while read -r b; do total=$(( total + b * 512 )); done < <("${how[@]}" find "$log" "${old_logs[@]}" ! -path "$log/journal/*" "${INODES[@]}" -printf '%b\n' 2>/dev/null </dev/null || true)
  BYTES=$total
  if (( total == 0 )); then nothing; return; fi
  need || return 0
}

pm2_lives() { [[ -n $PM2 && -n $NODE ]] && pm2_pid; }      # without its daemon every pm2 command would start an empty one
# pm2 with the surroundings of the API, and without the lock: what it starts lives on.
pm2() { limit "$1"; shift; RC=0; OUT=$(timeout -k 10 "$LIMIT" "${RUN[@]}" "$PM2" "$@" </dev/null 2>&1 9>&- 7<&-) || RC=$?; return "$RC"; }

look_site_logs() {
  if ! pm2_lives; then WHY='PM2 is not running.'; return; fi
  site_logs
  logs_size
  if [[ $BYTES == 0 ]]; then nothing; fi
}
logs_size() {   # what is written in them, into BYTES. What they take on the disk is more: see pm2_room
  local n
  BYTES=0
  (( ${#LOGS[@]} )) || return 0
  me 60 stat -c %s -- "${LOGS[@]}" || true
  while read -r n; do if [[ $n =~ ^[0-9]+$ ]]; then BYTES=$(( BYTES + n )); fi; done <<<"$OUT"
}
site_logs() { local f; LOGS=(); [[ ! -L $PM2DIR && ! -L $PM2DIR/logs ]] || return 0; for f in "$PM2DIR"/logs/*.log "$PM2DIR/pm2.log"; do if [[ -f $f && ! -L $f ]]; then LOGS+=("$f"); fi; done; }

# Is a film being joined? The table knows, and who has a file open there. A line that is older than
# three hours was left behind by a restart. When the table can't be asked, nobody knows.
joining() {
  local n i
  uses "$APP/data/combine-uploads" || return 0
  WHY='Videos are being joined right now.'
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
  not_open "$at" || return 0
  while read -r b; do total=$(( total + b * 512 )); done < <(find "$at" "${old_uploads[@]}" "${INODES[@]}" -printf '%b\n' 2>/dev/null || true)
  BYTES=$total
  if (( total == 0 )); then nothing; return; fi
  if joining; then return; fi
}

# Ollama itself is what its service started, not `ollama run` in somebody's terminal.
is_ollama() { local groups=''; { groups=$(<"$R/proc/$1/cgroup"); } 2>/dev/null || true; [[ $groups == */ollama.service* ]]; }
# Does anything but Ollama itself use it? Then WHY says what. When one of the helpers that were asked ended
# badly, nobody knows, and that counts as yes.
ollama_used() {
  local rc=0
  watch
  ollama_needed || rc=$?
  if (( rc )) && ! sure; then WHY=$UNSEEN rc=0; fi
  unwatch
  return "$rc"
}
ollama_needed() {
  local f here there_ state inode _ ports=11434 hex=2CAA i l words
  local -a clients=() given=()
  OLLAMA_SAYS=''
  if [[ -r $UNITS/ollama.service ]]; then
    words=$(cat -- "$UNITS/ollama.service" "$UNITS"/ollama.service.d/*.conf 2>/dev/null) || words=''
    while [[ $words =~ EnvironmentFile=([^[:space:]]+) ]]; do
      words=${words/EnvironmentFile=/}
      given_files "${BASH_REMATCH[1]}" || { WHY='A file with its settings could not be read, so it stays.'; return 0; }
      for f in "${GIVEN[@]}"; do
        if [[ ! -e $f ]] && ! { has_root && root 10 test -e "$f"; }; then continue; fi
        as "$(who_can)" 10 cat -- "$f" || { WHY='A file with its settings could not be read, so it stays.'; return 0; }
        words+=$'\n'$OUT given+=("$f")
      done
    done
    OLLAMA_SAYS=$words
    while [[ $words =~ OLLAMA_HOST=[\"\']?[^[:space:]\"\']*:([0-9]{2,5}) ]]; do
      words=${words#*"${BASH_REMATCH[0]}"} ports+="|${BASH_REMATCH[1]}"
      printf -v hex '%s|%04X' "$hex" "$(( 10#${BASH_REMATCH[1]} ))"
    done
  fi
  scan
  if [[ ! -r $R/proc/net/tcp ]]; then WHY='Who is connected to it could not be looked at, so it stays.'; return 0; fi
  for f in "$R/proc/net/tcp" "$R/proc/net/tcp6"; do
    [[ -r $f ]] || continue
    while read -r _ here there_ state _ _ _ _ _ inode _; do
      [[ $state == 01 ]] || continue
      if [[ ${there_##*:} == @($hex) ]]; then clients+=(-o -lname "socket:\\[$inode\\]")
      elif [[ ${here##*:} == @($hex) && $there_ != *7F:* && $there_ != 00000000000000000000000001000000:* ]]; then WHY='Another computer or a container is connected to it right now.'; return 0; fi
    done <"$f"
  done
  if (( ${#clients[@]} )); then
    links "$R"/proc/[0-9]*/fd -- "${clients[@]:1}" || return 0
    for i in "${USES[@]}"; do
      pid_of "$i"
      if ! is_ollama "$PID"; then public "${NAME[$PID]-}" || true; WHY="$WHOSE is connected to it right now."; return 0; fi
    done
    if (( ${#USES[@]} == 0 )); then WHY='Something is connected to it right now.'; return 0; fi
  fi
  reach "${THERE[@]}" || return 0
  for i in "${REACH[@]}"; do
    i=${i#*$'\036'} f=${i%%$'\036'*} i=${i#*$'\036'}
    if [[ $f == @(link|says) || $i =~ ^[0-9]+$ ]] && { [[ $f == @(link|says) ]] || is_ollama "$i"; }; then continue; fi
    case $f in
      open) public "${NAME[$i]-}" || true; WHY="$WHOSE uses its files right now." ;;
      named) WHY='A container uses its files right now.' ;;
      disk) WHY='A file in its folder is mounted as a disk, so it stays.' ;;
      mounted) if [[ $i == self ]]; then WHY='Its files are mounted at a second place too, so it stays.'; else WHY='A container has its files hung in, so it stays.'; fi ;;
    esac
    return 0
  done
  local SETTLED=yes                                            # the settings were read a moment ago
  # Somebody who isn't there right now may come back for it.
  if named_by_programs "(^|[ /=@])[Oo]llama([ /:]|\$)|OLLAMA_[A-Z_]+|:($ports)([^0-9]|\$)" OLLAMA "ollama|:($ports)([^0-9]|\$)"; then return 0; fi
  # A file of settings that only its own service is given is one of its own, also when a link starts it with the server.
  for i in "${!STARTS[@]}"; do
    f=${STARTS[i]%%$'\036'*}
    [[ " ${given[*]} " == *" $f "* ]] || continue
    l=${STARTS[i]#*$'\036'}${TWICE["$f"]-}$'\036'
    while [[ ${l%%$'\036'*} == "$UNITS"/?(*.target.wants/)ollama.service?(.d/*) ]]; do l=${l#*$'\036'}; done
    if [[ -n $l ]]; then STARTS[i]=$f$'\036'${l%%$'\036'*}; else unset 'STARTS[i]'; fi
  done
  f=0
  said_in_settings "ollama|:($ports)([^0-9]|\$)" '*/ollama.service?(.d/*)' || f=$?
  case $f in
    0) case $WHO in
         nginx|apache2|caddy|haproxy) WHY="$WHO hands requests on to it, so it stays." ;;
         *) if [[ -z $SCRIPT ]]; then WHY="$WHO needs it, so it stays."
            elif [[ $SCRIPT == "$R"/etc/* && ! $SCRIPT =~ \.(sh|py|[cm]?js|pl|rb)$ ]]; then WHY="$WHO has settings that name it, so it stays."
            else WHY="$WHO starts a script that names it, so it stays."; fi ;;
       esac ;;
    1) ollama_reached ;;
  esac
}
# Nobody was found who starts something that names it. Does a file of settings name it all the same, or does
# a link lead into its folders? WHY says where.
ollama_reached() {
  local i l f way word="ollama|:($ports)([^0-9]|\$)"
  local name='^[[:space:]]*(export[[:space:]]+)?[A-Z0-9_]*OLLAMA[A-Z0-9_]*[[:space:]]*='
  local -a envs=()
  if (( ${#PLACES[@]} )); then
    with_rights 30
    mapfile -t FOUND < <("${HOW[@]}" grep -rIHZiE --exclude='.env*' -e "$word" -- "${PLACES[@]}" 2>/dev/null </dev/null | tr '\0' '\036')
    for l in "${FOUND[@]}"; do
      f=${l%%$'\036'*} l=${l#*$'\036'}
      if ollamas_own "$f" || [[ $l =~ ^[[:space:]]*([#\;]|//|After=|Before=|Description=|Documentation=) ]]; then continue; fi
      # A service that is switched off needs nothing.
      if [[ $f == */systemd/* ]] && ! author "$f"; then continue; fi
      where_of "$f"; WHY="$PLACE names it, so it stays."; return 0
    done
  fi
  # What stands behind the names in a file called .env is not read. A service that is started with one may use it.
  for i in "${ENVS[@]}"; do if author "${i#*$'\036'}"; then WHY="$WHO has settings in a file called .env, which is not read here, so it stays."; return 0; fi; done

  with_rights 20
  mapfile -d '' -t envs < <("${HOW[@]}" find "$HOME" -maxdepth 2 -path "$APP" -prune -o -name '.env*' -xtype f -print0 2>/dev/null </dev/null)
  l=''
  for i in "${HOMES[@]}"; do if ! ollamas_own "$i"; then l=yes; break; fi; done
  if [[ -n $l ]]; then
    mapfile -d '' -t FOUND < <("${HOW[@]}" grep -IlZiE -e "^[[:space:]]*([^#;[:space:]].*)?($word)" -- "${HOMES[@]}" 2>/dev/null </dev/null)
    for f in "${FOUND[@]}"; do if ! ollamas_own "$f"; then WHY="A file in the home folder that ends in .${f##*.} names it, so it stays."; return 0; fi; done
  fi
  if (( ${#envs[@]} )); then
    if "${HOW[@]}" grep -qiE -e "$name" -- "${envs[@]}" 2>/dev/null </dev/null; then WHY='A line in a file called .env in the home folder names it, so it stays.'; return 0; fi
  fi

  for i in "${REACH[@]}"; do
    i=${i#*$'\036'} way=${i%%$'\036'*} i=${i#*$'\036'} f=${i%%$'\036'*} l=${i#*$'\036'}
    if [[ $way != @(link|says) ]] || ollamas_own "$f"; then continue; fi
    # Who names its folder as it is was asked for above, and there a comment or a program that only measures counts for nothing.
    if [[ $way == says ]]; then if ollamas_own "$l" || { [[ $f == */systemd/* ]] && ! author "$f"; }; then continue; fi; f=$l; fi
    where_of "$f"; WHY="$PLACE leads into its folder, so it stays."; return 0
  done
  return 1
}
# Its own files, those of its installer, and the lists of users.
ollamas_own() {
  local i
  for i in "${THERE[@]}" "${given[@]}"; do if [[ $1 == "$i" || $1 == "$i"/* ]]; then return 0; fi; done
  [[ $1 == "$UNITS"/*.target.wants/ollama.service || $1 == "$UNITS"/ollama.service?(.d/*) || $1 == "$R"/etc/@(ollama/*|default/ollama|logrotate.d/ollama) || $1 == "$R"/etc/@(passwd|group|shadow|gshadow|subuid|subgid)?(-) ]]
}
look_ollama() {
  there ollama || { WHY='There is no Ollama on this server.' BYTES=0; return; }
  if ! has_root; then look_ollama_own; return; fi
  local p
  for p in "${THERE[@]}"; do fine ollama "$p" || return 0; done
  size_of root "${THERE[@]}"
  there ollama || true
  if ollama_used || ollama_named; then return; fi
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
  GOT=0
  not_open "$log" || return 1
  limit 600
  while read -r b; do if [[ $b =~ ^[0-9]+$ ]]; then total=$(( total + b * 512 )); fi; done < <(sudo -n timeout -k 10 "$LIMIT" find "$log" "${old_logs[@]}" ! -path "$log/journal/*" "${INODES[@]}" -delete -printf '%b\n' 2>/dev/null </dev/null || true)
  GOT=$total
  look_old_logs
  if [[ $BYTES == 0 ]]; then WHY=''; return 0; fi
  WHY='Some of them could not be deleted.'
  return 1
}
# Node ends a program whose own error output can't be written for the second time, with status 1. For PM2
# that is pm2.log, and with PM2 the whole site is gone. On a full disk it comes to that as soon as the last
# block of pm2.log is used up, so at once when it was emptied. And a program's log that can't be written
# once is closed until the next restart. So for the next lines of each log PM2 has open a megabyte of the
# disk is always taken. It doesn't show in the size of the file, and emptying the file gives it away.
pm2_room() {
  local log size open
  if ! has fallocate || ! pm2_lives; then return 0; fi
  open=$'\n'$(readlink -- "$R/proc/$PM2_PID/fd/"* 2>/dev/null || true)$'\n'
  site_logs
  for log in "${LOGS[@]}"; do
    [[ $open == *$'\n'"$log"$'\n'* ]] || continue
    size=$(stat -c %s -- "$log" 2>/dev/null) || continue
    timeout 10 fallocate -n -o "$size" -l 1048576 -- "$log" >/dev/null 2>&1 </dev/null 9>&- || true
  done
}
clean_site_logs() {
  local before l
  local -a programs=()
  logs_size; before=$BYTES
  # First those of the programs: on a full disk that makes the room the rest needs.
  for l in "${LOGS[@]}"; do if [[ $l != "$PM2DIR/pm2.log" ]]; then programs+=("$l"); fi; done
  if (( ${#programs[@]} )); then me 60 truncate -s 0 -- "${programs[@]}" || true; fi
  pm2_room
  if free_room "$PM2DIR" && (( FREE < FLUSH_NEEDS )); then line site-logs 'The log of PM2 itself stays as it is until there is more room on the disk.'
  else
    l=yes
    pm2 60 flush || l=''
    pm2_room
    if [[ -z $l ]]; then WHY='PM2 did not do it.'; return 1; fi
  fi
  site_logs
  logs_size; GOT=$(( before > BYTES ? before - BYTES : 0 ))
}
clean_join_uploads() {
  local dir=$APP/data/combine-uploads b total=0
  not_open "$dir" || return 1
  while read -r b; do total=$(( total + b * 512 )); done < <(find "$dir" "${old_uploads[@]}" "${INODES[@]}" -delete -printf '%b\n' 2>/dev/null || true)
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
  if ! has_root; then clean_ollama_own; return; fi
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
  if ollama_used || ollama_named; then ollama_back "$was"; return 1; fi
  if [[ $OLLAMA_SAYS == *OLLAMA_MODELS=* ]]; then line ollama 'Its service names another folder for its models. That one stays, have a look at it yourself.'; fi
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

# What really got free, into FREED and as words into J. The disk has the last word when it says much
# less: a deleted file somebody has open still takes its room. A small difference is only what the
# server wrote meanwhile.
freed() {   # what went, and the room there was before
  local more
  room_now; more=$(( ROOM > $2 ? ROOM - $2 : 0 )) FREED=$1
  if (( $1 > more + 50 * 1024 * 1024 )); then FREED=$more; fi
  human "$FREED"; J="$SIZE got free."
  if (( $1 != FREED )); then human "$1"; J+=" $SIZE went, so a program still holds some of it, or something new was written meanwhile."; fi
}

do_clean() {
  local id word shown before good=0 bad=0 sum=0 used=0 words
  local -a order=()
  # A look at what nobody uses has folders open and asks the package system. It is waited for, and no other one
  # begins before this is done: each of them takes the same lock.
  if has flock && { exec 7<"$APP/scripts/care-unused.sh"; } 2>/dev/null && ! flock -n 7; then
    line start 'Somebody looks at what nobody uses just now. This goes on when that has ended.'
    before=$SECONDS
    flock -w 200 7 || true
    MOST=$(( MOST + SECONDS - before ))
  fi
  room_now; before=$ROOM
  # The copies of packages go when no package goes any more. The logs of the site come last, when the others have
  # made room: see pm2_room.
  for word in "$@"; do if [[ ${word%%:*} != @(apt-cache|site-logs) ]]; then order+=("$word"); fi; done
  for id in apt-cache site-logs; do for word in "$@"; do if [[ ${word%%:*} == "$id" ]]; then order+=("$word"); break; fi; done; done
  # Before the first of several goes, all of them are looked at. When one isn't any more what the page has shown, nothing goes.
  if (( ${#order[@]} > 1 )) && [[ ${order[0]} == *:* ]]; then
    watch; scan
    if gather && sure; then SETTLED=yes; fi
    unwatch
    for word in "${order[@]}"; do
      IFS=: read -r id shown SINCE UNKNOWN <<<"$word"
      afresh
      look "$id"
      if ! as_shown "$id" "$shown"; then bad=$(( bad + 1 )); if [[ -n $MARK ]]; then used=$(( used + 1 )); fi; line "$id" "$J" '' false "$MARK"; fi
    done
    SETTLED=''
    if (( bad )); then
      if (( used == bad )); then LAST_WORD=',"used":true'; fi
      finish failed NOT_DONE 'Nothing was deleted.' 0; return
    fi
  fi
  for word in "${order[@]}"; do
    IFS=: read -r id shown SINCE UNKNOWN <<<"$word"
    if (( SECONDS >= MOST )); then CODE=TOO_LONG; bad=$(( bad + 1 )); line "$id" 'Left out: the whole job took too long.' '' false; continue; fi
    GOT=0
    afresh
    look "$id"
    if ! as_shown "$id" "$shown"; then bad=$(( bad + 1 )); if [[ -n $MARK ]]; then used=$(( used + 1 )); fi; line "$id" "$J" '' false "$MARK"; continue; fi
    if [[ -z $CAN ]]; then
      if [[ $BYTES == 0 ]]; then line "$id" "$WHY" 0 true; good=$(( good + 1 )); continue; fi
      bad=$(( bad + 1 ))
      if weigh "$id" && [[ $VERDICT == keep ]]; then used=$(( used + 1 )); line "$id" "$WHY" '' false ',"used":true'; else line "$id" "$WHY" '' false; fi
      continue
    fi
    WHY=''
    line "$id" 'It is being cleaned.'
    if "clean_${id//-/_}"; then human "$GOT"; line "$id" "Done: $SIZE." "$GOT" true; good=$(( good + 1 ))
    else line "$id" "$WHY" "$GOT" false; bad=$(( bad + 1 )); fi
    sum=$(( sum + GOT ))
  done
  freed "$sum" "$before"; words=$J
  if (( sum == 0 )); then words='There was nothing to clean.'; fi
  if (( bad && used == bad )); then LAST_WORD=',"used":true'; fi
  if (( bad == 0 )); then finish 'done' '' "$words" "$FREED"
  elif (( good == 0 )); then finish failed "${CODE:-NOT_DONE}" "Nothing could be cleaned." "$FREED"
  else finish failed "${CODE:-NOT_ALL}" "Not everything could be cleaned. $words" "$FREED"; fi
}

# ── Restarting ──────────────────────────────────────────────────

stop() { finish failed "$1" "$2"; }

row() {   # a program in the list of PM2: STATUS, PID and how often it was started, TIMES
  local r name
  STATUS='' PID='' TIMES=''
  for r in "${ROWS[@]}"; do
    read -r name STATUS _ TIMES _ _ PID _ <<<"$r"
    if [[ $name == "$1" ]]; then return 0; fi
  done
  STATUS='' PID='' TIMES=''
  return 1
}

ask_api() {   # a path: what the API on this machine answers, into OUT
  limit 6
  OUT=$(timeout -k 1 "$LIMIT" bash -c 'exec 3<>"/dev/tcp/127.0.0.1/$0" && printf "GET %s HTTP/1.0\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n" "$1" >&3 && cat <&3' "$PORT" "$1" </dev/null 2>/dev/null 9>&-) || return 1
  [[ $OUT == HTTP/1.?' 200 '* ]]
}
# Health is fine with a database that can't be read, this list isn't. If a version has no such list any
# more, that is no fault: only an answer like 500, or none, is.
reads_database() { ask_api /api/chess/matches/lobby/live || [[ $OUT == HTTP/1.?' '[1-4]* ]]; }
# Nothing was restarted, so one that answers late is only busy.
is_well() { local i; for i in 1 2 3; do if ask_api /api/health && reads_database; then return 0; fi; if (( i < 3 )); then sleep 2; fi; done; return 1; }
# An answer alone says little: the old process may still have the port. Its age has to fit as well.
answers() {   # the second it was restarted
  ask_api /api/health || return 1
  [[ $OUT =~ \"uptime\":([0-9]+) ]] && (( BASH_REMATCH[1] <= SECONDS - $1 + 1 ))
}

# Is a program up again? A new process, online, and after a while still the same one. The API has to
# answer as well, in the end with something out of the database. AFTER is how long that took.
up() {   # name, number of the process before, the second it was restarted
  local name=$1 was=$2 from=$3 until=$(( SECONDS + 90 )) watch=8 pause=2 falls=20 pid times since gone='' first='' fell=''
  if [[ $name == sid-be ]]; then watch=15; fi
  if [[ -n $R ]]; then until=$(( SECONDS + 20 )) watch=2 pause=0.5 falls=15; fi
  while (( SECONDS < until )); do
    sleep "$pause"
    processes && row "$name" || continue
    # PM2 has given it up and doesn't try again by itself, so nobody has to wait.
    if [[ $STATUS == errored && $gone == "$TIMES" ]]; then return 1; fi
    gone=''
    if [[ $STATUS == errored ]]; then gone=$TIMES; fi
    # One that falls is started again, after a wait that grows up to 15 seconds. It may stay up then, but
    # nobody waits longer for that.
    first=${first:-$TIMES}
    if [[ $STATUS == waiting_restart || $TIMES != "$first" ]]; then
      fell=${fell:-$SECONDS}
      # Four times in a row is no accident.
      if (( SECONDS > fell + falls || TIMES >= first + 4 )); then return 1; fi
    fi
    [[ $STATUS == online && $PID != "$was" && $PID != 0 ]] || continue
    if [[ $name == sid-be ]]; then answers "$from" || continue; else loaded "$name" || continue; fi
    pid=$PID times=$TIMES since=$SECONDS
    AFTER=$(( SECONDS - from ))
    while (( SECONDS < since + watch )); do
      sleep "$pause"
      processes && row "$name" || continue 2
      [[ $STATUS == online && $PID == "$pid" && $TIMES == "$times" ]] || continue 2
    done
    [[ $name != sid-be ]] || { answers "$from" && reads_database; } || continue
    return 0
  done
  return 1
}
# PM2 loads a program itself and lives on when that fails, so it calls one online that is dead. The API proves
# by its answer that it is there. The other two write process-<name>.json as soon as they are loaded, and the
# number in it has to be the one PM2 shows. A version from before that has no services/care/restart.js and
# writes nothing: there the word of PM2 has to do, or nobody could go back to one.
loaded() { [[ " ${PARTS[*]} " != *" $1 "* || ! -f $APP/services/care/restart.js ]] || { part "$1" && [[ $P_PID == "$PID" ]]; }; }
was_pid() { local a; read -r _ _ _ _ _ _ a _ <<<"$1"; printf '%s' "$a"; }
seconds() { if (( $1 == 1 )); then J='1 second'; else J="$1 seconds"; fi; }

# On a full disk a program may not start any more, or start with half of what it can. The ones that run
# go on, and the page can still clean. That must not be given away for a restart.
room_to_start() { ! free_room "$APP" || (( FREE >= START_NEEDS )); }

# ── In order, or at once ────────────────────────────────────────

# Four programs take part (services/care/restart.js, the judge with services/judge/part.js). Each says
# in process-<name>.json who it is, and only a process that stands there may get SIGUSR2: an older
# version would die of it. In order: they hear of it, begin nothing long any more, finish what they
# can, and say in `left` how much still is at work. Whoever presses "Force it now" leaves the file force.<job>, and then nobody is waited for.
readonly PARTS=(sid-be sid-be-consumer sid-be-editor sid-be-judge)
declare -A WAS=() FROM=()      # of each program: its number before, and the second its restart began

# The numbers of a made-up server belong to nobody, or to somebody else on that computer. So there no
# signal goes out, only word of it to a stand-in.
signal() { if [[ -z $R ]]; then kill "$@"; elif [[ -x $R/bin/kill ]]; then "$R/bin/kill" "$@"; fi; } 2>/dev/null

part() {   # a program: P_PID, P_ENDING and P_LEFT out of its own file
  local said=''
  P_PID='' P_ENDING='' P_LEFT=0
  { said=$(<"$CARE/process-$1.json"); } 2>/dev/null || return 1
  [[ $said =~ \"pid\":([1-9][0-9]*) ]] || return 1
  P_PID=${BASH_REMATCH[1]}
  if [[ $said =~ \"ending\":true ]]; then P_ENDING=yes; fi
  if [[ $said =~ \"left\":([0-9]+) ]]; then P_LEFT=${BASH_REMATCH[1]}; fi
}

in_order() {   # names; fails when somebody forces it meanwhile
  local name until left from=$SECONDS rc=0
  local -a asked=()
  # PM2 is asked anew: in a deploy minutes have passed since the last time, and a number may be somebody else's by now.
  processes || return 0
  for name in "$@"; do
    if [[ " ${PARTS[*]} " == *" $name "* ]] && part "$name" && row "$name" && [[ $STATUS == online && $PID == "$P_PID" ]]; then asked+=("$name"); fi
  done
  (( ${#asked[@]} )) || return 0
  now
  printf -v until '%(%Y-%m-%dT%H:%M:%S)T.000Z' "$(( EPOCHSECONDS + 120 ))"
  { (umask 077; printf '{"job":"%s","mode":"normal","at":"%s","until":"%s"}\n' "$JOB" "$NOW" "$until" >"$CARE/.restart.$JOB") && mv -T -f -- "$CARE/.restart.$JOB" "$CARE/restart.json"; } 2>/dev/null || return 0
  line wait 'What is at work may end first. That takes two minutes at most.'
  # Never to a number that only a file names, and never to one of PM2 that doesn't stand in its own file.
  for name in "${asked[@]}"; do if part "$name" && row "$name" && [[ $PID == "$P_PID" && -O $R/proc/$PID ]]; then signal -USR2 "$PID" || true; fi; done
  while (( SECONDS < from + 121 )); do
    sleep 0.5
    if [[ -e $CARE/force.$JOB ]]; then rc=1; break; fi
    left=0
    for name in "${asked[@]}"; do
      part "$name" || continue
      # One that says nothing within ten seconds isn't waited for.
      if [[ -n $P_ENDING ]]; then left=$(( left + P_LEFT )); elif (( SECONDS < from + 10 )); then left=$(( left + 1 )); fi
    done
    (( left )) || break
  done
  rm -f -- "$CARE/restart.json"                       # from here on nobody can force it any more
  return "$rc"
}

below() {   # numbers of processes, into ALL: those and everything they have started
  local d pid mother more=yes own=$$ said
  local -A parent=() inside=() skip=()
  for d in "$R"/proc/[0-9]*; do
    { said=$(<"$d/stat"); } 2>/dev/null || continue
    read -r _ mother _ <<<"${said##*) }"              # the name before it may have brackets and spaces
    parent[${d##*/}]=$mother
  done
  while [[ -n ${parent[$own]-} ]]; do skip[$own]=yes own=${parent[$own]}; done      # never this job and what holds it
  for pid in "$@"; do inside[$pid]=yes; done
  while [[ -n $more ]]; do
    more=''
    for pid in "${!parent[@]}"; do
      if [[ -z ${inside[$pid]-} && -z ${skip[$pid]-} && -n ${inside[${parent[$pid]}]-} ]]; then inside[$pid]=yes more=yes; fi
    done
  done
  ALL=("${!inside[@]}")
}

# After a fall PM2 waits before it starts a program, up to 15 seconds, and refuses a restart meanwhile.
# A stop ends that.
start_again() {   # a program, when its row was just looked at
  if [[ $STATUS == waiting_restart ]]; then pm2 60 stop "$1" || true; fi
  pm2 120 restart "$1" || true
}

# At once: first they stand still, so that none of them sees a child die and writes down that its work
# had failed, then they end, with everything they have started. PM2 starts them again by itself.
by_force() {   # names
  local name i
  local -a main=()
  # The API writes down what is at work before it, and says when it has. From the command line nobody does.
  for (( i = 0; i < 25; i++ )); do if [[ -e $CARE/written.$JOB || -e $CARE/force.$JOB ]]; then break; fi; sleep 0.2; done
  line force 'Everything that is at work is ended now.'
  processes || true
  for name in "$@"; do
    row "$name" || true
    WAS[$name]=$PID FROM[$name]=$SECONDS
    # Its number comes from PM2 this very moment, and it has to be a process of ours.
    if [[ $STATUS == online && $PID =~ ^[1-9][0-9]+$ && -O $R/proc/$PID ]]; then main+=("$PID"); fi
  done
  if (( ${#main[@]} )); then
    trap '' TERM INT                                  # nobody may stand still for ever
    signal -STOP "${main[@]}" || true
    below "${main[@]}"
    signal -KILL "${main[@]}" || true
    signal -KILL "${ALL[@]}" || true
    trap 'CODE=STOPPED; exit 1' TERM INT
    sleep 1                                           # whoever isn't there by then doesn't wait for PM2, whose pause grows with each fall
  fi
  processes || true
  for name in "$@"; do
    if ! row "$name" || [[ $STATUS != online || $PID == "${WAS[$name]}" ]]; then start_again "$name"; fi
  done
}

# The server is back, so others may work on it again. What was interrupted goes on by itself, and each
# program writes into this log what becomes of it. It drops its list when nothing more comes. One that its
# owner has stopped is not started again and never would, so its list goes here and nobody waits for it.
followed() { local f; for f in "$CARE"/affected-sid-be*.json; do if [[ $(<"$f") == *"\"job\":\"$JOB\""* ]]; then return 0; fi; done 2>/dev/null; return 1; }
settle() {   # the programs that stay stopped
  local until=$(( SECONDS + 660 )) left=0 l
  OPEN=''
  for l in "$@"; do rm -f -- "$CARE/affected-$l.json" 2>/dev/null || true; done
  if followed; then
    line after 'What was interrupted goes on by itself.'
    rm -f -- "$CARE/at-work.$JOB" 2>/dev/null || true
    exec 9>&-
    while followed && (( SECONDS < until )); do sleep 1; done
    while IFS= read -r l; do if [[ $l == *'"step":"settled"'* && $l =~ \"left\":([0-9]+) ]]; then left=$(( left + BASH_REMATCH[1] )); fi; done <"$FILE"
  fi
  rm -f -- "$CARE/force.$JOB" "$CARE/written.$JOB" 2>/dev/null || true
  if (( left == 1 )); then OPEN=' One thing that was at work is not over yet.'; elif (( left > 1 )); then OPEN=" $left things that were at work are not over yet."; fi
}

no_room() {
  if room_to_start; then return 1; fi
  human "$FREE"
  stop NO_ROOM "Only $SIZE are free on the disk. Clean first: on a full disk a restart may not come back."
}

do_restart() {
  local what=$1 mode=${2-} name bad='' down=''
  local -a names=() still=()
  if no_room; then return; fi
  if ! pm2_lives || ! processes; then stop NOT_READY 'PM2 is not running, so nothing could be restarted.'; return; fi
  for name in "${NAMES[@]}"; do
    [[ $what == all || $what == "$name" ]] || continue
    if ! row "$name"; then
      if [[ $what != all ]]; then stop NOT_DONE "PM2 knows no $name on this server."; return; fi
    elif [[ $what == all && $STATUS == stopped ]]; then still+=("$name"); line "$name" 'It was stopped on purpose, so it stays that way.'
    else names+=("$name"); fi
  done
  if (( ${#names[@]} == 0 )); then stop NOT_DONE 'There is nothing PM2 could restart.'; return; fi
  pm2_room
  if [[ $mode != force ]] && ! in_order "${names[@]}"; then mode=force; fi
  if no_room; then return; fi                         # two minutes are long enough for a disk to fill
  if [[ $mode == force ]]; then by_force "${names[@]}"; else
    for name in "${names[@]}"; do
      row "$name" || true
      WAS[$name]=$PID FROM[$name]=$SECONDS
      line "$name" 'It is being restarted.'
      start_again "$name"
    done
  fi
  # The API first: how long it was away is counted from its restart.
  for name in $(printf '%s\n' "${names[@]}" | tac); do
    if up "$name" "${WAS[$name]}" "${FROM[$name]}"; then
      if [[ $name == sid-be ]]; then seconds "$AFTER"; line "$name" "It answers again, after $J." '' true; else line "$name" 'It runs again.' '' true; fi
    elif [[ $name == sid-be ]] && ! ask_api /api/health; then down=yes; line "$name" 'It does not answer.' '' false
    else bad+="${bad:+, }$name"; line "$name" 'It does not stay up.' '' false; fi
    processes || true
  done
  if [[ -n $down ]]; then stop DOWN 'The API does not answer. Over SSH, this shows why: pm2 logs sid-be --lines 50'
  elif [[ -n $bad ]]; then stop NOT_UP "Not everything came up again: $bad."
  else
    settle "${still[@]}"
    J=${still[*]}
    if [[ $what == all ]]; then finish 'done' '' "Everything runs again.${J:+ Still stopped, as before: ${J// /, }.}$OPEN"; else finish 'done' '' "$what runs again.$OPEN"; fi
  fi
}

# ── A new version ───────────────────────────────────────────────

# Until the new version has proved itself, the one before waits whole beside it: its commit in the
# file `deploying`, its packages as a copy in `before`. Going back is a git reset and two renames and
# needs neither the network nor npm. The database is never touched on the way back.
DEPLOY='' RESTARTED='' OLD='' NPM_GROUP=''
declare -a HAD=()

do_deploy() {
  local again=${1-} target title half='' need r name was from i
  local -A before=() online=()
  if [[ -z $NODE || -z $NPM ]] || ! has git; then stop NOT_READY 'Node, npm or git could not be found, so nothing was changed.'; return; fi
  if ! pm2_lives || ! processes; then stop NOT_READY 'PM2 is not running, so nothing was changed.'; return; fi
  if ! in_git 20 rev-parse --verify 'HEAD^{commit}'; then stop NOT_READY 'git does not know which version lies here, so nothing was changed.'; return; fi
  OLD=$OUT
  if [[ -e $APP/.git/index.lock ]]; then stop NOT_READY 'git was cut off earlier and has left its lock behind, .git/index.lock. Nothing was changed.'; return; fi
  if [[ -L $APP/node_modules ]]; then stop NOT_READY 'The folder with the packages is a link, so nothing was changed.'; return; fi
  if ! in_git 120 fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || ! in_git 20 rev-parse --verify 'refs/remotes/origin/main^{commit}'; then
    stop NOT_FETCHED 'GitHub could not be reached, so nothing was changed.'; return
  fi
  target=$OUT
  # An earlier one died in the middle, in a power cut for example: what it kept is the good version, not what lies there now.
  if [[ -d $CARE/before && $(cat -- "$CARE/deploying" 2>/dev/null || true) =~ ^([0-9a-f]{40})$ ]] && in_git 20 cat-file -e "${BASH_REMATCH[1]}^{commit}"; then
    half=${BASH_REMATCH[1]}
  fi
  running_version || VERSION=''
  # If what lies there runs and answers, a later deploy went well, and what was kept is only old.
  if [[ -n $half ]] && ! { [[ $VERSION == "$OLD" ]] && is_well; }; then
    OLD=$half
    line look 'An earlier try broke off in the middle. This one goes on from the version before it.'
  else
    if [[ -n $half ]]; then again=yes; half=''; fi      # its packages may still be half of something
  fi
  if [[ -z $again && -z $half && $target == "$OLD" && $target == "$VERSION" ]]; then finish 'done' NOTHING_NEW 'The newest version runs already.'; return; fi
  in_git 20 log -1 --format=%s "$target" -- || true
  title=${OUT:0:200}
  line version "It is this one: $title"

  need=$(( 300 * 1024 * 1024 ))
  if [[ -z $half && -d $APP/node_modules ]]; then size_of me "$APP/node_modules"; need=$(( need + ${BYTES:-0} )); fi
  if free_room "$APP" && (( FREE < need )); then
    human "$FREE"; r=$SIZE; human "$need"
    stop NO_ROOM "There is too little room: $r are free, and $SIZE are needed. Clean the disk first. Nothing was changed."; return
  fi
  pm2_room

  if [[ -z $half ]]; then
    line keep 'The version that runs now is put aside.'
    for r in "$CARE/before" "$CARE/part" "$CARE/broken"; do
      if [[ -e $r || -L $r ]] && ! delete packages "$r" me; then stop NOT_READY 'What an earlier deploy left behind could not be deleted. Nothing was changed.'; return; fi
    done
    if [[ -d $APP/node_modules ]] && ! { me 400 cp -a -- "$APP/node_modules" "$CARE/part" && mv -T -- "$CARE/part" "$CARE/before"; }; then
      delete packages "$CARE/part" me || true
      stop NOT_READY 'The packages could not be copied. Nothing was changed.'; return
    fi
    if ! { (umask 077; printf '%s\n' "$OLD" >"$CARE/deploying"); } 2>/dev/null; then
      delete packages "$CARE/before" me || true
      stop NO_ROOM 'The disk is full. Nothing was changed.'; return
    fi
  fi
  HAD=("${ROWS[@]}")
  DEPLOY=yes

  line files 'The new files come.'
  if ! in_git 60 reset --hard --quiet "$target"; then go_back 'The new files could not be put in place.'; return; fi
  line packages 'The packages are installed. This can take some minutes.'
  if ! install; then
    if late; then go_back 'Installing the packages took too long.'; else go_back "The packages could not be installed${NPM_SAID:+ ($NPM_SAID)}."; fi
    return
  fi

  processes || ROWS=("${HAD[@]}")                     # PM2 may have started something by itself meanwhile
  for r in "${HAD[@]}"; do
    read -r name i _ <<<"$r"
    if [[ $i == online ]]; then online[$name]=yes; fi
    row "$name" || true
    before[$name]=$PID
  done
  in_order "${!online[@]}" || true                     # forced: nobody is waited for, PM2 restarts them all the same
  if ! room_to_start; then go_back 'The disk is too full now to start the new version.'; return; fi
  line programs 'The programs are restarted.'
  RESTARTED=yes
  from=$SECONDS
  start_all
  stop_again
  if ! up sid-be "${before[sid-be]:-0}" "$from"; then go_back 'The new version does not answer.'; return; fi
  seconds "$AFTER"; line sid-be "It answers, after $J." '' true
  # The others count too, if they ran before or came with this version.
  for name in sid-be-consumer sid-be-editor sid-be-judge; do
    if [[ -z ${online[$name]-} ]] && { [[ -n ${before[$name]-} ]] || ! processes || ! row "$name"; }; then continue; fi
    if ! up "$name" "${before[$name]:-0}" "$from"; then go_back "$name does not stay up with the new version."; return; fi
    line "$name" 'It runs.' '' true
  done
  DEPLOY=''
  rm -f -- "$CARE/deploying"
  save_list
  delete packages "$CARE/before" me || true
  settle
  finish 'done' '' "The newest version runs: $title"
}

# All programs of ecosystem.config.cjs, with its settings. How PM2 ends says little: for one that fell and
# waits for its next start it reports a fault, though that one comes by itself, and it may leave out
# those behind it. They get a second call. Whether everything runs is for `up` to find out.
start_all() {
  local r name pid _
  local -a all=() missed=()
  local -A had=()
  for r in "${ROWS[@]}"; do read -r name _ _ _ _ _ pid _ <<<"$r"; had[$name]=$pid; done
  if pm2 240 startOrRestart ecosystem.config.cjs --update-env; then return 0; fi
  processes && (( ${#ROWS[@]} )) || return 0
  mapfile -t all < <("${RUN[@]}" "$NODE" -p 'require("./ecosystem.config.cjs").apps.map((a) => a.name).join("\n")' 2>/dev/null </dev/null)
  for name in "${all[@]%$'\r'}"; do
    [[ $name =~ ^[A-Za-z0-9._-]+$ ]] || continue
    if ! row "$name" || [[ $STATUS == errored || ( $STATUS == online && $PID == "${had[$name]-}" ) ]]; then missed+=("$name"); fi
  done
  (( ${#missed[@]} )) || return 0
  pm2 240 startOrRestart ecosystem.config.cjs --only "$(IFS=,; printf '%s' "${missed[*]}")" --update-env || true
}

# For the deploy of GitHub, which asks PM2 itself: does all of it run?
runs() {
  local name bad=''
  runtime
  for name in sid-be sid-be-consumer sid-be-editor sid-be-judge; do
    if [[ $name == sid-be-judge ]] && ! grep -qF "$name" "$APP/ecosystem.config.cjs" 2>/dev/null; then continue; fi      # not in this version
    up "$name" 0 "$(( SECONDS - 600 ))" || bad+="${bad:+, }$name"
  done
  [[ -z $bad ]] || quit 1 "This does not stay up: $bad"
  pm2_room
  printf 'Everything runs, and the API answers.\n'
}

stop_again() {   # startOrRestart starts everything, also what somebody stopped on purpose
  local r name status _
  for r in "${HAD[@]}"; do
    read -r name status _ <<<"$r"
    if [[ $name == sid-be-* && $status == stopped ]] && pm2 60 stop "$name"; then line "$name" 'It was stopped on purpose, so it stays that way.'; fi
  done
}

install() {
  local l rc=1
  NPM_SAID=''
  limit 720
  while IFS= read -r l; do
    l=${l%$'\r'}
    case $l in
      'care pid '*) NPM_GROUP=${l##* } ;;
      'care rc '*) rc=${l##* }; break ;;
      *'[database copy] '*) line copy "Copy of the database: ${l#*'[database copy] '}" ;;
      'npm error code '*|'npm ERR! code '*) if [[ ${l##* } =~ ^[A-Z0-9_]{2,30}$ ]]; then NPM_SAID=${l##* }; fi ;;
    esac
  done < <(umask 022; cd -- "$APP"; x=0
    timeout -k 10 "$LIMIT" "${RUN[@]}" "$NPM" install --omit=dev --no-audit --no-fund </dev/null 2>&1 & printf 'care pid %s\n' "$!"
    wait "$!" || x=$?
    printf '\ncare rc %s\n' "$x")
  NPM_GROUP=''
  RC=$rc
  return "$rc"
}
# timeout and everything it started are a group of their own. An npm that goes on would write into the
# packages that were just put back. The setup of the room is ended the same way.
end_npm() {
  local i group=$NPM_GROUP
  NPM_GROUP=''
  [[ $group =~ ^[1-9][0-9]+$ ]] || return 0
  kill -TERM -- "-$group" 2>/dev/null || true
  for (( i = 0; i < 20; i++ )); do kill -0 -- "-$group" 2>/dev/null || return 0; sleep 0.5; done
  kill -KILL -- "-$group" 2>/dev/null || true
  sleep 1
}

# What PM2 starts after the whole server was off. Never a shorter list than the one it has.
save_list() {
  local n
  # On a full disk `pm2 save` can leave its list and the copy of it empty, and then nothing comes up when the machine starts.
  if ! room_to_start; then line programs 'The disk is too full for PM2 to write down its list, so it stays as it was.'; return; fi
  n=$(timeout -k 5 20 "$NODE" -e 'console.log(JSON.parse(require("fs").readFileSync(0, "utf8")).length)' <"$PM2DIR/dump.pm2" 2>/dev/null) || n=0
  n=${n%$'\r'}
  if ! processes || (( ${#ROWS[@]} < n )); then line programs 'PM2 knows fewer programs now than it has written down, so its list stays as it was.'
  else pm2 60 save || line programs 'PM2 could not write down its list.'; fi
}

go_back() {   # why
  local why=$1 name r was from bad='' weak=''
  trap '' TERM INT
  DEPLOY=back
  MOST=$(( SECONDS + 900 ))                          # it has its own time
  line back "$why The version before is put back." '' false
  end_npm
  # Only our own git can have left a lock behind: there was none at the start.
  in_git 60 reset --hard --quiet "$OLD" || { rm -f -- "$APP/.git/index.lock"; in_git 60 reset --hard --quiet "$OLD"; } || bad=yes
  if [[ -d $CARE/before ]]; then
    if [[ -e $CARE/broken ]]; then delete packages "$CARE/broken" me || true; fi
    if [[ -e $APP/node_modules ]]; then mv -T -- "$APP/node_modules" "$CARE/broken" 2>/dev/null || bad=yes; fi
    if [[ -e $APP/node_modules ]] || ! mv -T -- "$CARE/before" "$APP/node_modules" 2>/dev/null; then bad=yes; fi
  fi
  # Meanwhile PM2 may have started something by itself, with new files and half of the packages.
  # So this look comes when everything lies as it was: what starts from here on starts right.
  processes || true
  for r in "${HAD[@]}"; do
    read -r name _ _ was _ <<<"$r"
    if ! row "$name" || [[ "$TIMES $PID" != "$was $(was_pid "$r")" ]]; then RESTARTED=yes; fi
  done
  if [[ -z $bad ]]; then rm -f -- "$CARE/deploying"; else why+=" The version before could not be put back whole. Over SSH: cd ~/${APP##*/} && git reset --hard ${OLD:0:12} && npm install --omit=dev && pm2 restart all"; fi
  if [[ -n $bad && -z $RESTARTED ]]; then DEPLOY=''; stop BROKE "$why"; return; fi
  if [[ -z $RESTARTED ]]; then
    DEPLOY=''
    delete packages "$CARE/broken" me || true
    finish failed WENT_BACK "$why The version before runs on, it was never stopped."
    return
  fi
  for r in "${ROWS[@]}"; do      # what only the new version has
    name=${r%% *}
    if [[ $name == sid-be* && " ${HAD[*]%% *} " != *" $name "* ]]; then pm2 60 delete "$name" || true; fi
  done
  local -A before=()
  for r in "${ROWS[@]}"; do name=${r%% *}; row "$name"; before[$name]=$PID; done
  from=$SECONDS
  start_all
  stop_again
  DEPLOY=''
  if up sid-be "${before[sid-be]:-0}" "$from"; then
    if [[ -n $bad ]]; then stop BROKE "$why"; return; fi
    delete packages "$CARE/broken" me || true
    for r in "${HAD[@]}"; do
      read -r name was _ <<<"$r"
      if [[ $name == sid-be-* && $was == online ]] && ! up "$name" "${before[$name]:-0}" "$from"; then weak+="${weak:+, }$name"; fi
    done
    if [[ -n $weak ]]; then stop NOT_UP "$why The version before answers again, but this does not stay up: $weak."; return; fi
    finish failed WENT_BACK "$why The version before runs again. The database stays as it is."
  else
    stop DOWN "$why The version before does not answer either. Over SSH, this shows why: pm2 logs sid-be --lines 50"
  fi
}

# What lies on GitHub, for the page: { id, title, at, behind }, or null when it can't be found out.
newest() {
  local id
  J=null
  runtime
  processes || true
  if has git && running_version && in_git 20 ls-remote --exit-code origin refs/heads/main && [[ $OUT =~ ^([0-9a-f]{40})[[:space:]] ]]; then
    id=${BASH_REMATCH[1]}
    # The commits are fetched, but no branch moves and nothing is unpacked.
    if in_git 10 cat-file -e "$id^{commit}" || in_git 60 -c gc.auto=0 -c maintenance.auto=false fetch --quiet --no-tags --no-write-fetch-head --refmap= origin refs/heads/main; then
      version_json "$id"
      if [[ $J != null ]]; then if in_git 20 rev-list --count "$VERSION..$id" && [[ $OUT =~ ^[0-9]+$ ]]; then J+=",\"behind\":$OUT}"; else J=null; fi; fi
    fi
  fi
  printf '{"newest":%s}\n' "$J"
}

# ── The home folder and its trash ───────────────────────────────

# Only what lies directly in the home folder, isn't hidden and is no link, and never the app. Nothing
# of it is deleted: it goes into ~/.care-trash and can come back until the trash is emptied. The page
# gets names and keys; a key belongs to one thing (its disk, its number there and its name), and each
# order looks it up in a fresh list. Names are only ever shown, never written into the log of a job.
declare -a THINGS=() SIZES=() NAMED=() LYING=()

named() {   # does a setting name this thing of the home folder? As a whole, not `old` in `old-site`
  local l p
  for l in "${NAMED[@]}"; do
    for p in "$1" "${1// /\\ }"; do if [[ $l == "$p"* && ! ${l#"$p"} =~ ^[A-Za-z0-9._-] ]]; then return 0; fi; done
  done
  return 1
}
# The words in lines of cron that can name something in the home folder, where such a line begins. Not the name
# of a program, which is looked for in PATH, and nothing behind a `cd` to another folder.
words_of_cron() {   # how many fields stand before the command
  sed -E "/^[[:space:]]*(#|\$)/d; s/^[[:space:]]*(@[a-z]+|[^[:space:]=]+([[:space:]]+[^[:space:]=]+){4})([[:space:]]+[^[:space:]]+){$(( $1 - 5 ))}[[:space:]]+//" | awk -v a="$HOME" -v b="${HOME#"$R"}" '
    function say(x,   n, i, w) {
      n = split(x, w, "=")
      for (i = 1; i <= n; i++) { sub(/^(\.\/)+/, "", w[i]); if (w[i] != "" && w[i] !~ /^[\/~$%-]/) print w[i] }
    }
    {
      gsub(/[0-9]*>&[0-9-]+/, " "); gsub(/&>/, " > "); gsub(/[0-9]*>+/, " > "); gsub(/</, " < ")
      gsub(/[&|;`(]+/, " ; "); gsub(/\)/, " ) "); gsub(/["\047]/, " ")
      n = split($0, w, " "); begins = 1; here = 1; file = cd = 0
      for (i = 1; i <= n; i++) {
        x = w[i]
        if (x == ";") { begins = 1; file = cd = 0; continue }
        if (x == ")") { here = 1; continue }
        if (x == ">" || x == "<") { file = 1; continue }
        if (begins && !file) {
          if (x ~ /^((\/[a-z\/]+\/)?(env|nice|ionice|nohup|timeout|sudo|setsid|time)|exec|if|then|else|do|while|!|[0-9]+[smhd]?|-.*)$/) continue
          if (x ~ /^[A-Za-z_][A-Za-z0-9_]*=/) { sub(/^[^=]*=/, "", x); if (here) say(x); continue }
          begins = 0
          if (x == "cd") { cd = 1; continue }
          if (x !~ /\//) continue
        }
        file = 0
        if (cd) { cd = 0; y = x; sub(/\/+$/, "", y); if (y == a || y == b) { here = 1; continue } if (x ~ /^(\/|(~|[$]HOME|[$][{]HOME[}])\/.)/) { here = 0; continue } }
        if (here) say(x)
      }
    }'
}
# What the server needs out of the home folder: HELD says it by name, and NAMED has what comes behind
# the home folder wherever a setting names it. Both stay in the memory of this process.
holders() {
  local f i who='' _ rc=0
  local -a short=()
  watch
  held "$HOME" || rc=1
  if (( rc == 0 )); then
    f=$(sed 's/[].[*^$#\\]/\\&/g' <<<"$HOME")
    local -a at=("${PLACES[@]}")
    for i in "${SAYS[@]}" "${STARTS[@]}"; do i=${i%%$'\036'*}; if [[ $i != "$R"/etc/* ]]; then at+=("$i"); fi; done
    with_rights 30
    # What cron does for the user of the site begins in the home folder, and so does a service that is told to. There
    # `thing/run` and `cd thing` name it as well. Cron of everybody else, root's too, begins somewhere else.
    while IFS=: read -r who _ _ _ _ i _; do if [[ -n $i && $i == "${HOME#"$R"}" ]]; then break; fi; who=''; done <"$R/etc/passwd" || true
    who=$(sed 's/[].[*^$+?(){}|\\]/\\&/g' <<<"$who")
    if (( ${#SAYS[@]} )); then
      mapfile -d '' -t -O "${#short[@]}" short < <("${HOW[@]}" grep -IlZE -e "^[[:space:]]*WorkingDirectory=[-@+!:\"]*($f|~|%h)/?\"?[[:space:]]*\$" -- "${SAYS[@]}" 2>/dev/null </dev/null)
    fi
    mapfile -t NAMED < <( {
      cat -- "$APP/.env" "$R/proc/swaps" "$HOME/.profile" "$HOME/.bashrc" "$HOME/.bash_profile" || true
      if (( ${#at[@]} )); then "${HOW[@]}" grep -rIhE --exclude='.env*' -e "($f|~|%h|[$]HOME|[$][{]HOME[}])/" -- "${at[@]}" || true; fi
      if has crontab; then timeout -k 2 10 crontab -l || true; if has_root; then sudo -n timeout -k 2 10 crontab -l || true; fi; fi
      printf '%s\n' "$PM2_SAID" "${WORDS[@]}"
    } 2>/dev/null </dev/null | tr '\0' '\n' | sed -E "s#($f|~|%h|\\$HOME|\\$\\{HOME\\})/#\\n\\x01#g" | sed -n 's/^\x01\(.\{1,300\}\).*/\1/p' | sort -u)
    mapfile -t -O "${#NAMED[@]}" NAMED < <( {
      if (( ${#short[@]} )); then { "${HOW[@]}" grep -IhvE -e '^[[:space:]]*(#|$)' -- "${short[@]}" || true; } | tr -s '[:space:]"'"'"'`;&|()<>=' '\n' | sed -E 's#^(\./)+##; /^([/~$%-]|$)/d'; fi
      if has crontab; then { timeout -k 2 10 crontab -l || true; } | words_of_cron 5; fi
      if [[ -n $who ]]; then { "${HOW[@]}" grep -hE -d skip -e "^[[:space:]]*(@[a-z]+|[^[:space:]#]+([[:space:]]+[^[:space:]]+){4})[[:space:]]+${who}[[:space:]]" -- "$R"/etc/crontab "$R"/etc/cron.d/* || true; } | words_of_cron 6; fi
    } 2>/dev/null </dev/null | sort -u)
  fi
  if (( rc )) || ! sure; then WHY=$UNSEEN rc=1; fi
  unwatch
  return "$rc"
}
may_go() {   # name, owner: WHY says why not
  WHY=${HELD["$1"]-}
  [[ -z $WHY ]] || return 1
  if named "$1"; then WHY='The settings of the server name it, so something may need it.'
  elif mounted "$HOME/$1"; then WHY='Another disk or folder is hung in there.'
  elif (( ${#1} > 220 )); then WHY='Its name is too long for the trash.'
  elif [[ $2 != "$EUID" ]] && ! has_root; then WHY='It belongs to another user, and the server gives the site no administrator rights.'
  else return 0; fi
  return 1
}

key_of() { KEY=$(printf '%s' "$1" | sha256sum); KEY=${KEY:0:24}; }      # disk:number:name
things() {   # home|trash, into THINGS: `disk:number type owner time name`
  local -a not=()
  local dir=$TRASH
  if [[ $1 == home ]]; then dir=$HOME not=(! -name '.*' ! -name "${APP##*/}" ! -name snap ! -type l); fi
  mapfile -d '' -t THINGS < <(find "$dir" -mindepth 1 -maxdepth 1 "${not[@]}" -printf '%D:%i %y %U %Ts %f\0' 2>/dev/null </dev/null || true)
}
thing() { read -r NODE_ TYPE OWNER TIME _ <<<"${1%%$'\n'*}"; TITLE=${1#"$NODE_ $TYPE $OWNER $TIME "}; }      # the name may have spaces and line breaks
sizes() {   # folder, seconds: what each of THINGS takes, into SIZES by its place; empty when there was no time
  local i l name
  local -A of=()
  SIZES=()
  local -a how=(timeout -k 2 "$2")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  while IFS= read -r -d '' l; do of["${l#*$'\t'}"]=${l%%$'\t'*}; done < <(for i in "${THINGS[@]}"; do thing "$i"; printf '%s\0' "$1/$TITLE"; done | "${how[@]}" du -xs0 -B1 --files0-from=- 2>/dev/null || true)
  for i in "${!THINGS[@]}"; do thing "${THINGS[i]}"; name=$1/$TITLE; SIZES[i]=${of["$name"]-}; done
}
day() { printf -v J '"%(%Y-%m-%dT%H:%M:%S)T.000Z"' "$1"; }

# The trash has to be a folder of ours on the same disk, or moving would be copying.
trash_fine() {
  if [[ ! -e $TRASH && ! -L $TRASH ]]; then return 0; fi
  if [[ -L $TRASH || ! -d $TRASH || ! -O $TRASH ]]; then WHY='The trash, .care-trash in the home folder, is not the folder this has made. Have a look at it yourself.'; return 1; fi
  if mounted "$TRASH" || [[ $(stat -c %d -- "$TRASH") != "$(stat -c %d -- "$HOME")" ]]; then WHY='The trash lies on another disk.'; return 1; fi
}
# In the trash a thing is called `20270101T120000Z-<name>`.
untitled() {
  if [[ $TITLE =~ ^([0-9]{4})([0-9]{2})([0-9]{2})T([0-9]{2})([0-9]{2})([0-9]{2})Z- ]]; then
    TITLE=${TITLE:17}
    J="\"${BASH_REMATCH[1]}-${BASH_REMATCH[2]}-${BASH_REMATCH[3]}T${BASH_REMATCH[4]}:${BASH_REMATCH[5]}:${BASH_REMATCH[6]}.000Z\""
  else day "$TIME"; fi
}

home() {
  local i items='' trash='' at can unseen='' unasked
  runtime
  holders || unseen=$WHY
  unasked=$unseen
  things home
  sizes "$HOME" 30
  for i in "${!THINGS[@]}"; do
    thing "${THINGS[i]}"
    key_of "$NODE_:$TITLE"
    if [[ -n $unseen ]]; then WHY=$unseen can=false; elif may_go "$TITLE" "$OWNER"; then can=true; else can=false; fi
    day "$TIME"; at=$J
    js "$TITLE"
    items+="${items:+,}{\"key\":\"$KEY\",\"name\":$J,\"sizeBytes\":${SIZES[i]:-null},\"changedAt\":$at,\"folder\":$([[ $TYPE == d ]] && printf true || printf false),\"can\":$can"
    or_null "$WHY"; items+=",\"why\":$J}"
  done
  if trash_fine; then
    things trash
    unseen=''
    if [[ -n $unasked ]]; then unseen=$unasked; else hold "$TRASH"; fi      # it lies in the home folder, so that was asked
    sizes "$TRASH" 12
    for i in "${!THINGS[@]}"; do
      thing "${THINGS[i]}"
      key_of "$NODE_:$TITLE"
      WHY=${unseen:-${HELD["$TITLE"]-}}
      untitled; at=$J
      js "$TITLE"
      trash+="${trash:+,}{\"key\":\"$KEY\",\"name\":$J,\"sizeBytes\":${SIZES[i]:-null},\"at\":$at"
      or_null "$WHY"; trash+=",\"why\":$J}"
    done
  fi
  printf '{"items":[%s],"trash":[%s]}\n' "$items" "$trash"
}

find_key() {   # home|trash, key: NODE_, TYPE, OWNER, TIME and TITLE are those of the thing afterwards
  local i
  things "$1"
  for i in "${THINGS[@]}"; do thing "$i"; key_of "$NODE_:$TITLE"; if [[ $KEY == "$2" ]]; then return 0; fi; done
  return 1
}
# A rename on the same disk and nothing else: -T never goes into a folder that is there, -n never over
# something. mv says little about what it left alone, so the thing itself is looked at afterwards.
move() {   # from, to
  local who=me
  if [[ -e $2 || -L $2 || $(stat -c %d:%i -- "$1" 2>/dev/null) != "$NODE_" || ${NODE_%%:*} != "$(stat -c %d -- "${2%/*}")" ]]; then return 1; fi
  if [[ $OWNER != "$EUID" ]] && has_root; then who=root; fi
  as "$who" 60 mv -T -n -- "$1" "$2" || true
  [[ ! -e $1 && ! -L $1 && $(stat -c %d:%i -- "$2" 2>/dev/null) == "$NODE_" ]]
}

do_trash() {
  local to key
  IFS=: read -r key _ SINCE _ <<<"$1"
  if ! find_key home "$key"; then stop GONE 'It is not there any more, or it has changed. Look at the list again.'; return; fi
  to=$TITLE
  if ! holders || ! find_key home "$key" || ! may_go "$TITLE" "$OWNER" || ! trash_fine; then stop REFUSED "${WHY:-It has just changed.}"; return; fi
  last_of "$HOME/$TITLE"
  if used_since; then LAST_WORD=$MARK; stop REFUSED "$J"; return; fi
  if [[ ! -d $TRASH ]] && ! (umask 077; mkdir -- "$TRASH") 2>/dev/null; then stop NOT_DONE 'The trash could not be made. Is the disk full?'; return; fi
  now
  to=${NOW%.*}Z; to=$TRASH/${to//[-:]/}-$TITLE
  if move "$HOME/$TITLE" "$to"; then finish 'done' '' 'It is in the trash, and still takes its room there until the trash is emptied.'
  else stop NOT_DONE 'It could not be moved into the trash.'; fi
}
do_untrash() {
  local from
  if ! trash_fine; then stop REFUSED "$WHY"; return; fi
  if ! find_key trash "$1"; then stop GONE 'It is not in the trash any more. Look at the list again.'; return; fi
  from=$TRASH/$TITLE
  untitled
  if [[ -z $TITLE || $TITLE == */* || $TITLE == . || $TITLE == .. ]]; then stop REFUSED 'Its name is none that could be put back.'; return; fi
  if [[ -e $HOME/$TITLE || -L $HOME/$TITLE ]]; then stop REFUSED 'Something of that name is in the home folder again, so it stays in the trash.'; return; fi
  if move "$from" "$HOME/$TITLE"; then finish 'done' '' 'It is back in the home folder.'
  else stop NOT_DONE 'It could not be put back.'; fi
}
do_empty_trash() {
  local before i who why='' stay=0 gone=0 left='' blind=''
  IFS=: read -r _ _ SINCE _ <<<"${1-}"
  if ! trash_fine; then stop REFUSED "$WHY"; return; fi
  things trash
  if (( ${#THINGS[@]} == 0 )); then finish 'done' '' 'The trash is empty already.' 0; return; fi
  size_of "$(who_can)" "$TRASH"; SUM=${BYTES:-0}
  room_now; before=$ROOM
  if ! held "$TRASH"; then stop REFUSED "$WHY"; return; fi
  local SETTLED=yes                                            # from here on only what changes from one moment to the next is asked
  line trash 'It is being emptied.'
  for i in "${!THINGS[@]}"; do
    thing "${THINGS[i]}"
    LYING=()                                                   # only what is in it may be deleted there
    # Somebody may have begun to use it, and afterwards nobody can bring it back. So it is asked before each one.
    why=''
    if (( i )) && ! held "$TRASH"; then why=$WHY blind=yes; HELD=() PROGRAM=(); fi
    why=${why:-${HELD["$TITLE"]-}}
    if [[ -z $why ]]; then last_of "$TRASH/$TITLE"; if used_since; then why=$J; fi; fi
    # A program goes on using what was put away. What nobody uses goes all the same.
    if [[ -n $why ]]; then
      # No name of the home folder gets into the log of a job, also not that of a program of one's own: the
      # list of the trash says which thing it is, and who uses it.
      who=${PROGRAM["$TITLE"]-}
      if [[ -n $who && ! -e $R/usr/bin/$who && ! -e $R/usr/local/bin/$who ]]; then why='A program uses it right now.'; fi
      stay=$(( stay + 1 )); line trash "One thing stays: $why" '' false
    else
      LYING=("$TITLE")
      if delete trash "$TRASH/$TITLE" me; then gone=$(( gone + 1 )); else left=$WHY; fi
    fi
  done
  # Without anything in it, or with what came into it meanwhile.
  if (( stay == 0 )) && [[ -z $left ]]; then rmdir -- "$TRASH" 2>/dev/null || true; fi
  if [[ -e $TRASH ]]; then size_of "$(who_can)" "$TRASH"; SUM=$(( SUM > ${BYTES:-0} ? SUM - ${BYTES:-0} : 0 )); fi
  freed "$SUM" "$before"
  if (( stay == 1 )); then why='One thing stays, because it is in use.'; elif (( stay )); then why="$stay things stay, because they are in use."; else why=''; fi
  if [[ -n $blind ]]; then why="$stay of the things stay, because they are in use or that could not be looked at."; fi
  if [[ -z $why$left ]]; then finish 'done' '' "$J" "$FREED"
  elif (( gone == 0 )) && [[ -z $left ]]; then finish failed NOT_DONE "$why Nothing was deleted." 0
  else finish failed NOT_ALL "${left:+$left }${why:+$why }$J" "$FREED"; fi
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
  return 2
}
at_work() {   # who holds the lock? BUSY is its job, empty for the deploy of GitHub; fails when nobody does
  local f try
  BUSY=''
  [[ -e $CARE/lock ]] && has flock || return 1
  for try in once again; do      # a job that just begins gives its name a moment after it took the lock
    if ( exec 8<"$CARE/lock" && flock -s -n 8 ); then return 1; fi
    for f in "$CARE"/at-work.*; do BUSY=${f##*/at-work.}; done
    [[ -z $BUSY ]] || return 0
    if [[ $try == once ]]; then sleep 0.4; fi
  done
}

# The order of a request or of the command line. Everything in it is checked here, whoever asks.
order() {
  local kind=${1-} i j known
  (( $# )) && shift
  # What goes may have behind it what the page has shown: `ollama:remove:1767340800` is the advice, and the second from
  # which on a use is news to whoever pressed, with `:unknown` when the page could not say when it was last used. See
  # as_shown. For the trash as a whole that is `all:any:1767340800`.
  if [[ $kind == @(clean|trash|empty-trash) ]]; then
    local -a plain=()
    for i in "$@"; do
      if [[ $i == *:* && ! $i =~ ^[a-z0-9-]+:(any|none|remove|fine|look):[1-9][0-9]{8,10}(:unknown)?$ ]]; then WHY='That order could not be read.'; return 1; fi
      if [[ $kind != empty-trash || $i != all:* ]]; then plain+=("${i%%:*}"); fi
    done
    set -- "${plain[@]}"
  fi
  case $kind in
    clean)
      (( $# >= 1 && $# <= ${#IDS[@]} )) || { WHY='Which one? '"${IDS[*]}"; return 1; }
      for i in "$@"; do
        known=''
        for j in "${IDS[@]}"; do if [[ $i == "$j" ]]; then known=yes; fi; done
        [[ -n $known ]] || { WHY='That is not on the list of what can be cleaned.'; return 1; }
      done ;;
    restart)
      [[ $# == 1 || ( $# == 2 && $2 == force ) ]] || { WHY="Which one? ${NAMES[*]} all"; return 1; }
      if [[ $1 == all ]]; then return 0; fi
      for j in "${NAMES[@]}"; do if [[ $1 == "$j" ]]; then return 0; fi; done
      WHY='That is not one of the programs of this site.'; return 1 ;;
    deploy) (( $# == 0 )) || [[ $# == 1 && $1 == again ]] || { WHY='A deploy takes the newest version, or that one again: `deploy again`.'; return 1; } ;;
    trash|untrash) [[ $# == 1 && $1 =~ ^[0-9a-f]{24}$ ]] || { WHY='This takes one key out of `bash scripts/care.sh home`.'; return 1; } ;;
    empty-trash) (( $# == 0 )) || { WHY='This takes nothing else.'; return 1; } ;;
    judge)
      judge_there || { WHY='This version of the site has no room for programs yet.'; return 1; }
      known=''
      for j in "${JUDGE_DOES[@]}"; do if [[ ${1-} == "$j" ]]; then known=yes; fi; done
      [[ -n $known ]] || { WHY="Which one? ${JUDGE_DOES[*]}"; return 1; }
      (( $# == 1 )) || [[ $1 == plan || $1 == install ]] || { WHY='This takes nothing else.'; return 1; }
      (( $# <= 40 )) || { WHY='That is too much at once.'; return 1; }
      for i in "${@:2}"; do judge_knows "$i" || { WHY='That is no set and no tool of the setup.'; return 1; }; done ;;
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
  lock || i=$?
  if (( ${i:-0} == 2 )); then printf '{"refused":"The server could not be asked just now. Please try again."}\n'; return 64; fi
  if (( ${i:-0} )); then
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
  # On a full disk the first line may be missing, or only half of it may be there.
  local l=''
  if ! { IFS= read -r l <"$FILE"; } 2>/dev/null || [[ $l != *'}' ]]; then CUT=$'\n'; first_line "$@"; fi
  runtime
  room_to_start || WAS_FULL=yes
  local kind=$1; shift
  "do_${kind//-/_}" "$@"
}
broke() {
  trap '' TERM INT
  set +e
  if [[ -z $ENDED && $DEPLOY == yes ]]; then
    go_back "$(if [[ $CODE == STOPPED ]]; then printf 'Somebody ended this before it was done.'; else printf 'This broke off in the middle.'; fi)"
  fi
  if [[ -z $ENDED ]]; then end_npm; fi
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
      if [[ " ${LATER[*]} " == *" $i "* ]]; then CAN='' BYTES='' WHY='It was not looked at yet.'; else look "$i"; fi
      or_null "$WHY"
      out+="${out:+,}{\"id\":\"$i\",\"bytes\":${BYTES:-null},\"can\":$([[ -n $CAN ]] && printf true || printf false),\"why\":$J}"
    done
    printf ',"root":%s,"items":[%s]' "$root" "$out"
  fi
  out=''
  for i in "${LACKS[@]}"; do out+="${out:+,}\"$i\""; done
  printf ',"missing":[%s]}\n' "$out"
}

# ── The room in which programs of visitors run ──────────────────

# scripts/judge-setup.sh of the version that lies here puts it there, looks after it and takes it away.
# It only ever hears one of these orders, and behind the first two a set or tools out of its own list.
# `clock` is for the API once a day: it renews only when the owner has switched that on.
readonly JUDGE_DOES=(plan install check look renew switch-on switch-off undo clock)
judge_there() { [[ -f $APP/scripts/judge-setup.sh && ! -L $APP/scripts/judge-setup.sh ]]; }

judge_knows() {   # a word: one of its sets, or a tool?
  local id sets _
  if [[ $1 == small || $1 == all ]]; then return 0; fi
  [[ $1 =~ ^[a-z][a-z0-9]{1,15}$ ]] || return 1
  while IFS='|' read -r id sets _; do if [[ $id == "$1" && $sets =~ ^(small )?all$ ]]; then return 0; fi; done <"$APP/scripts/judge-setup.sh"
  return 1
}

# A line of it, for the log of the job: without the folders of this user, without the long addresses of
# files that are loaded, and without anything a terminal would obey. Into SAID.
plain_line() {
  SAID=${1//[[:cntrl:]]/ }
  SAID=${SAID//"$APP"/~/${APP##*/}}
  SAID=${SAID//"$HOME"/'~'}
  while [[ $SAID =~ https?://([^/[:space:]]+)[^[:space:]]* ]]; do SAID=${SAID/"${BASH_REMATCH[0]}"/"${BASH_REMATCH[1]}"}; done
  SAID=${SAID#"${SAID%%[![:space:]]*}"}
  SAID=${SAID:0:300}
}

do_judge() {
  local what=$1 l rc=1 why='' n=0
  local -a words=("$@")
  if [[ $what == switch-* ]]; then words=(switch "${what#switch-}"); fi
  if [[ $what == plan || $what == install ]] && ! has_root; then line judge 'The site has no administrator rights here. So the room gets no user of its own, it runs under the one of the site.'; fi
  limit 2340
  # It holds our lock too, by another number: if this job is torn away, nobody else begins beside it.
  while IFS= read -r l || [[ -n $l ]]; do
    case $l in
      "$JOB pid "*) NPM_GROUP=${l##* }; continue ;;
      "$JOB rc "*) rc=${l##* }; break ;;
    esac
    plain_line "$l"
    if [[ $SAID == 'STOP: '* ]]; then why=${SAID#STOP: }; continue; fi
    [[ -n $SAID ]] || continue
    if (( ++n <= 400 )); then line judge "$SAID"; elif (( n == 401 )); then line judge 'It says more than is kept here.'; fi
  done < <(cd -- "$APP"; x=0
    timeout -k 10 "$LIMIT" "${RUN[@]}" bash scripts/judge-setup.sh "${words[@]}" </dev/null 2>&1 8>&9 9>&- & printf '%s pid %s\n' "$JOB" "$!"
    wait "$!" || x=$?
    printf '\n%s rc %s\n' "$JOB" "$x")
  NPM_GROUP='' RC=$rc
  if late; then stop TOO_LONG 'It took too long and was ended. Start it again, it goes on where it was.'; return; fi
  case $rc in
    0) case $what in
        plan) why='That is what would come. Nothing was changed.' ;;
        install) why='The room is ready.' ;;
        check) why='Every wall holds, and every language works.' ;;
        look) why='A room opened and closed again.' ;;
        switch-on) why='The room is renewed once a day from now on.' ;;
        switch-off) why='The room is no longer renewed by itself.' ;;
        undo) why='The room and its compilers are gone.' ;;
        *) why='The room is up to date.' ;;
      esac
      finish 'done' '' "$why" ;;
    2) stop WALL "${why:-Not every wall holds, so no program of a visitor runs.}" ;;
    3) stop MISSING "${why:-Something is missing on the server.}" ;;
    4) stop NO_ROOM "${why:-There is too little room on the disk. Nothing was changed.}" ;;
    5) stop NOT_READY "${why:-The setup is running already.}" ;;
    *) stop NOT_DONE "${why:-It did not work. The lines above say more.}" ;;
  esac
}

judge() {   # what is there, as JSON
  local said root=false
  if ! judge_there; then printf '{"judge":null}\n'; return; fi
  runtime
  if has_root; then root=true; fi
  said=$(cd -- "$APP" && timeout -k 5 40 "${RUN[@]}" bash scripts/judge-setup.sh state </dev/null 2>/dev/null) || said=null
  [[ $said == '{'*'}' && $said != *$'\n'* ]] || said=null
  printf '{"judge":{"root":%s,"state":%s}}\n' "$root" "$said"
}

# ── What the site can't see ─────────────────────────────────────

# With administrator rights, and only looked at: folders it may not read, and deleted files that still
# take their room because a program has them open. Programs are named, files are not.
readonly CLOSED=(/var/lib/docker /var/lib/containerd /var/lib/private /var/lib/mysql /var/lib/postgresql /var/cache/private /var/log/private /var/log/audit /root /lost+found)

plain() {   # `1.5GB` as Docker writes it, into BYTES
  BYTES=''
  [[ $1 =~ ^([0-9]+)(\.([0-9]+))?(B|kB|MB|GB|TB) ]] || return 0
  local more=${BASH_REMATCH[3]}000 unit=1
  case ${BASH_REMATCH[4]} in kB) unit=1000 ;; MB) unit=1000000 ;; GB) unit=1000000000 ;; TB) unit=1000000000000 ;; esac
  BYTES=$(( BASH_REMATCH[1] * unit + 10#${more:0:3} * unit / 1000 ))
}

hidden() {
  local p i id blocks unit folders='' held='' docker=null bytes disk unused=0
  local -a open=()
  local -A of=() seen=()
  if ! has_root; then printf '{"hidden":null}\n'; return; fi
  for p in "${CLOSED[@]}"; do
    [[ -d $R$p && ! -L $R$p ]] || continue
    size_of root "$R$p"
    if [[ $p == /var/lib/docker ]]; then bytes=$BYTES; fi
    if [[ -z $BYTES ]] || (( BYTES > 1048576 )); then folders+="${folders:+,}{\"path\":\"$p\",\"sizeBytes\":${BYTES:-null}}"; fi
  done
  disk=$(stat -c %d -- "$R/usr")
  scan
  if links "$R"/proc/[0-9]*/fd -- -lname '/* (deleted)'; then
    for i in "${USES[@]}"; do open+=("${i%% *}"); done
    if (( ${#open[@]} )); then
      while read -r id blocks unit p; do
        [[ ${id%%:*} == "$disk" && -z ${seen[$id]-} ]] || continue
        seen[$id]=yes
        pid_of "$p"
        i=${NAME[$PID]-a program}; i=${i%% *}
        of["$i"]=$(( ${of["$i"]-0} + blocks * unit ))
      done < <(sudo -n timeout -k 5 30 stat -L -c '%d:%i %b %B %n' -- "${open[@]}" 2>/dev/null </dev/null || true)
    fi
    for i in "${!of[@]}"; do if (( ${of["$i"]} > 1048576 )); then js "$i"; held+="${held:+,}{\"program\":$J,\"sizeBytes\":${of["$i"]}}"; fi; done
    held="[$held]"
  else held=null; fi
  if has docker && [[ -n ${bytes-} ]] && root 40 docker system df --format '{{.Reclaimable}}'; then
    while read -r i; do plain "$i"; unused=$(( unused + ${BYTES:-0} )); done < <(printf '%s\n' "$OUT")
    docker="{\"sizeBytes\":$bytes,\"unusedBytes\":$unused}"
  fi
  printf '{"hidden":{"folders":[%s],"held":%s,"docker":%s}}\n' "$folders" "$held" "$docker"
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
    # After a restart it lets go of the lock and only waits for what was interrupted.
    if (( quiet % 20 == 0 && quiet < 1500 )) && [[ "${all[*]}" == *'"step":"after"'* ]]; then continue; fi
    if (( quiet % 20 == 0 )) && ! at_work; then printf 'It ended without a word about how.\n'; return 1; fi
  done
}

help() {
  cat <<'WORDS'
care.sh looks after this server.
  state                    what can be cleaned and what runs, as JSON. Changes nothing
  advice                   what nobody uses and why, as JSON. Takes up to two minutes, changes nothing
  clean <id> [<id> ...]    pip-cache npm-cache apt-cache journal old-logs site-logs join-uploads ollama old-snaps
                           docker-unused old-node old-packages crash-dumps old-models
  restart <name> | all     sid-be sid-be-consumer sid-be-editor sid-be-judge face-service. What is at work may end
                           first, two minutes at most. With `force` behind it everything is ended at once
  runs                     waits until all programs run and the API answers, and says whether they do
  deploy [again]           the newest version of GitHub, and back to the one before if it doesn't answer
  home                     what lies in the home folder and in its trash, as JSON. Changes nothing
  trash <key>, untrash <key>, empty-trash
  judge                    the room in which programs of visitors run, as JSON. With a word behind it, one of
                           plan install check look renew switch-on switch-off undo: see judge-setup.sh
  hidden                   the size of folders the site may not read, and of deleted files that are still open, as JSON
If the page is gone and the power went off in the middle of a deploy, `deploy` over SSH puts it right.
One job runs at a time. It goes on when the line breaks off; data/care has what each one did.
WORDS
}

# Without its second part: what only that part can look at stays.
alone() {
  unset -f look_docker_unused look_old_node look_old_packages look_crash_dumps look_old_models weigh
  ollama_named() { WHY=$UNSEEN; }
  afresh() { BY=(); }
  look_ollama_own() { WHY=$NO_RIGHTS; }
  clean_ollama_own() { WHY=$NO_RIGHTS; return 1; }
  advice() { return 75; }
}

main() {
  local said rc=0
  case ${1-help} in
    help|-h|--help) help; return ;;
  esac
  where
  # A version that lacks this part, or has it broken, still restarts and deploys.
  # shellcheck source=scripts/care-unused.sh
  if ! . "$APP/scripts/care-unused.sh" 2>/dev/null || ! declare -F advice >/dev/null; then alone; fi
  if [[ $* == judge ]]; then judge; return; fi           # with a word behind it, it is a job
  case $1 in
    advice) advice ;;
    state) case ${2-} in quick|busy) state "$2" ;; *) state all ;; esac ;;
    newest) newest ;;
    runs) runs ;;
    home) home ;;
    hidden) hidden ;;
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
