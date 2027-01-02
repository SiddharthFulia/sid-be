#!/usr/bin/env bash
# What nobody on this server uses: the second part of care.sh, which reads it in and works without it.
#
# Everything in here only looks. An answer is one of four:
#
#   remove   nothing uses it, and that was looked at
#   fine     it can go without harm, and programs fill it again
#   look     nothing was found that uses it, but that can't be told for sure
#   keep     something uses it
#
# A doubt is never `remove`: a look that was refused, cut off or came to no end says so, and then it is
# `look` at most. Whatever a program, a service, a timer, a web server, a container or the code of the
# site names is in use, also while it isn't running. The times are those of files: folders get theirs by
# being looked at. Names of files in the home folder and values of settings stay in this process.
#
# shellcheck shell=bash disable=SC2034

readonly DAY=86400
readonly LATELY=$(( 30 * DAY ))
readonly LONG=$(( 60 * DAY ))           # so long nobody may have read a model before it is recommended
readonly BLIND='What the server cannot always see: a module started with python3 -m, an address inside a compiled program, and another computer that asks it.'
declare -a PKGS=() CRASH=() TELLS=() ONLY=()
declare -A VERSIONS=()
LAST='' DOUBT='' VERDICT='' AGAIN='' NONE=''
declare -a OTHERS=()
LIES='' IMAGES=''

# ── What the looks have in common ───────────────────────────────

afresh() { BY=() LAST='' DOUBT='' RECENT='' UNTOLD=''; }
by_whose() { if [[ $WHOSE == 'A program' ]]; then by 'a program'; else by "$WHOSE"; fi; }      # after `public`
date_of() { printf -v J '%(%d %B %Y)T' "$1"; J=${J#0}; }

# The newest time at which a file at these paths was read or written, in seconds, into LAST. Empty when
# the disk doesn't keep the time of reading, or when not every file could be looked at: then nobody knows, and
# that is no reason to recommend anything. NONE says that there is no file at all. ONLY: which of them count.
keeps_times() {   # path
  local at how most=-1 all='' _
  [[ -r $R/proc/self/mountinfo ]] || return 1
  while read -r _ _ _ _ at how _; do
    printf -v at '%b' "$at"
    if [[ $at == / ]]; then at=$R; fi
    # Of two at one place the later one is on top.
    if [[ $1/ == "$at"/* ]] && (( ${#at} >= most )); then most=${#at} all=$how; fi
  done <"$R/proc/self/mountinfo"
  (( most >= 0 )) && [[ ,$all, != *,noatime,* && ,$all, != *,ro,* ]]
}
last_use() {   # seconds it may take, paths
  local p keeps=yes
  for p in "${@:2}"; do keeps_times "$p" || { keeps=''; break; }; done
  newest_in "$@"
  if [[ -z $keeps ]]; then LAST=''; fi                        # when it was written is known all the same: RECENT
}
newest_in() {   # the same, without asking if the disk keeps the time of reading
  local p rc=0
  LAST='' NONE='' RECENT='' UNTOLD=''
  limit "$1"
  shift
  local -a how=(timeout -k 2 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  # A time that is still to come, of a file from elsewhere, is nobody's use after something.
  p=$("${how[@]}" find "$@" "${ONLY[@]}" -ignore_readdir_race -type f -printf '%A@ %T@\n' 2>/dev/null </dev/null | newest_of) || rc=$?
  if [[ ${p#* } =~ ^[1-9][0-9]*$ ]]; then RECENT=${p#* }; fi      # of what it came to see
  if (( rc )) || [[ $p != *' '* ]]; then UNTOLD=yes; return 0; fi
  p=${p% *}
  if [[ $p == 0 ]]; then NONE=yes; elif [[ $p =~ ^[1-9][0-9]*$ ]]; then LAST=$p; fi
}
newest_of() { awk -v late=$(( EPOCHSECONDS + 120 )) '{ for (i = 1; i <= 2; i++) { if ($i > m) m = $i; if ($i <= late && $i > r) r = $i } } END { printf "%d %d", m, r }'; }
lately() { [[ -n $LAST ]] && (( EPOCHSECONDS - LAST < LATELY )); }

# What the code of the site says. Not what looks after the server itself, nor its tests and papers.
site_says() {   # extended pattern: FOUND are the files. Fails when it could not be read
  local f rc=0
  local -a all=() at=()
  FOUND=()
  for f in "$APP"/* "$APP/.nvmrc"; do
    case ${f##*/} in node_modules|data|uploads|public|tests|venv|package-lock.json|*.md) ;; *) if [[ -e $f ]]; then at+=("$f"); fi ;; esac
  done
  limit 30
  mapfile -d '' -t all < <(timeout -k 5 "$LIMIT" grep -rIliZE --exclude-dir={node_modules,venv,.venv,env,site-packages,data,__pycache__,tests,.git} --exclude='*.md' --exclude='.env*' -e "$1" -- "${at[@]}" 2>/dev/null </dev/null)
  wait "$!" || rc=$?
  if (( rc > 1 )); then WHY=$UNSEEN; return 1; fi
  for f in "${all[@]}"; do
    case ${f#"$APP/"} in scripts/care.sh|scripts/care-unused.sh|services/care/items.js|services/care/advice.js|services/admin/diskGroups.js) ;; *) FOUND+=("${f#"$APP/"}") ;; esac
  done
}
# Scripts that lie about in the home folder, in /opt and among the programs of one's own, and name it, though
# nothing was found that starts them. Of files with settings only the names of the lines count. LIES is where it lies.
lying_scripts() {   # extended pattern, extended pattern for the name of a setting, names of files that don't count
  local found='' d
  local -a at=() all=() names=()
  LIES=''
  for d in "$R/opt" "$R/srv" "$R/data" "$R/app" "$R/usr/local/bin"; do if [[ -d $d ]]; then at+=("$d"); fi; done
  with_rights 20
  while IFS= read -r -d '' d; do if [[ ${d##*/} == .env* ]]; then names+=("$d"); else all+=("$d"); fi; done < <("${HOW[@]}" find "$HOME" "${at[@]}" -maxdepth 4 \( -path "$APP" -o -path "$TRASH" -o -path "$HOME/.nvm" -o -path "$HOME/.cache" -o -path "$HOME/.pm2" -o -name node_modules -o -name .git -o -name venv \) -prune -o \
    -type f -size -1000k \( \( \( -name '*.sh' -o -name '*.py' -o -name '*.js' -o -name '*.mjs' -o -name .bashrc -o -name .bash_aliases -o -name .profile -o -name .zshrc -o -name '*compose*.y*ml' -o -name 'Dockerfile*' -o -path '*/bin/*' ! -name ollama \) ! -name "${3-}" \) -o -name '.env*' \) -print0 2>/dev/null </dev/null || true)
  if (( ${#all[@]} )); then found=$("${HOW[@]}" grep -IliE -e "$1" -- "${all[@]}" 2>/dev/null </dev/null) || true; fi
  if [[ -z $found ]] && (( ${#names[@]} )); then found=$("${HOW[@]}" grep -IliE -e "^[[:space:]]*(export[[:space:]]+)?[A-Z0-9_]*($2)[A-Z0-9_]*[[:space:]]*=" -- "${names[@]}" 2>/dev/null </dev/null) || true; fi
  [[ -n $found ]] || return 1
  found=${found%%$'\n'*}
  LIES='in the home folder'
  for d in "${at[@]}"; do if [[ $found == "$d"/* ]]; then LIES="in ${d#"$R"}"; fi; done
}
# Too much lies in these to belong to one program.
wide() {
  case ${1#"$R"} in
    /var/backups/*|/var/cache/*|/var/crash/*|/var/lock/*|/var/log/*|/var/mail/*|/var/run/*|/var/snap/*|/var/spool/*|/var/tmp/*) return 0 ;;
    /usr/local/*/?*|/var/*/?*|/home/*/?*) ;;
    ''|/|/home|/home/*|/opt|/srv|/root|/data|/mnt|/media|/var|/var/*|/etc|/etc/*|/tmp|/tmp/*|/usr|/usr/*|/bin|/sbin|/lib|/lib/*|/lib64|/boot|/boot/*|/run|/run/*|/proc|/proc/*|/sys|/sys/*|/dev|/dev/*|/snap|/snap/*) return 0 ;;
  esac
  case $1/ in "$APP"/*|"$HOME"/.nvm/*|"$HOME"/.pm2/*|"$HOME"/.npm/*|"$HOME"/.cache/*|"$HOME"/.ollama/*) return 0 ;; esac
  [[ "$HOME/" == "$1"/* || "$APP/" == "$1"/* ]]
}
# What a service or cron starts may read a file beside it. Does one in those folders say this? WHO starts it
# then. `settings` has been asked before. Cut off or unreadable counts as yes, and WHY says so.
folders_say() {   # extended pattern, extended pattern for the name of a setting
  local i d f rc ALSO line="^[[:space:]]*(export[[:space:]]+)?[A-Z0-9_]*($2)[A-Z0-9_]*[[:space:]]*="
  local -A had=()
  for i in "${LOST[@]}"; do if author "$i"; then DOUBT="Nothing was found that uses it, but $WHO names a path that is only put together when it starts."; fi; done
  for i in "${ENVS[@]}"; do
    f=${i%%$'\036'*}
    author "${i#*$'\036'}" || continue
    with_rights 10
    if "${HOW[@]}" grep -qiE -e "$line" -- "$f" 2>/dev/null </dev/null; then return 0; fi
    DOUBT="Nothing was found that uses it, but something that $WHO starts has settings that are not read here."
  done
  for i in "${DIRS[@]/#/folder:}" "${STARTS[@]/#/file:}"; do
    # Some of them only root can see, so what they are is not asked again here.
    d=${i%%$'\036'*}; if [[ $d == file:* ]]; then d=${d%/*}; fi; d=${d#*:}
    if wide "$d" || [[ -n ${had["$d"]-} || $d == "$R/usr/local/lib/ollama"* ]] || ! author "${i#*$'\036'}"; then continue; fi
    had["$d"]=yes ALSO=''
    if (( ${#had[@]} > 60 )); then WHY=$UNSEEN; return 0; fi
    # There every package keeps what it saves, and that can be large. Of a unit that was written here it is looked at.
    if [[ $d == "$R"/var/lib/* ]]; then here "${i#*$'\036'}" || continue; ALSO='2 124 137'; fi
    with_rights 20; rc=0
    "${HOW[@]}" grep -rqIiE --exclude-dir={node_modules,venv,.venv,env,site-packages,__pycache__,.git} --exclude='*.md' --exclude='*.log' --exclude='.env*' -e "$1" -- "$d" 2>/dev/null </dev/null || rc=$?
    if (( rc == 0 )); then return 0; fi
    if (( rc > 1 )) && [[ -n $ALSO ]]; then DOUBT="Nothing was found that uses it, but the folder of $WHO could not be looked through."
    elif (( rc > 1 )); then WHY=$UNSEEN; return 0; fi
    GIVEN=("$d"/.env*)
    if [[ ! -r $d || ! -x $d ]]; then given_files "$d/.env*" || { WHY=$UNSEEN; return 0; }; fi
    for f in "${GIVEN[@]}"; do
      if [[ -d $f ]]; then continue; fi
      if "${HOW[@]}" grep -qiE -e "$line" -- "$f" 2>/dev/null </dev/null; then return 0; fi
      DOUBT="Nothing was found that uses it, but something that $WHO starts has settings that are not read here."
    done
  done
  return 1
}

# ── Ollama ──────────────────────────────────────────────────────

# The programs of PM2 that aren't of the site: `<script>\036<folder>` of each, into OTHERS.
pm2_others() {
  local said l
  OTHERS=()
  if [[ ! -e $PM2DIR/dump.pm2 ]] && ! pm2_lives; then return 0; fi
  WHY=$UNSEEN
  [[ -n $NODE ]] || return 1
  said=$(pm2_lists | timeout -k 5 30 "$NODE" -e '
    let said = ""; process.stdin.on("data", (d) => { said += d; }).on("end", () => {
      const list = (text) => { for (const { index } of text.matchAll(/^\[/gm)) { try { return JSON.parse(text.slice(index)); } catch { /* words of PM2 come first */ } } throw new Error(); };
      const all = said.split("\0").flatMap(list).map((p) => p.pm2_env ?? p).filter((p) => p.pm_exec_path).map((p) => [p.pm_exec_path, p.pm_cwd ?? ""].join("\x1e"));
      console.log([...new Set(all), "all"].join("\n"));
    });' 2>/dev/null) || return 1
  said=${said//$'\r'/}
  [[ ${said##*$'\n'} == all ]] || return 1
  while IFS= read -r l; do
    if [[ $l == /*$'\036'* && $R${l#"$R"} != "$APP"/* ]]; then OTHERS+=("$l"); fi
  done <<<"$said"
  WHY=''
}
# Does the code of one of them say it? Its settings are only read by the names of the lines, so a file of
# them is a DOUBT.
pm2_says() {   # extended pattern, extended pattern for the name of a setting
  local i d f rc
  local -a at=()
  pm2_others || return 0
  for i in "${OTHERS[@]}"; do
    at=()
    f=${i%%$'\036'*}; f=$R${f#"$R"}; d=${i#*$'\036'}; d=$R${d#"$R"}
    # What runs a script of Python or Node is no text, and it isn't its own. By reading it its time of reading is lost, and
    # with a whole folder like /usr/bin that of every program in there.
    if [[ -f $f && ${f#"$R"} != @(/usr|)/@(bin|sbin)/@(python|node|nodejs|bash|sh|dash|perl|ruby|php|java)*([0-9.]) ]]; then at+=("$f"); fi
    for d in "$d" "${f%/*}"; do
      [[ -n ${d#"$R"} && -d $d ]] || continue
      # What npm has installed for all lies in a wide place and is a folder of its own all the same.
      if [[ $d == */node_modules/?* ]] || ! wide "$d"; then at+=("$d"); continue; fi
      # The code of the site is asked by itself, and a folder that holds it, the home folder or programs says nothing.
      if [[ ${d##*/} != @(bin|sbin) && $d/ != "$APP"/* && "$APP/" != "${d%/}"/* && "$HOME/" != "${d%/}"/* ]]; then DOUBT='Nothing was found that uses it, but the folder of another program of PM2 could not be looked through.'; fi
    done
    if (( ${#at[@]} == 0 )); then continue; fi
    limit 20; rc=0
    timeout -k 5 "$LIMIT" grep -rqIiE --exclude-dir={node_modules,venv,.venv,env,site-packages,__pycache__,.git} --exclude='*.md' --exclude='*.log' --exclude='.env*' -e "$1" -- "${at[@]}" 2>/dev/null </dev/null || rc=$?
    if (( rc == 0 )); then by 'another program of PM2'; WHY='Another program of PM2 names it, so it stays.'; return 0; fi
    if (( rc > 1 )); then WHY=$UNSEEN; return 0; fi
    for d in "${at[@]}"; do
      [[ -d $d ]] || continue
      for f in "$d"/.env*; do
        [[ -f $f ]] || continue
        if grep -qiE -e "^[[:space:]]*(export[[:space:]]+)?[A-Z0-9_]*($2)[A-Z0-9_]*[[:space:]]*=" -- "$f" 2>/dev/null; then by 'another program of PM2'; WHY='Another program of PM2 names it, so it stays.'; return 0; fi
        DOUBT='Nothing was found that uses it, but another program of PM2 has settings that are not read here.'
      done
    done
  done
  return 1
}
# A program that is no text may have it built in, and a text was read before. That is a sign and no proof, and SAY has
# the name of the program. One that came with a package of the system isn't asked: it uses this only when it is connected
# or was told to, and both were looked at. After `settings` and `pm2_others`.
built_in() {   # extended pattern, pattern of the packages that count
  local i f rc=0 of
  local -a at=() hits=()
  for i in "${STARTS[@]}" "${OTHERS[@]}"; do
    f=${i%%$'\036'*}; f=$R${f#"$R"} i=${i#*$'\036'}
    case ${f#"$R"} in /bin/*|/sbin/*|/lib/*|/usr/bin/*|/usr/sbin/*|/usr/lib/*|/usr/libexec/*|/snap/*|/etc/*|/usr/local/bin/ollama|/usr/local/lib/ollama/*) continue ;; esac
    if [[ $f == "$APP"/* ]] || { [[ -f $i ]] && ! author "$i"; }; then continue; fi
    if [[ -d $f ]] || { [[ ! -e $f ]] && ! hidden_from_us "$f"; }; then continue; fi      # named, and not there
    at+=("$f")
  done
  (( ${#at[@]} )) || return 1
  with_rights 20
  mapfile -d '' -t hits < <("${HOW[@]}" grep -laiZE -e "$1" -- "${at[@]}" 2>/dev/null </dev/null)
  wait "$!" || rc=$?
  for f in "${hits[@]}"; do
    with_rights 10
    if "${HOW[@]}" grep -qI '' "$f" 2>/dev/null </dev/null; then continue; fi
    if has dpkg && of=$(ALSO=1 timeout -k 2 10 dpkg -S -- "${f#"$R"}" 2>/dev/null </dev/null); then
      # shellcheck disable=SC2053
      if [[ -n $of && ${of%%:*} != $2 ]]; then continue; fi
    fi
    where_of "$f"; SAY="$PLACE, which is started here, seems to have its name or address built in."
    return 0
  done
  if (( rc > 1 )); then SAY='Nothing was found that uses it, but not every program that is started here could be looked into.'; return 0; fi
  return 1
}
# The code of the site and of other programs, or one that has its address among its variables. The
# second part of `ollama_used`, asked before anything of it goes.
ollama_named() {
  local i hit
  site_says 'ollama|[^0-9]11434([^0-9]|$)' || return 0
  if (( ${#FOUND[@]} )); then WHY='The code of the site names it, so it stays.'; by sid-be; return 0; fi
  if pm2_says 'ollama|[^0-9]11434([^0-9]|$)' OLLAMA; then return 0; fi
  WHY=''
  if folders_say 'ollama|[^0-9]11434([^0-9]|$)' OLLAMA; then WHY=${WHY:-"$WHO starts a program that names it, so it stays."}; return 0; fi
  scan
  limit 20
  local seen=''
  local -a at=("$R"/proc/[0-9]*/environ) hits=() how=(timeout -k 2 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  # The last one is its own, which says it for certain: when that is missing, the look didn't come to its end.
  mapfile -t hits < <("${how[@]}" env CARE_LOOKS=OLLAMA grep -alE 'OLLAMA|[^0-9]11434([^0-9]|$)' -- "${at[@]}" /proc/self/environ 2>/dev/null </dev/null || true)
  for hit in "${hits[@]}"; do
    if [[ $hit == /proc/self/environ ]]; then seen=yes; continue; fi
    pid_of "$hit"
    if is_ollama "$PID" || [[ ${NAME[$PID]-ollama} == ollama* || ${WORDS[$PID]-} == *"$APP"/* || ${WORDS[$PID]-} == PM2* ]]; then continue; fi
    public "${NAME[$PID]}" || true
    by_whose
    WHY="$WHOSE has its address in its settings, so it stays."
    return 0
  done
  if [[ -z $seen ]]; then WHY=$UNSEEN; return 0; fi
  return 1
}
# A line in the settings of the site that may be its address under another name. Only the names of the lines
# are read, and one that no code reads means nothing.
site_has_address() {
  local f n said='' kind='(LLM|AI|MODELS?|OPENAI|CHAT|GPT|INFERENCE|COMPLETIONS?|EMBEDDINGS?)' what='(URL|URI|HOST|BASE|ENDPOINT|PORT|ADDRESS|SERVER)'
  for f in "$APP"/.env* "$APP"/python/.env*; do
    [[ -f $f ]] || continue
    n=$(sed -nE "s/^[[:space:]]*(export[[:space:]]+)?(([A-Z0-9_]*_)?$kind(_[A-Z0-9_]*)?_$what(_[A-Z0-9_]*)?)[[:space:]]*=.*/\\2/Ip" -- "$f" 2>/dev/null) || return 0
    while read -r n; do if [[ -n $n ]]; then said+="${said:+|}$n"; fi; done <<<"$n"
  done
  [[ -n $said ]] || return 1
  site_says "(^|[^[:alnum:]_])($said)([^[:alnum:]_]|\$)" || return 0
  (( ${#FOUND[@]} ))
}
# The newest question to it in its own journal, in seconds, into ASKED.
ollama_asked() {
  ASKED=''
  has journalctl && has_root || return 0
  root 20 journalctl -u ollama.service --since=-30days -r -n 1 -o short-unix --no-pager -q -g '\[GIN\].*(POST|/v1/)' || return 0
  if [[ $OUT =~ ^([0-9]{9,11})\. ]]; then ASKED=${BASH_REMATCH[1]}; fi
}
# It is recommended only when the disk keeps the time of reading, nobody has read a model for long, and nothing that can be
# read names it. Anything else is for the owner, with what is known and what can't be.
weigh_ollama() {
  local p when='When it was last used could not be told.' reads
  local -a at=()
  # Its program and the lists of its models are read whenever its service starts. A model only for an answer.
  for p in "$R/usr/share/ollama/.ollama/models/blobs" "$R/usr/share/ollama/.ollama/history" "$HOME/.ollama/models/blobs" "$HOME/.ollama/history"; do
    if [[ -e $p ]] || { has_root && root 10 test -e "$p"; }; then at+=("$p"); fi
  done
  LAST='' NONE=yes
  if (( ${#at[@]} )); then last_use 30 "${at[@]}"; fi
  reads=$LAST
  if [[ -n $NONE ]] && has_root; then when='It has no models where they usually are.'; fi
  ollama_asked
  if [[ -n $ASKED ]] && { [[ -z $LAST ]] || (( ASKED > LAST )); }; then LAST=$ASKED; fi
  if [[ -n $ASKED ]] && { [[ -z $RECENT ]] || (( ASKED > RECENT )); }; then RECENT=$ASKED; fi
  if [[ -n $LAST ]]; then date_of "$LAST"; when="It was last used on $J."; fi
  SAY=''
  if ollama_sign || [[ -z $reads ]] || (( EPOCHSECONDS - LAST < LONG )); then
    VERDICT=look SAY="${SAY:-Nothing was found that uses it.} $when $BLIND"
  else VERDICT=remove SAY="No program, service or timer uses it, and nobody has since ${when:20}"; fi
}
# A sign that somebody may need it, and no proof, into SAY.
ollama_sign() {
  local f p
  if ! has_root; then SAY='Nothing was found that uses it, but without administrator rights not every program can be asked.'; return 0; fi
  if [[ -n $DOUBT ]]; then SAY=$DOUBT; return 0; fi
  if [[ $OLLAMA_SAYS == *OLLAMA_MODELS=* ]]; then SAY='No program or service names it, but its models are in another folder. Who reads them was not looked at.'; return 0; fi
  for f in "$APP"/.env* "$APP"/python/.env*; do
    [[ -f $f ]] || continue
    p=0; grep -qiE -e '^[[:space:]]*(export[[:space:]]+)?[A-Z0-9_]*OLLAMA[A-Z0-9_]*[[:space:]]*=' -- "$f" 2>/dev/null || p=$?
    if (( p != 1 )); then SAY='No code of the site uses it, but a line in the settings of the site still names it.'; return 0; fi
  done
  if site_has_address; then SAY='Nothing names it, but the site has the address of a language model in its settings, and that is not read here.'; return 0; fi
  if lying_scripts 'ollama|[^0-9]11434([^0-9]|$)' OLLAMA; then SAY="Nothing that runs by itself uses it, but a script or a file of settings $LIES names it."; return 0; fi
  # Node itself has the names of all pictures in it, KANGAROO and LLAMA side by side. That isn't Ollama.
  built_in '(^|[^o])ollama|(^|[^r])oollama|(^|[^a])roollama|:11434([^0-9]|$)|(^|[^[:print:]])11434([^[:print:]]|$)' '*ollama*'
}

# Without administrator rights its program can't go, but its models can, through Ollama itself.
ollama_port() {
  local words=''
  OPORT=''
  words=$(cat -- "$UNITS/ollama.service" "$UNITS"/ollama.service.d/*.conf 2>/dev/null) || true
  if [[ $words =~ OLLAMA_HOST=[\"\']?[^[:space:]\"\']*:([0-9]{2,5}) ]]; then OPORT=${BASH_REMATCH[1]}
  elif [[ -z $R ]]; then OPORT=11434; fi
  [[ -n $OPORT ]]
}
ask_ollama() {   # seconds, GET|DELETE, path, body: what it answers, into OUT
  limit "$1"
  OUT=$(timeout -k 2 "$LIMIT" bash -c 'exec 3<>"/dev/tcp/127.0.0.1/$0" && printf "%s %s HTTP/1.0\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: %s\r\nConnection: close\r\n\r\n%s" "$1" "$2" "${#3}" "$3" >&3 && cat <&3' "$OPORT" "$2" "$3" "${4-}" </dev/null 2>/dev/null 9>&-) || return 1
  [[ $OUT == HTTP/1.?' 200 '* ]] || return 1
  OUT=${OUT#*$'\r\n\r\n'}
}
ollama_models() {   # into TELLS, and their size into BYTES
  local rest
  TELLS=() BYTES=0
  ollama_port && ask_ollama 3 GET /api/tags && [[ $OUT == *'"models":'* ]] || return 1
  rest=$OUT
  while [[ $rest =~ \"name\":\"([A-Za-z0-9][A-Za-z0-9._:/-]{0,200})\" ]]; do TELLS+=("${BASH_REMATCH[1]}"); rest=${rest#*"${BASH_REMATCH[0]}"}; done
  rest=$OUT
  while [[ $rest =~ \"size\":([0-9]{1,15})[,\}] ]]; do BYTES=$(( BYTES + BASH_REMATCH[1] )); rest=${rest#*"${BASH_REMATCH[0]}"}; done
}
look_ollama_own() {
  if ! ollama_models; then WHY=$NO_RIGHTS; BYTES=''; return; fi
  local size=$BYTES
  if (( ${#TELLS[@]} == 0 )); then WHY='It has no models any more. The rest of it needs administrator rights.' BYTES=0; return; fi
  if ! ask_ollama 3 GET /api/ps; then WHY=$UNSEEN; BYTES=$size; return; fi
  if [[ $OUT == *'"name":'* ]]; then WHY='It is answering somebody right now.'; BYTES=$size; return; fi
  if ollama_used || ollama_named; then BYTES=$size; return; fi
  BYTES=$size
}
clean_ollama_own() {
  local m bad='' before
  ollama_models || { WHY='It does not answer any more.'; return 1; }
  before=$BYTES
  local -a all=("${TELLS[@]}")
  for m in "${all[@]}"; do ask_ollama 120 DELETE /api/delete "{\"model\":\"$m\",\"name\":\"$m\"}" || bad=yes; done
  ollama_models || BYTES=$before
  GOT=$(( before > BYTES ? before - BYTES : 0 ))
  if [[ -n $bad ]]; then WHY='Some of its models could not be deleted.'; return 1; fi
  line ollama 'Its models are gone. The program itself stays: removing it needs administrator rights.'
}

# ── Docker ──────────────────────────────────────────────────────

# `docker ps` wakes a Docker that sleeps behind its socket, and that starts containers. So its daemon has
# to run already, or nothing is asked.
docker_runs() { local p; scan; for p in "${!NAME[@]}"; do if [[ ${NAME[$p]} == dockerd ]]; then return 0; fi; done; return 1; }
docker_as() { if [[ -w $R/var/run/docker.sock ]]; then AS=me; elif has_root; then AS=root; else WHY=$NO_RIGHTS; return 1; fi; }
in_docker() { local n=$1; shift; as "$AS" "$n" docker "$@"; }
bytes_of() {   # `1.234GB (50%)` into N
  local n=$1 whole part=''
  N=0
  [[ $n =~ ^([0-9]+)(\.([0-9]+))?([kMGT]?)B ]] || return 1
  whole=${BASH_REMATCH[1]} part=${BASH_REMATCH[3]}000 n=${BASH_REMATCH[4]}
  N=$(( 10#$whole * 1000 + 10#${part:0:3} ))
  case $n in k) ;; M) N=$(( N * 1000 )) ;; G) N=$(( N * 1000000 )) ;; T) N=$(( N * 1000000000 )) ;; *) N=$(( N / 1000 )) ;; esac
}
look_docker_unused() {
  local p f n used images id name digest sum=0 wanted='' ids
  DOUBT='' IMAGES='' NEWEST=0
  if ! has docker || [[ ! -d $R/var/lib/docker ]]; then WHY='There is no Docker on this server.' BYTES=0; return; fi
  if ! docker_runs; then WHY='Docker is switched off, so nobody can say what it still needs.'; return; fi
  docker_as || return 0
  for p in "${!NAME[@]}"; do if [[ ${NAME[$p]} =~ ^(docker|docker-compose|buildctl|docker-buildx)$ && ${WORDS[$p]} =~ \ (pull|build|buildx|compose|load|import|run|up|create)(\ |$) ]]; then WHY='Docker is at work right now.'; return; fi; done
  in_docker 30 ps -aq --no-trunc || { WHY=$UNSEEN; return; }
  used=$OUT
  if [[ -n $used ]]; then
    mapfile -t ids <<<"$used"
    in_docker 30 inspect --type container --format '{{.Image}}' "${ids[@]}" || { WHY=$UNSEEN; return; }
    used=$OUT
  fi
  in_docker 30 image ls --no-trunc --digests --format '{{.ID}} {{.Repository}} {{.Digest}}' || { WHY=$UNSEEN; return; }
  images=$OUT
  in_docker 60 system df --format '{{.Type}}|{{.Reclaimable}}' || { WHY=$UNSEEN; return; }
  while IFS='|' read -r name p; do
    if [[ $name == Images || $name == 'Build Cache' ]] && bytes_of "$p"; then sum=$(( sum + N )); fi
  done <<<"$OUT"
  BYTES=$sum
  if (( sum == 0 )); then nothing; return; fi
  while read -r id name digest; do
    [[ $id == sha256:* && $'\n'$used$'\n' != *$'\n'"$id"$'\n'* ]] || continue
    if [[ $digest != sha256:* ]]; then DOUBT='No container uses them, but one was built on this server and could not be downloaded again.'; fi
    [[ $name =~ ^[a-z0-9][a-z0-9._/:-]{1,200}$ ]] || continue
    # `postgres` is short for docker.io/library/postgres. Another name with a point, a colon or a login in front
    # is a place of its own, and nobody knows if that still gives it out.
    f=${name%%/*}
    if [[ $name == */* ]]; then
      case $f in
        docker.io|ghcr.io|quay.io|gcr.io|registry.k8s.io|mcr.microsoft.com|public.ecr.aws|lscr.io|nvcr.io) ;;
        localhost|*.*|*:*) DOUBT='No container uses them, but one came from a place that perhaps no longer gives it out.' ;;
      esac
      if grep -qE '"(auth|identitytoken|credsStore|credHelpers)"' -- "$HOME/.docker/config.json" 2>/dev/null || { has_root && root 10 grep -qE '"(auth|identitytoken|credsStore|credHelpers)"' -- "$R/root/.docker/config.json"; }; then
        DOUBT='No container uses them, but one may be private, and then only its owner can load it again.'
      fi
    fi
    f=${name#docker.io/}; f=${f#library/}
    wanted+="${wanted:+|}(docker\\.io/)?(library/)?${f//./\\.}"
  done <<<"$images"
  if [[ -n $wanted ]]; then
    # One that is started only now and then has no container in between.
    wanted="(^|[^[:alnum:]._/-])($wanted)([^[:alnum:]._/-]|\$)"
    p=0; said_in_settings "$wanted" '*/containers/*' || p=$?
    if (( p == 0 )); then by "$WHO"; WHY="$WHO starts one of them now and then, so they stay."; return; fi
    if (( p == 2 )); then return; fi
    WHY=''
    # A service that only says `docker compose up` has the names in a file of its folder.
    if folders_say "$wanted" DOCKER_IMAGE; then if [[ -z $WHY ]]; then by "$WHO"; WHY="$WHO starts one of them now and then, so they stay."; fi; return; fi
    if [[ $DOUBT == *' not read here.' ]]; then DOUBT='No container uses them, but a service has settings beside it that are not read here.'
    elif [[ $DOUBT == Nothing* ]]; then DOUBT="No container uses them, but ${DOUBT#*, but }"; fi
    site_says "$wanted" || return 0
    if (( ${#FOUND[@]} )); then by sid-be; WHY='The code of the site names one of them, so they stay.'; return; fi
    IMAGES=$wanted
  fi
  in_docker 30 image ls -q --no-trunc || { WHY=$UNSEEN; return; }
  if [[ -n $OUT ]]; then
    mapfile -t ids < <(sort -u <<<"$OUT")
    # It only knows when one got its name here. Of one that was loaded it says nothing, or it ends with 1. Then
    # the file it wrote at that time knows.
    ALSO=1 in_docker 30 image inspect --format '{{.Id}} {{.Metadata.LastTagTime.Unix}}' "${ids[@]}" || true
    images=$OUT p=0 f=$R/var/lib/docker/image/overlay2/imagedb/content/sha256
    as "$(who_can)" 10 stat -c '%n %Y' -- "${ids[@]/#sha256:/$f/}" || true
    images+=$'\n'${OUT//"$f/"/sha256:}$'\n'
    for id in "${ids[@]}"; do
      if [[ $'\n'$used$'\n' == *$'\n'"$id"$'\n'* ]]; then continue; fi
      digest=$images n=0
      while [[ $digest =~ $'\n'?"$id "([0-9]{9,11})$'\n' ]]; do digest=${digest#*"${BASH_REMATCH[0]}"}; if (( BASH_REMATCH[1] > n )); then n=${BASH_REMATCH[1]}; fi; done
      if (( n == 0 )); then DOUBT=${DOUBT:-'No container uses them. Since when they are here could not be told.'}; elif (( n > p )); then p=$n; fi
    done
    NEWEST=$p
    if [[ -z $DOUBT ]] && (( EPOCHSECONDS - p < LATELY )); then date_of "$p"; DOUBT="No container uses them, but one came to this server on $J."; fi
  fi
  if [[ -z $DOUBT ]]; then
    in_docker 20 info --format '{{.Driver}}' || true
    # Its newer way to store them gives each one a digest, also those that were built here.
    if [[ $OUT != overlay2 ]]; then DOUBT='No container uses them. Whether one was built on this server could not be told.'; fi
  fi
}
weigh_docker_unused() {
  local row made=''
  RECENT=$NEWEST                                               # an image that came later was not on the page
  if [[ -n $SINCE ]]; then
    # A container that was started with --rm is gone when it ends. What it leaves is the time of the folder they all lie in.
    if in_docker 20 info --format '{{.DockerRootDir}}'; then while read -r row; do if [[ $row == /* ]]; then made=$R$row/containers; fi; done <<<"$OUT"; fi
    if [[ -n $made ]] && as "$(who_can)" 10 stat -c %Y -- "$made" && [[ $OUT =~ ^[1-9][0-9]*$ ]]; then
      if (( OUT > RECENT )); then RECENT=$OUT; fi
    else UNTOLD=always; fi
  fi
  VERDICT=remove SAY='No container uses them, not even a stopped one. Docker loads an image again when it is needed.'
  if [[ -n $DOUBT ]]; then VERDICT=look SAY=$DOUBT
  elif [[ -n $IMAGES ]] && lying_scripts "$IMAGES" DOCKER_IMAGE; then VERDICT=look SAY="No container uses them, but a script or a file of settings $LIES names one of them."; fi
}
clean_docker_unused() {
  local before=$BYTES ok=yes
  in_docker 600 image prune --all --force || ok=''
  in_docker 300 builder prune --all --force || ok=''
  if in_docker 60 system df --format '{{.Type}}|{{.Reclaimable}}'; then
    local name p sum=0
    while IFS='|' read -r name p; do if [[ $name == Images || $name == 'Build Cache' ]] && bytes_of "$p"; then sum=$(( sum + N )); fi; done <<<"$OUT"
    GOT=$(( before > sum ? before - sum : 0 ))
  fi
  if [[ -z $ok ]]; then WHY='Docker did not do all of it.'; return 1; fi
}

# ── Node.js ─────────────────────────────────────────────────────

# Which version does a name of nvm mean? Into V; an alias may lead to another one.
node_version() {
  local n=$1 i v
  V=''
  for i in 1 2 3 4 5 6 7 8; do
    n=${n//[[:space:]]/}
    if [[ $n =~ ^v?([0-9]+(\.[0-9]+){0,2})$ ]]; then
      n=v${BASH_REMATCH[1]}
      for v in "${ALL[@]}"; do if [[ $v == "$n" || $v == "$n".* ]]; then V=$v; fi; done      # sorted, so the highest
      return 0                                                                              # one that isn't here needs nothing
    fi
    case $n in
      node|stable|latest) V=${ALL[-1]}; return 0 ;;
      system) return 0 ;;
      ''|*..*|-*|/*) return 1 ;;
    esac
    [[ -f $HOME/.nvm/alias/$n ]] || return 1
    { read -r n <"$HOME/.nvm/alias/$n"; } 2>/dev/null || [[ -n $n ]] || return 1
  done
  return 1
}
node_used() {   # version, who
  if [[ -n $1 && -z ${VERSIONS["$1"]-} ]]; then VERSIONS["$1"]=$2; fi
  if [[ -n $1 && -n $2 ]]; then by "$2"; fi
}
# Which versions does this line need? Into NEED. Fails when it picks one in a way that can't be followed here.
node_line() {
  local l=$1 what n i hit whole='^v[0-9]+\.[0-9]+\.[0-9]+$'
  local -a words
  NEED=()
  [[ ! $l =~ ^[[:space:]]*# ]] || return 0
  l=${l%%[[:space:]]#*}
  while [[ $l == */versions/node/* ]]; do
    l=${l#*/versions/node/}; n=${l%%[!v0-9.*?]*} hit=''
    # shellcheck disable=SC2053
    for i in "${ALL[@]}"; do if [[ -n $n && $i == $n ]]; then NEED+=("$i"); hit=yes; fi; done
    if [[ -z $hit && ! $n =~ $whole && $n != v[0-9]*[*?]* ]]; then return 1; fi
  done
  l=${1%%[[:space:]]#*}
  if [[ $l == *nvm-exec* && $l != *NODE_VERSION=* ]]; then return 1; fi
  while [[ $l =~ (^|[^[:alnum:]_./-])(NODE_VERSION=|nvm[[:space:]]+[a-z-]+)(.*)$ ]]; do
    what=${BASH_REMATCH[2]} l=${BASH_REMATCH[3]}
    case ${what##*[[:space:]]} in NODE_VERSION=|use|exec|run|which|install|i|alias) ;; *) continue ;; esac
    n=${l%%[;&|)]*}; n=${n//[\"\']/}
    if [[ $what == NODE_VERSION= && $n == [[:space:]]* ]]; then return 1; fi
    read -r -a words <<<"$n"
    n=''
    for i in "${words[@]}"; do
      case $i in --lts) n='lts/*' ;; --lts=*) n=lts/${i#--lts=} ;; -*) continue ;; default) [[ $what != *alias ]] || continue; n=$i ;; *) n=$i ;; esac
      break
    done
    node_version "$n" || return 1
    NEED+=("$V")
  done
}
# The same for what crontab and the files with settings say. `who` needs them.
node_lines() {   # line, who
  local i
  if ! node_line "$1"; then WHY='Something picks a version of Node in a way that could not be followed, so all of them stay.'; return 1; fi
  for i in "${NEED[@]}"; do node_used "$i" "$2"; done
}
versions_in() { grep -aoE '\.nvm/versions/node/v[0-9]+\.[0-9]+\.[0-9]+' | sort -u; }
look_old_node() {
  local nvm=$HOME/.nvm/versions/node d i f who
  local -a shells=()
  ALL=() NODES=() VERSIONS=() DOUBT='' BYTES=0
  for d in "$nvm"/v*; do if [[ -d $d && ! -L $d && ${d##*/} =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then ALL+=("${d##*/}"); fi; done
  if (( ${#ALL[@]} == 0 )); then WHY='nvm has no version of Node on this server.'; return; fi
  mapfile -t ALL < <(printf '%s\n' "${ALL[@]}" | sort -V)
  BYTES=''
  # The usual one, or the newest when none is set.
  f=node
  if [[ -e $HOME/.nvm/alias/default ]]; then f=default; fi
  if ! node_version "$f"; then WHY='Which version of Node is the usual one could not be read, so all of them stay.'; return; fi
  node_used "${V:-${ALL[-1]}}" ''
  # The API, and what it was started with.
  for d in ${NODE:+"$NODE"} ${RUN_PATH//:/ }; do if [[ $d == "$nvm"/v* ]]; then i=${d#"$nvm/"}; node_used "${i%%/*}" sid-be; fi; done
  # PM2: its daemon, its list and the one it saved.
  while read -r i; do node_used "${i##*/}" PM2; done < <({ cat -- "$PM2DIR/dump.pm2" "$PM2DIR/dump.pm2.bak" 2>/dev/null; if pm2_lives; then timeout -k 5 20 "${RUN[@]}" "$PM2" jlist 2>/dev/null </dev/null 9>&- 7<&-; fi; } | versions_in || true)
  # Processes, also those that only have something of it open or in their PATH's place.
  reach "$nvm" || return 0
  for i in "${REACH[@]}"; do
    d=${i%%$'\036'*} i=${i#*$'\036'} f=${i%%$'\036'*} i=${i#*$'\036'}; i=${i%%$'\036'*}
    d=${d#"$nvm"}; d=${d#/}; d=${d%%/*}
    case $f in
      open) public "${NAME[$i]-}" || true; if [[ $WHOSE == 'A program' ]]; then i='a program'; else i=$WHOSE; fi; node_used "$d" "$i" ;;
      says) case $i in
          PM2) node_used "$d" PM2 ;;
          program) node_used "$d" 'a program' ;;
          "$HOME"/.nvm/*) ;;
          *) node_used "$d" 'a path in the settings of the server' ;;
        esac ;;
      named|mounted) if [[ $i == self ]]; then WHY='They are mounted at a second place too, so they stay.'; else WHY='A container has them hung in, so they stay.'; by 'a container'; fi; return ;;
      disk) node_used "$d" 'a disk in a file' ;;
      link) if [[ $i != "$HOME"/.nvm/* ]]; then node_used "$d" 'a link from elsewhere'; fi ;;
    esac
  done
  # Services, cron, the files a shell reads, and the scripts they start.
  for f in "$HOME"/.{bashrc,profile,bash_profile,bash_aliases,zshrc,zprofile} "$R"/etc/{profile,environment,bash.bashrc} "$R"/etc/profile.d/*; do if [[ -r $f && -f $f ]]; then shells+=("$f"); fi; done
  for i in "${STARTS[@]}"; do f=${i%%$'\036'*}; if [[ $f != "$HOME"/.nvm/* ]]; then shells+=("$f"); fi; done
  lines_with '/versions/node/|(^|[^[:alnum:]])nvm([^[:alnum:]]|$)|NODE_VERSION=' "${SAYS[@]}" "${shells[@]}" || return 0
  for i in "${FOUND[@]}"; do
    who='a setting of the shell' f=${i%%$'\036'*} i=${i#*$'\036'}
    if [[ $f == */systemd/* ]]; then author "$f" || true; who=$WHO; elif [[ $f == */cron* ]]; then who=cron; fi
    # A container has a Node of its own, and its version stands there.
    if [[ $f == */containers/* ]]; then while read -r f; do node_used "${f##*/}" 'a container'; done < <(versions_in <<<"$i" || true); continue; fi
    node_lines "$i" "$who" || return 0
  done
  if has crontab; then while IFS= read -r i; do node_lines "$i" cron || return 0; done < <(timeout -k 2 10 crontab -l 2>/dev/null </dev/null || true); fi
  # Projects that say which version they want.
  while IFS= read -r -d '' f; do
    { read -r i <"$f"; } 2>/dev/null || [[ -n $i ]] || continue
    if node_version "$i"; then node_used "$V" 'a project in the home folder'; else WHY='A project asks for a version of Node by a name that could not be read, so all of them stay.'; return; fi
  done < <(timeout -k 5 20 find "$HOME" "$R/opt" "$R/srv" -maxdepth 3 \( -path "$HOME/.nvm" -o -name node_modules \) -prune -o -type f \( -name .nvmrc -o -name .node-version \) -print0 2>/dev/null || true)
  for i in "${ALL[@]}"; do if [[ -z ${VERSIONS["$i"]+x} ]]; then NODES+=("$i"); fi; done
  if (( ${#NODES[@]} == 0 )); then WHY='Every version of Node here is used.' BYTES=0; return; fi
  for i in "${NODES[@]}"; do fine old-node "$nvm/$i" || { NODES=(); return 0; }; done
  size_of me "${NODES[@]/#/$nvm/}"
  for i in "${NODES[@]}"; do for f in "$nvm/$i"/lib/node_modules/*; do case ${f##*/} in npm|corepack) ;; *) DOUBT=yes ;; esac; done; done
  BY=()
}
weigh_old_node() {
  local nvm=$HOME/.nvm/versions/node l
  printf -v l '%s, ' "${NODES[@]}"; l=${l%, }
  VERDICT=remove SAY="Neither PM2 nor any program or service uses $l."
  last_use 20 "${NODES[@]/#/$nvm/}"
  if [[ -n $DOUBT ]]; then VERDICT=look SAY="Nothing that runs uses $l, but other programs were installed with it."
  elif lately; then date_of "$LAST"; VERDICT=look SAY="Nothing that runs uses $l, but somebody used it on $J."
  elif [[ -z $LAST ]]; then VERDICT=look SAY="Nothing that runs uses $l. When somebody last did could not be told."
  elif lying_scripts '(\.nvm|NVM_DIR["}]*)/versions/node/|(^|[^[:alnum:]_./-])nvm[[:space:]]+(use|exec|run|alias)|NODE_VERSION=' NODE_VERSION '.*'; then VERDICT=look SAY="Nothing that runs by itself uses $l, but a script picks a version of Node."
  elif ! has_root; then VERDICT=look SAY="Nothing was found that uses $l, but without administrator rights not every program can be asked."; fi
}
clean_old_node() { clean_folders old-node me; }

# ── Packages and kernels ────────────────────────────────────────

removals() { local l; GONE=(); while read -r l; do if [[ $l =~ ^Remv\ ([a-z0-9][a-z0-9.+:-]*)\  ]]; then GONE+=("${BASH_REMATCH[1]}"); fi; done <<<"$OUT"; }
stays() {   # package, who
  local i; local -a rest=()
  for i in "${PKGS[@]}"; do if [[ $i != "$1" ]]; then rest+=("$i"); fi; done
  PKGS=("${rest[@]}"); if [[ -n ${2-} ]]; then by "$2"; fi
}
look_old_packages() {
  local i f p kernel list='' rc
  local -a kernels=()
  local -A of=() so=() tool=() kinds=()
  PKGS=() DOUBT='' BYTES=0
  if ! has apt-get || ! has dpkg; then WHY='This server has no apt.'; return; fi
  BYTES=''
  if running apt; then WHY='The package system is at work right now.'; return; fi
  me 60 apt-get -s -o Debug::NoLocking=1 autoremove || { WHY='The package system could not say what it no longer needs.'; return; }
  removals; PKGS=("${GONE[@]}")
  if (( ${#PKGS[@]} == 0 )); then nothing; return; fi
  me 60 dpkg --audit || true
  if [[ -n $OUT ]]; then WHY='A package is only half installed, so nothing is removed.'; return; fi
  # The kernel that runs, the newest of each kind, and the one the next start was told to take.
  kernel=$(uname -r) || return 0
  while IFS= read -r f; do if [[ -n $f ]]; then f=${f##*/vmlinuz-}; kinds["${f##*-}"]=$f; fi; done < <(printf '%s\n' "$R"/boot/vmlinuz-* | sort -V)
  as "$(who_can)" 10 cat -- "$R/etc/default/grub" "$R"/etc/default/grub.d/*.cfg "$R/boot/grub/grubenv" || true
  list=$OUT
  p=$list
  while [[ $p =~ (GRUB_DEFAULT|saved_entry|next_entry)=[\"\']?([^\"\'[:space:]]*) ]]; do
    p=${p#*"${BASH_REMATCH[0]}"}
    case ${BASH_REMATCH[2]} in ''|0|saved) ;; *) if [[ ! ${BASH_REMATCH[0]}${p%%$'\n'*} =~ [0-9]+\.[0-9]+\.[0-9]+-[0-9]+ ]]; then DOUBT='The start of the server picks its kernel by a number, so which one it takes next is not certain.'; fi ;; esac
  done
  while [[ $list =~ [^0-9]([0-9]+\.[0-9]+\.[0-9]+-[0-9]+) ]]; do kinds["told ${BASH_REMATCH[1]}"]=${BASH_REMATCH[1]}-x; list=${list#*"${BASH_REMATCH[1]}"}; done
  list=''
  for i in "${PKGS[@]}"; do
    for f in "$kernel" "${kinds[@]}"; do if [[ -n $f && $i == *"${f%-*}"* && $i == linux-* ]]; then stays "$i"; fi; done
  done
  (( ${#PKGS[@]} )) || { nothing; return; }
  # Old kernels first, and by themselves: of those it is certain. Of a library or a module of Python it never
  # is, because a program can load one by its name while it runs. They come up when the kernels are gone.
  for i in "${PKGS[@]}"; do if [[ $i =~ ^linux-.*[0-9]+\.[0-9]+\.[0-9]+-[0-9]+ ]]; then kernels+=("$i"); fi; done
  if (( ${#kernels[@]} )); then PKGS=("${kernels[@]}"); else DOUBT=others; fi
  installed_size "${PKGS[@]}"; BYTES=$N
  need || return 0
  BYTES=''
  # Their files: what of it runs or is loaded, is a tool somebody names, or a service that is on.
  for i in "${PKGS[@]}"; do
    me 20 dpkg -L "$i" || return 0
    while IFS= read -r f; do
      f=${f#/usr}
      [[ $f == /?* ]] || continue
      of["$f"]=$i
      case $f in
        /bin/?*|/sbin/?*|/games/?*) p=${f##*/}; if [[ $p =~ ^[A-Za-z0-9._+-]{2,60}$ ]]; then tool["$p"]=$i; fi ;;
        */systemd/system/?*.service|*/systemd/system/?*.timer|*/systemd/system/?*.socket|*/systemd/system/?*.path) p=${f##*/}; if is_on "${p%.*}"; then stays "$i" "${p%.*}"; fi ;;
      esac
      if [[ $f == /lib/?*.so* ]]; then so["${f##*/}"]=$i; fi
    done <<<"$OUT"
  done
  scan
  links "$R"/proc/[0-9]*/{fd,map_files,exe,cwd} -- -lname "$R/usr/*" -o -lname "$R/lib/*" -o -lname "$R/bin/*" -o -lname "$R/sbin/*" || return 0
  for i in "${USES[@]}"; do
    f=${i#* }; f=${f#"$R"}; f=${f#/usr}; f=${f% (deleted)}
    if [[ -n ${of["$f"]-} ]]; then pid_of "$i"; public "${NAME[$PID]-}" || true; stays "${of["$f"]}"; by_whose; fi
  done
  if (( ${#tool[@]} )); then
    for p in "${!tool[@]}"; do f=${p//./\\.}; list+="${list:+|}${f//+/\\+}"; done
    site_says "([\"'\`/]|(has|which|sudo|exec|command -v) )($list)[\"'\` ]" || return 0
    if (( ${#FOUND[@]} )); then
      limit 30
      while read -r p; do if [[ -n ${tool["$p"]-} ]]; then stays "${tool["$p"]}" sid-be; fi; done < <(cd -- "$APP" && timeout -k 5 "$LIMIT" grep -IhoE -e "[\"'\`/ ]($list)[\"'\` ]" -- "${FOUND[@]}" 2>/dev/null </dev/null | sed -E "s/^.//; s/.\$//" | sort -u || true)
    fi
    settings || return 0
    local -a scripts=()
    for i in "${STARTS[@]}"; do f=${i%%$'\036'*}; scripts+=("$f"); done
    lines_with "(^|[^[:alnum:]_.+-])($list)([^[:alnum:]_.+-]|\$)" "${SAYS[@]}" "${scripts[@]}" || return 0
    for i in "${FOUND[@]}"; do
      [[ ${i%%$'\036'*} != "$R"/usr/lib/systemd/* && ! ${i#*$'\036'} =~ ^[[:space:]]*(#|Description=|Documentation=) ]] || continue
      for p in "${!tool[@]}"; do if [[ ${i#*$'\036'} =~ (^|[^[:alnum:]_.+-])"$p"([^[:alnum:]_.+-]|$) ]]; then author "${i%%$'\036'*}" || true; stays "${tool["$p"]}" "$WHO"; fi; done
    done
  fi
  if (( ${#so[@]} )); then
    libraries || return 0
    while read -r f; do if [[ -n $f && -n ${so["$f"]-} ]]; then stays "${so["$f"]}" 'the packages of the site'; fi; done <<<"$NEEDS"
  fi
  (( ${#PKGS[@]} )) || { WHY='Programs of this server use what Ubuntu would remove.' BYTES=0; return; }
  installed_size "${PKGS[@]}"; BYTES=$N
  # What a kernel has lies in folders of its own. Is one of them reached from elsewhere?
  if [[ -z $DOUBT ]]; then
    local -a at=()
    for i in "${PKGS[@]}"; do
      [[ $i =~ [0-9]+\.[0-9]+\.[0-9]+-[0-9]+ ]] || continue
      for f in "$R"/usr/lib/modules/"${BASH_REMATCH[0]}"* "$R"/usr/src/linux-*"${BASH_REMATCH[0]}"*; do if [[ -d $f && " ${at[*]} " != *" $f "* ]]; then at+=("$f"); fi; done
    done
    if (( ${#at[@]} )); then
      reach "${at[@]}" || return 0
      for i in "${REACH[@]}"; do
        i=${i#*$'\036'} f=${i%%$'\036'*} i=${i#*$'\036'}; i=${i%%$'\036'*}
        # Only what belongs to one of them leads from one to the other.
        for p in "${at[@]}"; do if [[ $f == link && $i == "$p"/* ]]; then continue 2; fi; done
        WHY='Something on this server still names or uses a folder of an old kernel, so it stays.'; return 0
      done
    fi
  fi
  # Exactly these and nothing else, or nothing at all. What would go with them stays, and so does what that depends on.
  local -a with=()
  for rc in 1 2 3 4 5 6 7 8; do
    (( ${#PKGS[@]} )) || { WHY='Programs of this server use what Ubuntu would remove.' BYTES=0; return; }
    me 60 apt-get -s -o Debug::NoLocking=1 remove "${PKGS[@]}" || { WHY='The package system could not say what it would remove.'; return; }
    removals; with=()
    for i in "${GONE[@]}"; do if [[ " ${PKGS[*]} " != *" $i "* ]]; then with+=("$i"); fi; done
    if (( ${#with[@]} == 0 )); then break; fi
    me 30 dpkg-query -W '-f=${Pre-Depends}, ${Depends}\n' "${with[@]}" || { WHY=$UNSEEN; return; }
    list=" ${OUT//[^a-z0-9.+-]/ } " f=''
    for i in "${PKGS[@]}"; do if [[ $list == *" ${i%%:*} "* ]]; then stays "$i"; f=yes; fi; done
    if [[ -z $f ]]; then break; fi
  done
  if (( ${#with[@]} )); then WHY='Something that is still needed would go with them, so they stay.'; PKGS=(); return; fi
  installed_size "${PKGS[@]}"; BYTES=$N
  BY=()
}
installed_size() { local l; N=0; me 30 dpkg-query -W '-f=${db:Status-Status} ${Installed-Size}\n' "$@" || true; while read -r l; do if [[ $l =~ ^installed\ ([0-9]+)$ ]]; then N=$(( N + BASH_REMATCH[1] * 1024 )); fi; done <<<"$OUT"; }
# Which libraries of the system the packages of the site load, also those that aren't loaded right now.
# Only the head of each file is read, not the file.
libraries() {
  NEEDS=''
  [[ -n $NODE ]] || { WHY=$UNSEEN; return 1; }
  limit 60
  NEEDS=$(cd -- "$APP" && timeout -k 5 "$LIMIT" "$NODE" -e '
    const fs = require("fs"), path = require("path"), all = new Set();
    const needs = (file) => {
      const fd = fs.openSync(file, "r");
      try {
        const read = (at, n) => { const b = Buffer.alloc(n); return b.subarray(0, fs.readSync(fd, b, 0, n, at)); };
        const h = read(0, 64);
        if (h.length < 64 || h.readUInt32BE(0) !== 0x7f454c46 || h[4] !== 2 || h[5] !== 1) return;
        const n = h.readUInt16LE(56), size = h.readUInt16LE(54), heads = read(Number(h.readBigUInt64LE(32)), n * size), load = [];
        let dyn;
        for (let i = 0; i < n; i++) {
          const p = heads.subarray(i * size), kind = p.readUInt32LE(0), one = { at: Number(p.readBigUInt64LE(8)), v: Number(p.readBigUInt64LE(16)), n: Number(p.readBigUInt64LE(32)) };
          if (kind === 1) load.push(one); else if (kind === 2) dyn = one;
        }
        if (!dyn) return;
        const d = read(dyn.at, Math.min(dyn.n, 65536)), want = [];
        let strings = 0, long = 0;
        for (let i = 0; i + 16 <= d.length; i += 16) { const tag = Number(d.readBigInt64LE(i)), v = Number(d.readBigUInt64LE(i + 8)); if (!tag) break; if (tag === 1) want.push(v); else if (tag === 5) strings = v; else if (tag === 10) long = v; }
        const seg = load.find((l) => strings >= l.v && strings < l.v + l.n);
        if (!want.length || !seg) return;
        const text = read(seg.at + strings - seg.v, Math.min(long, 16 * 1048576));
        for (const w of want) all.add(text.subarray(w, text.indexOf(0, w)).toString("latin1"));
      } finally { fs.closeSync(fd); }
    };
    const walk = (dir) => {
      let list; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (err) { if (err.code === "ENOENT") return; throw err; }
      for (const e of list) { const at = path.join(dir, e.name); if (e.isDirectory()) walk(at); else if (e.isFile() && (/\.(node|so)(\.[\d.]+)?$/.test(e.name) || (!e.name.includes(".") && (process.platform === "win32" || fs.statSync(at).mode & 0o111)))) needs(at); }
    };
    process.argv.slice(1).forEach(walk); console.log([...all].filter((l) => /^[\w.+-]+$/.test(l)).join("\n")); console.log("all");' node_modules python "$HOME/.local/lib" "$HOME/.local/bin" "$HOME/.cache/puppeteer" "$HOME/.cache/ms-playwright" 2>/dev/null </dev/null) || { WHY=$UNSEEN; return 1; }
  NEEDS=${NEEDS//$'\r'/}
  if [[ ${NEEDS##*$'\n'} != all ]]; then WHY=$UNSEEN; return 1; fi
}
weigh_old_packages() {
  local i f last=0 recent=0 untold=''
  local -a at=()
  VERDICT=remove SAY='Kernels from before the last updates. The one that runs and the newest one stay.'
  [[ -n $DOUBT ]] || return 0
  VERDICT=look SAY='Ubuntu itself no longer needs them, and nothing was found that uses them.'
  for i in "${PKGS[@]}"; do
    me 20 dpkg -L "$i" || continue
    # Settings and units are read by the system and by this look as well, so that says nothing.
    while IFS= read -r f; do if [[ $f != /usr/share/@(doc|man|info|locale|lintian|bug)/* && $f != @(/etc|/lib/systemd|/usr/lib/systemd)/* && -f $R$f && ! -L $R$f ]]; then at+=("$R$f"); fi; done <<<"$OUT"
  done
  if (( ${#at[@]} )); then
    for (( i = 0; i < ${#at[@]}; i += 1000 )); do
      newest_in 20 "${at[@]:i:1000}"
      if (( ${LAST:-0} > last )); then last=$LAST; fi
      if (( ${RECENT:-0} > recent )); then recent=$RECENT; fi
      untold+=$UNTOLD
    done
    LAST=${last#0} RECENT=${recent#0} UNTOLD=$untold
    if [[ -n $UNTOLD ]] || ! keeps_times "$R/usr"; then LAST=''; fi
    if lately; then date_of "$LAST"; SAY="Ubuntu itself no longer needs them, but something of them was used on $J."; fi
  fi
  if [[ $DOUBT != others ]]; then SAY=$DOUBT; fi
}
clean_old_packages() {
  local before=$BYTES i
  local -a all=("${PKGS[@]}")
  # needrestart would restart services by itself after this, those of the site too.
  root 1500 env DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1 NEEDRESTART_MODE=l APT_LISTCHANGES_FRONTEND=none apt-get -y -q remove "${all[@]}" || true
  if late; then root 600 env DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1 dpkg --configure -a || true; fi
  installed_size "${all[@]}"; GOT=$(( before > N ? before - N : 0 ))
  if (( N )); then WHY='The package system did not remove all of them.'; return 1; fi
}

# ── Crash reports ───────────────────────────────────────────────

# A file called `core` is only a dump when its head says so: there are folders and sources of that name.
# One that can't be read isn't taken for one, so that it can't is an answer.
is_core() { local w; w=$(ALSO=1 od -An -tx1 -N18 -- "$1" 2>/dev/null | tr -d ' \n') || return 1; [[ $w == 7f454c46??01*0400 || $w == 7f454c46??02*0004 ]]; }
look_crash_dumps() {
  local f b m rights=''
  local -a dirs=()
  CRASH=() NEWEST=0 BYTES=0
  for f in "$R/var/crash" "$R/var/lib/systemd/coredump"; do if [[ -d $f && ! -L $f ]]; then dirs+=("$f"); fi; done
  if (( ${#dirs[@]} )); then
    limit 20
    local -a how=(timeout -k 2 "$LIMIT")
    if has_root; then how=(sudo -n "${how[@]}"); fi
    while IFS= read -r -d '' f; do CRASH+=("$f"); done < <("${how[@]}" find "${dirs[@]}" -xdev -mindepth 1 -maxdepth 1 -type f -mmin +10 \( -path "$R/var/crash/*.crash" -o -path "$R/var/lib/systemd/coredump/core.*" \) -print0 2>/dev/null </dev/null || true)
  fi
  while IFS= read -r -d '' f; do if is_core "$f"; then CRASH+=("$f"); fi; done < <(find "$HOME" "$APP" "$APP/python" -xdev -mindepth 1 -maxdepth 1 -type f -mmin +10 \( -name core -o -name 'core.[0-9]*' \) -print0 2>/dev/null || true)
  if (( ${#CRASH[@]} == 0 )); then nothing; return; fi
  reach "${dirs[@]}" "${CRASH[@]}" || return 0
  for b in "${REACH[@]}"; do b=${b%%$'\036'*}; for m in "${!CRASH[@]}"; do if [[ ${CRASH[m]} == "$b" ]]; then unset 'CRASH[m]'; fi; done; done
  for f in "$HOME" "$APP"; do
    uses "$f" || return 0
    for b in "${USES[@]}"; do b=${b#* }; for m in "${!CRASH[@]}"; do if [[ ${CRASH[m]} == "$b" ]]; then unset 'CRASH[m]'; fi; done; done
  done
  CRASH=("${CRASH[@]}")
  if (( ${#CRASH[@]} == 0 )); then WHY='Something on this server uses or names it right now.'; return; fi
  as "$(who_can)" 20 stat -c '%b %Y %u' -- "${CRASH[@]}" || true
  while read -r b m f; do
    [[ $b =~ ^[0-9]+$ ]] || continue
    BYTES=$(( BYTES + b * 512 ))
    if (( m > NEWEST )); then NEWEST=$m; fi
    if [[ $f != "$EUID" ]]; then rights=yes; fi
  done <<<"$OUT"
  if [[ -n $rights ]]; then need || return 0; fi
}
weigh_crash_dumps() {
  LAST=$NEWEST RECENT=$NEWEST
  date_of "$LAST"
  VERDICT=remove SAY="Nothing reads them, and the last crash was on $J."
  if (( EPOCHSECONDS - LAST < 7 * DAY )); then VERDICT=look SAY="The last crash was on $J. The report may still say why."; fi
}
clean_crash_dumps() {
  local before=$BYTES f
  for f in "${CRASH[@]}"; do if [[ -f $f && ! -L $f && $(realpath -e -- "${f%/*}") == "${f%/*}" ]]; then as "$(who_can)" 60 rm -f -- "$f" || true; fi; done
  look_crash_dumps
  GOT=$(( before > BYTES ? before - BYTES : 0 ))
  if (( ${#CRASH[@]} )); then WHY='Some of them could not be deleted.'; return 1; fi
  WHY=''
}

# ── Models ──────────────────────────────────────────────────────

look_old_models() {
  local d n short p to seen why='The code of the site names them, so they stay.'
  local -a all=()
  MODELS=() NEWEST=0 BYTES=0
  for d in "$HOME/.cache/huggingface/hub"/models--* "$HOME/.cache/torch/hub/checkpoints"/* "$HOME/.cache/torch/sentence_transformers"/*; do if [[ ! -L $d && ( -d $d || -f $d ) ]]; then all+=("$d"); fi; done
  if (( ${#all[@]} == 0 )); then nothing; return; fi
  if ! keeps_times "$HOME/.cache"; then WHY='The disk does not keep when a file was read, so nobody knows which of them are used.'; BYTES=''; return; fi
  reach "$HOME/.cache" || return 0
  for d in "${all[@]}"; do
    n=${d##*/}; n=${n#models--}; n=${n//--//}; short=${n##*/}
    # The code says `org/name`, only the name, or the name without the sum behind it.
    if [[ $d == */checkpoints/* ]]; then short=${short%.*}; short=${short%-*}; fi
    (( ${#short} >= 3 )) || continue
    site_says "$(sed 's/[].[*^$()+?{}|\\]/\\&/g' <<<"$short")" || return 0
    if (( ${#FOUND[@]} )); then continue; fi
    seen=''
    for p in "${REACH[@]}"; do
      to=${p%%$'\036'*} p=${p#*$'\036'}
      # In one of them, or above: somebody has all of them mounted, or is told where they lie.
      if [[ $to/ == "$d"/* || $d == "$to"/* ]]; then p=${p%$'\036'*}; seen=$p; break; fi
    done
    if [[ -n $seen ]]; then
      holds_it "${seen%%$'\036'*}" "${seen#*$'\036'}"
      why="Something on this server uses them or names where they lie, so they stay. $J"; continue
    fi
    last_use 20 "$d"
    if [[ -z $LAST ]]; then why='When somebody last read them could not be told.'; continue; fi
    if lately; then why='Somebody read them in the last 30 days.'; continue; fi
    MODELS+=("$d")
    if ! fine old-models "$d"; then unset 'MODELS[-1]'; continue; fi
    if (( LAST > NEWEST )); then NEWEST=$LAST; fi
  done
  WHY=''
  if (( ${#MODELS[@]} == 0 )); then WHY=$why; return; fi
  size_of me "${MODELS[@]}"
}
weigh_old_models() { LAST=$NEWEST RECENT=$NEWEST UNTOLD=''; date_of "$LAST"; VERDICT=look SAY="No code of the site names them, and nobody read them since $J."; }
clean_old_models() { clean_folders old-models me; }

# ── What it comes to ────────────────────────────────────────────

readonly LATER=(docker-unused old-node old-packages crash-dumps old-models)      # `state` leaves these out: they take a while

# After `look`: VERDICT, empty when there is nothing of the kind, and SAY, the sentence for it. BY has the
# names of who uses it, LAST the newest time, AGAIN whether it comes back by itself.
weigh() {   # id
  watch
  weighed "$1"
  if ! sure && [[ $VERDICT == remove ]]; then VERDICT=look SAY=$HALF; fi
  unwatch
}
weighed() {
  local who
  VERDICT='' SAY=$WHY AGAIN=false
  case $1 in
    pip-cache) AGAIN=true SAY='Only copies of packages that are installed already. pip loads them again when it needs them.' ;;
    npm-cache) AGAIN=true SAY='Only copies of packages that are installed already. npm loads them again when it needs them.' ;;
    apt-cache) AGAIN=true SAY='Only copies of packages that are installed already. Ubuntu loads them again with the next update.' ;;
    journal) AGAIN=true SAY='Old messages of the system. The newest 200 MB stay, and new ones are always being written.' ;;
    old-logs) AGAIN=true SAY='Logs that were closed and put aside. New ones come with time.' ;;
    site-logs) AGAIN=true SAY='What the programs of the site wrote down. They go on writing at once.' ;;
    join-uploads) AGAIN=true SAY='Uploads whose joining is over for more than a day. New ones come with the next joining.' ;;
    old-snaps) AGAIN=true SAY='Versions that are switched off. The system keeps the one before again with the next update.' ;;
  esac
  if [[ -z $CAN && $WHY != "$NO_RIGHTS" ]]; then
    SAY=$WHY
    if [[ $WHY == *' could not be '* ]]; then BY=(); fi      # nobody has been seen using it
    if (( ${#BY[@]} )); then VERDICT=keep; return; fi
    if [[ $BYTES == 0 && $WHY != *' is used.' ]]; then return; fi
    VERDICT=look
    # What the looks of care.sh say about somebody who uses it: the name stands at the beginning. Somebody
    # whose settings aren't read may use it, and may not.
    if [[ $WHY != *' could not be '* && $WHY != *' not read here'* && $WHY =~ (\ right\ now\.|,\ so\ it\ stays\.|\ is\ used\.)$ ]]; then
      VERDICT=keep
      who=${WHY%% *}
      case $WHY in
        'A container '*) by 'a container' ;;
        'A program of PM2 '*) by 'a program of PM2' ;;
        'The package system '*) by 'the package system' ;;
        'A line of cron '*) by cron ;;
        'A line in '*|'A file in '*|/*' names it,'*) by 'a file of settings' ;;
        'A '*|'Another '*|'Something '*|'Somebody '*|'The '*|'Videos '*|'Every '*|'It '*|'Its '*|/*) ;;
        *) if [[ $who =~ ^[A-Za-z0-9][A-Za-z0-9@._:+-]*$ ]]; then by "$who"; fi ;;
      esac
    fi
    return
  fi
  if [[ $AGAIN == true ]]; then
    VERDICT=fine
    case $1 in
      pip-cache|npm-cache|join-uploads) local -a ONLY=(); if [[ $1 == join-uploads ]]; then THERE=("$APP/data/combine-uploads") ONLY=("${old_uploads[@]}"); else there "$1" || true; fi; if (( ${#THERE[@]} )); then last_use 20 "${THERE[@]}"; fi
        ;;
    esac
    return
  fi
  if [[ -z $CAN ]]; then VERDICT=look SAY='Nothing was found that uses it, but without administrator rights that cannot be told for sure.'; return; fi
  "weigh_${1//-/_}"
}
iso() { if [[ -n $1 ]]; then day "$1"; else J=null; fi; }

# Scripts and settings are read by this look itself, so of them only the time of writing says something.
readonly READ_HERE=(\( -name '*.sh' -o -name '*.py' -o -name '*.js' -o -name '*.mjs' -o -name '*compose*' -o -name 'Dockerfile*' -o -name '.env*' -o -name '.n*'
  -o -name .bashrc -o -name .bash_aliases -o -name .profile -o -name .zshrc -o -name '*.service' -o -name '*.conf' -o -name '*.yml' -o -name '*.yaml' -o -name '*.json' -o -path '*/bin/*' \))
# When was something in this one thing read or written? Into RECENT. One that is too large to look at may go all the same,
# and on a disk that keeps no time of reading only what was written counts.
last_of() {   # path
  RECENT='' UNTOLD=''
  [[ -n $SINCE ]] || return 0
  local p
  limit 60
  local -a how=(timeout -k 2 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  p=$("${how[@]}" find "$1" -xdev -ignore_readdir_race -type f \( "${READ_HERE[@]}" -printf '%T@ %T@\n' -o -printf '%A@ %T@\n' \) 2>/dev/null </dev/null | newest_of) || true
  if [[ ${p#* } =~ ^[1-9][0-9]*$ ]]; then RECENT=${p#* }; fi
}
# The same for each thing of the home folder. One way through all of it, and only a whole one counts.
home_times() {
  local rc=0 t n i said=''
  local -A newest=()
  TIMES=''
  keeps_times "$HOME" || return 0
  limit 60
  local -a how=(timeout -k 2 "$LIMIT")
  if has_root; then how=(sudo -n "${how[@]}"); fi
  said=$("${how[@]}" find "$HOME" -xdev -ignore_readdir_race \( -path "$APP" -o -path "$HOME/snap" -o -path "$HOME/.*" \) -prune -o -type f \( "${READ_HERE[@]}" -printf '%T@ %T@ %P\n' -o -printf '%A@ %T@ %P\n' \) 2>/dev/null </dev/null | awk '
    $1 ~ /^[0-9]+\.[0-9]+$/ && $2 ~ /^[0-9]+\.[0-9]+$/ { n = $0; sub(/^[^ ]+ [^ ]+ /, "", n); sub(/\/.*/, "", n); a = $1 > $2 ? $1 : $2; if (a > m[n]) m[n] = a }
    END { for (n in m) printf "%d %s\n", m[n], n }') || rc=$?
  if (( rc )); then return 0; fi
  while read -r t n; do if [[ -n $n ]]; then newest["$n"]=$t; fi; done <<<"$said"
  things home
  for i in "${THINGS[@]}"; do
    thing "$i"
    [[ -n ${newest["$TITLE"]-} ]] || continue
    key_of "$NODE_:$TITLE"; iso "${newest["$TITLE"]}"
    TIMES+="${TIMES:+,}{\"key\":\"$KEY\",\"lastUsedAt\":$J}"
  done
}

# One thing. In a process of its own, so that a fault in here costs one answer and not all of them.
advice_of() {   # id
  local out='' used='' n bytes
  afresh
  look "$1"
  # `state` leaves the size of large caches to the page.
  if [[ -n $CAN && -z $BYTES ]] && there "$1"; then size_of me "${THERE[@]}"; fi
  bytes=$BYTES
  weigh "$1"
  # Half a look is no look.
  if [[ $VERDICT == remove ]] && (( SECONDS >= MOST )); then VERDICT=look SAY='There was no time to look everywhere, so this is not certain.'; fi
  or_null "$WHY"
  out="{\"id\":\"$1\",\"bytes\":${bytes:-null},\"can\":$([[ -n $CAN ]] && printf true || printf false),\"why\":$J,\"advice\":"
  if [[ -z $VERDICT ]]; then printf '%snull}' "$out"; return; fi
  for n in "${BY[@]}"; do js "$n"; used+="${used:+,}$J"; done
  js "$SAY"; out+="{\"verdict\":\"$VERDICT\",\"why\":$J,\"usedBy\":[$used],"
  iso "$LAST"; printf '%s"lastUsedAt":%s,"regrows":%s}}' "$out" "$J" "$AGAIN"
}
# Everything there is to say, as JSON, and only one at a time: whoever comes second is sent away.
advice() {
  local i out='' said rights=own no='It could not be looked at.'
  has flock && exec 7<"$APP/scripts/care-unused.sh" && flock -n 7 || return 75
  MOST=150 SECONDS=0
  runtime
  if has_root; then rights=all; fi
  # Most of the things ask the settings of the server, and these don't change within a minute. A job looks anew each time.
  watch
  scan
  if gather && sure; then said=yes; else said=''; fi
  unwatch
  SETTLED=$said WHY=''
  for i in "${IDS[@]}"; do
    said=$(advice_of "$i") || said=''
    [[ $said == "{\"id\":\"$i\","*'}' ]] || said="{\"id\":\"$i\",\"bytes\":null,\"can\":false,\"why\":\"$no\",\"advice\":{\"verdict\":\"look\",\"why\":\"$no\",\"usedBy\":[],\"lastUsedAt\":null,\"regrows\":false}}"
    out+="${out:+,}$said"
  done
  TIMES=''
  said=$(home_times && printf '%s' "$TIMES") || said=''
  printf '{"rights":"%s","items":[%s],"home":[%s]}\n' "$rights" "$out" "$said"
}
