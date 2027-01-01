#!/bin/bash
# What an Ubuntu 22.04 on arm64 allows, for a user with sudo and for one without. Reads, changes nothing but its own helpers.
say() { echo; echo "== $*"; }
say machine; uname -a; . /etc/os-release; echo "$PRETTY_NAME"; echo "page $(getconf PAGESIZE)  cores $(nproc)"; free -m | head -2; df -h / | tail -1
lscpu | grep -E 'Model name|MHz|L2|L3' || true
say kernel switches
for k in kernel.unprivileged_userns_clone kernel.apparmor_restrict_unprivileged_userns user.max_user_namespaces kernel.yama.ptrace_scope vm.overcommit_memory vm.swappiness kernel.randomize_va_space; do printf '%s = ' "$k"; sysctl -n "$k" 2>/dev/null || echo 'not there'; done
cat /sys/kernel/security/lsm 2>/dev/null; echo; cat /sys/kernel/mm/transparent_hugepage/enabled /sys/kernel/mm/transparent_hugepage/shmem_enabled 2>/dev/null
say cgroups; stat -fc %T /sys/fs/cgroup; cat /sys/fs/cgroup/cgroup.controllers; cat /proc/self/cgroup; ls /sys/fs/cgroup/system.slice | grep -E 'memory|cpu|pids|kill' | tr '\n' ' '
say programs; systemctl --version | head -1; for p in bwrap newuidmap gcc python3 perl node dpkg-deb xz zstd curl unzip jq flock prlimit setpriv; do printf '%s: ' "$p"; command -v "$p" || echo no; done
id; sudo -n true && echo 'sudo without a password: yes'; cat /etc/subuid
say 'a user without sudo'
sudo useradd -m -s /bin/bash plain 2>/dev/null || true
U=$(id -u plain); id plain; grep plain /etc/subuid || echo 'no subuid'
as() { sudo -u plain env -i HOME=/home/plain USER=plain PATH=/usr/bin:/bin XDG_RUNTIME_DIR="/run/user/$U" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$U/bus" "$@"; }
echo -n 'before: '; ls -d "/run/user/$U" 2>&1
echo -n 'linger for itself: '; as loginctl enable-linger 2>&1 && echo ok
sleep 2; echo -n 'after: '; ls -d "/run/user/$U" 2>&1
if [ ! -d "/run/user/$U" ]; then echo 'linger by root instead'; sudo loginctl enable-linger plain; sleep 2; ls -d "/run/user/$U"; fi
as systemctl --user is-system-running
as cat "/sys/fs/cgroup/user.slice/user-$U.slice/user@$U.service/cgroup.controllers"
echo 'a service of its own:'; time as systemd-run --user --quiet --pipe --wait -p Delegate=yes -p MemoryMax=200M -p TasksMax=50 -p CPUWeight=10 bash -c 'cat /proc/self/cgroup; C=/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup); ls -ld $C; cat $C/cgroup.controllers $C/memory.max $C/pids.max; ls $C | tr "\n" " "; head -2 $C/cpu.stat; mkdir $C/in && echo made a group below; echo $$ > $C/in/cgroup.procs && echo moved; echo "+memory +pids" > $C/cgroup.subtree_control && cat $C/in/memory.max'
echo 'hardening in a service of a plain user:'
for p in PrivateNetwork=yes ProtectHome=yes ProtectSystem=strict PrivateUsers=yes NoNewPrivileges=yes 'RestrictAddressFamilies=AF_UNIX' 'SystemCallFilter=~@mount' 'InaccessiblePaths=/etc'; do printf '%s alone: ' "$p"; as systemd-run --user --quiet --pipe --wait -p "$p" true 2>&1 | tail -1; echo "code ${PIPESTATUS[0]}"; done
echo 'together with PrivateUsers:'; as systemd-run --user --quiet --pipe --wait -p PrivateUsers=yes -p PrivateNetwork=yes -p ProtectHome=yes -p ProtectSystem=strict bash -c 'ls /home 2>&1 | head -3; ls /home/plain 2>&1 | head -2; cat /proc/net/dev | tail -n +3; unshare -Ur id -u' 2>&1
echo 'twenty starts of an empty service:'; time (for i in $(seq 20); do as systemd-run --user --quiet --pipe --wait true; done)
say 'a service of the system, with a user that exists only as long as it runs'
time sudo systemd-run --quiet --pipe --wait -p DynamicUser=yes -p PrivateNetwork=yes -p ProtectHome=yes -p Delegate=yes -p MemoryMax=200M bash -c 'id; cat /proc/self/cgroup; unshare -Ur id -u; ls /home 2>&1 | head -2'
