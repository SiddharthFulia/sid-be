#!/bin/bash
# The locked room in which programs of visitors run, and the compilers in it. What the room is: services/judge/room/README.md
#
#   bash scripts/judge-setup.sh plan [set]        what would come, how large it is and what is missing here. Changes nothing
#   bash scripts/judge-setup.sh install [set]     puts it there. Sets: small, all, or names of single tools (see plan). May be stopped
#                                                 at any time and started again: it goes on where it was
#   bash scripts/judge-setup.sh check             tries every wall and every language once more
#   bash scripts/judge-setup.sh look              opens one room and says everything gVisor says when it does not open
#   bash scripts/judge-setup.sh renew             the newest gVisor, signed by its makers; kept only when every wall still holds
#   bash scripts/judge-setup.sh switch on         lets "clock" renew. Off after the setup, and only the owner of the server turns it on
#   bash scripts/judge-setup.sh clock             for a clock, once a day: renews when the switch is on, else it does nothing
#   bash scripts/judge-setup.sh state             one line of JSON: what is there, how old gVisor is, the last look and the last renewals
#   bash scripts/judge-setup.sh undo              takes everything away again, and only that
#
# Everything lies in one folder: /opt/sid-judge when sudo works without a password (then the room gets a user of its own), else ~/.sid-judge.
# sudo is used for that one folder, three unit files of systemd and nothing else. No package is installed, no other service is touched.
# Every file comes from its official maker, its checksum stands below, and a file that differs is thrown away.
set -euo pipefail
shopt -s inherit_errexit
export LC_ALL=C
umask 022

# tool | sets | what it is | MB on the disk | address | checksum | MB to load
TOOLS='
base|small all|the system inside the room (Ubuntu 26.04)|105|https://cdimage.ubuntu.com/ubuntu-base/releases/26.04/release/ubuntu-base-26.04-base-arm64.tar.gz|sha256:b2b46a37324ea1954e93f293fe6d7c2241daf2fc298c4022e6e4caceeed74cab|30
gvisor|small all|gVisor, the first wall|75|https://storage.googleapis.com/gvisor/releases/release/20261221/aarch64/gvisor.tar.bz2|sha512:f8c2cb8dfd305162577ea301d88d0b3d8f393eb19ea9e6f849b4bf6a43fd9c101e2ea6e47f5cbb857c9f6550c905fe5c11d815cd14ce7ce88a59327e2e8ea9a6|79
gcc15|small all|C and C++: GCC 15.2|640|ubuntu|see below|66
gcc13|all|C and C++: GCC 13.4|150|ubuntu|see below|45
gcc11|all|C and C++: GCC 11.5|134|ubuntu|see below|43
jdk21|small all|Java 21.0.13|220|https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_aarch64_linux_hotspot_21.0.13.1_2.tar.gz|sha256:8c72816a6b308842d5ed1f13e5826b69c567da4784f7238d7e800efa71fe54b1|206
jdk25|all|Java 25.0.5|220|https://github.com/adoptium/temurin25-binaries/releases/download/jdk-25.0.5.1%2B2/OpenJDK25U-jdk_aarch64_linux_hotspot_25.0.5.1_2.tar.gz|sha256:c37879e0d08eeb1baa69fcbb7758cd455b7b1c0ceab1e2a136ccb1713c530984|140
jdk17|all|Java 17.0.21|200|https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jdk_aarch64_linux_hotspot_17.0.21.1_2.tar.gz|sha256:1d808f4b558e9de63d8ba3ead21ffc8b9de204894eff3c19d52c1480aa17cc58|192
jdk11|all|Java 11.0.33|200|https://github.com/adoptium/temurin11-binaries/releases/download/jdk-11.0.33.1%2B1/OpenJDK11U-jdk_aarch64_linux_hotspot_11.0.33.1_1.tar.gz|sha256:275b8e9f4c8892d6cbe1a2009e39124d46f8a22944c9b5722c81edd327947692|193
jdk8|all|Java 8u514|150|https://github.com/adoptium/temurin8-binaries/releases/download/jdk8u514-b01/OpenJDK8U-jdk_aarch64_linux_hotspot_8u514b01.tar.gz|sha256:41e3284f630ba8d3543e7f7395ae433406bedff926c23ce70a97373aa8930f92|103
py314|small all|Python 3.14.11|90|https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.14.11%2B20261215-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz|sha256:0d5e1d3b73331d78d11d2d8653f20fb6efb1ac2fac62845cd7fdd87dc2da2758|28
py315|all|Python 3.15.3|90|https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.15.3%2B20261215-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz|sha256:f3cc37a6c2bc9e6e7b1dbae6c4b831a9c40721e06030b8421d0dc1669057e46d|30
py313|all|Python 3.13.18|90|https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.13.18%2B20261215-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz|sha256:6ba18019c976442543df14609e3c8d32943a85dff417900cea3fc9290a61748d|27
py312|all|Python 3.12.16|90|https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.12.16%2B20261215-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz|sha256:377068f63325422b75679c9c1b3f9a73d5630ea545b289cfe4bc6b969dfd1c20|27
py311|all|Python 3.11.18|90|https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.11.18%2B20261215-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz|sha256:d7724ebe89a9e37ebd1e973f618c691dc434dd588994b41847215689a2e3bba0|29
py310|all|Python 3.10.22|85|https://github.com/astral-sh/python-build-standalone/releases/download/20261001/cpython-3.10.22%2B20261001-aarch64-unknown-linux-gnu-install_only_stripped.tar.gz|sha256:b25ea453d60a51c381417ed0fbf87fd393c346eb1ab3a138cdfbb86be2a4d8fe|30
pypy312|all|PyPy 8.1.1 for Python 3.12|180|https://downloads.python.org/pypy/pypy3.12-v8.1.1-aarch64.tar.gz|sha256:f1841c126cc6c55eac52832c59c54afd62960f8672fc7a25b872ee1756fdf5d7|37
node24|small all|Node.js 24.24.0|120|https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-arm64.tar.xz|sha256:1d72b6c0f94bed300f455af7a57c373b1b899cf6768c51176b336a200db5de31|31
node26|all|Node.js 26.15.1|125|https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-arm64.tar.xz|sha256:47740c479c839dec174bfffccda8207540211c4d33031759fa168472f2fa6420|34
node22|all|Node.js 22.24.0|115|https://nodejs.org/dist/v22.24.0/node-v22.24.0-linux-arm64.tar.xz|sha256:2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152|30
node20|all|Node.js 20.20.2|95|https://nodejs.org/dist/v20.20.2/node-v20.20.2-linux-arm64.tar.xz|sha256:73093db209e4e9e09dd7d15a47aeaab1b74833830df03efa5f942a1122c5fa71|25
ts71|small all|TypeScript 7.1.2|30|https://registry.npmjs.org/@typescript/typescript-linux-arm64/-/typescript-linux-arm64-7.1.2.tgz|sha512:cead246047890b6dc37e01aa87c9aec4e2440213716d6a6c1e98f3d6249ec7bb0eee65f9b4666c2cf9881903bb22424f41834bc524115f8147a6f1f4f78b93d7|10
ts59|all|TypeScript 5.9.3|12|https://registry.npmjs.org/typescript/-/typescript-5.9.3.tgz|sha512:8e5d6f6733c38a72ebf5e52ddc9feded5e8580d130f508ef04f772b33f4a7d00c3e357d0ac2d98e2f290762694a454f86d795bd511e12e9a7cc2d9ba3394e04b|5
tstypes|small all|what TypeScript has to know of Node.js|3|https://registry.npmjs.org/@types/node/-/node-24.19.5.tgz|sha512:79cfeb159a805198bf102ed42e50b3fb93c0d4b855c8946e2a8b0d5b1230c6a993065dacdc7acd7c778fc496e83cacf38cf9783cea12a756f46d2cab8f3dac45|1
rust|small all|Rust 1.101.0|420|https://static.rust-lang.org/dist/2026-12-24/rustc-1.101.0-aarch64-unknown-linux-gnu.tar.xz|sha256:accc191a7172350b5e14938f3469e56eabd61be07633546dbd7d8191d226a16a|102
go127|all|Go 1.27.5|330|https://go.dev/dl/go1.27.5.linux-arm64.tar.gz|sha256:6646f0fca41f88090aef3ebbfc2b93a80b33c329f16f8a140302809eea0ebbdb|67
go126|all|Go 1.26.12|320|https://go.dev/dl/go1.26.12.linux-arm64.tar.gz|sha256:f9d17b1a3568a74cf5ff519f43de64dd6b90460fb0fc875324b3df8aba991428|64
dotnet10|all|C# 14 on .NET 10.0.16|150|https://builds.dotnet.microsoft.com/dotnet/Sdk/10.0.405/dotnet-sdk-10.0.405-linux-arm64.tar.gz|sha512:edd11c67120c01ca567547f5eaf018fbff6dad7f3bf09b2528b81f4e52c99aec931be3a486552578b988937ef3fabf7a097e9d9fdc91473c79503ae3cee8d7bb|235
kotlin|all|Kotlin 2.5.0|130|https://github.com/JetBrains/kotlin/releases/download/v2.5.0/kotlin-compiler-2.5.0.zip|sha256:eed3e0c994d7588d27f74e80c5623a97118006d78ed2c5bb756af97903815a27|92
'
# second files of a tool
RUST_STD='https://static.rust-lang.org/dist/2026-12-24/rust-std-1.101.0-aarch64-unknown-linux-gnu.tar.xz|sha256:dab6c2ead08407a4c2ab2b28939811caa30d52d5119ef514f38cbef621748926'
UNDICI='https://registry.npmjs.org/undici-types/-/undici-types-7.24.6.tgz|sha512:591356fac2608f9381378ff42691c5aadab38696e75741ae07e3a8cc0f6008bedaf7ddd2994fb5241642ccb37162c6cc7c87832fe953b29843e6337937e9f4ce'
BWRAP='http://ports.ubuntu.com/ubuntu-ports/pool/main/b/bubblewrap/bubblewrap_0.6.1-1ubuntu0.3_arm64.deb|sha256:143781bb6daaefa4eb7f587db87bbc512b6903d7f5e8afd20fe6ed146c02d69e'
GVISOR_KEY='https://gvisor.dev/archive.key|sha256:757d2ebdf00cdc5661f88443e2bea848d3e2ded0780cbcd2d811be05e0c1d5dd'

# C and C++ as Ubuntu 26.04 packs them: tool, package, sha256, size. They are only unpacked into the room, never installed.
PORTS=http://ports.ubuntu.com/ubuntu-ports
DEBS='
gcc15 pool/main/b/binutils/binutils_2.46-3ubuntu2_arm64.deb 1b5105f405c42b7e336a16f450bb30f3f589ffe28faf55db84a9dc9a4aeeee1b 227974
gcc15 pool/main/b/binutils/binutils-aarch64-linux-gnu_2.46-3ubuntu2_arm64.deb 26ff0ce39c131c35432e07cf62120ca784c6d08f881c40d0b0cd7196c06a705a 1012368
gcc15 pool/main/b/binutils/libsframe3_2.46-3ubuntu2_arm64.deb 8f423b964f7f77946eca229256ebaef5e260546f5b458a1438ee2ab86e6ac689 21544
gcc15 pool/main/j/jansson/libjansson4_2.14-2build4_arm64.deb ac36a808bb47c2f21337c131b5ae2510ced2efdcfe8a471073d335f4e9ad5098 34572
gcc15 pool/main/b/binutils/libctf0_2.46-3ubuntu2_arm64.deb 07fc52f17e42cb4006c16981e006e14afc5d0fba016946b271bafcc8a51820e0 101188
gcc15 pool/main/b/binutils/libbinutils_2.46-3ubuntu2_arm64.deb 292c5ba71f96e31ebdda5b82f445d85a0aea3ae71cdf52b8d4730eb7cb89dcdc 812154
gcc15 pool/main/b/binutils/binutils-common_2.46-3ubuntu2_arm64.deb 18e619412ee478765b370ae73bda3ef54dd0aaa1028953f804b082368e3b0cd4 221614
gcc15 pool/main/b/binutils/libctf-nobfd0_2.46-3ubuntu2_arm64.deb e1c8d7aea62a809c06c57f692d126ae161835b5ab4923c271c26d29d8f954b48 104076
gcc15 pool/main/g/gcc-15/cpp-15-aarch64-linux-gnu_15.2.0-16ubuntu1_arm64.deb 57e316dfd840b2483a7e9db8af05f240712afa0f15f2d0f3a4426723c11646a7 11723684
gcc15 pool/main/m/mpfr4/libmpfr6_4.2.2-3_arm64.deb cfe352c39da9744f0c06666a788d6a6f624e97cc279d84a18c2f7f9f9b72f6bc 344796
gcc15 pool/main/g/gmp/libgmp10_6.3.0+dfsg-5ubuntu2_arm64.deb d7e393a6f350c62c4ca009a61e176824d2b97ceab211797eacde06d98eeb6749 258028
gcc15 pool/main/m/mpclib3/libmpc3_1.3.1-3_arm64.deb 514b0bd679855353b1b72cba66f3fe880e53ce40ebbd98b7f04d812b79a07358 55684
gcc15 pool/main/i/isl/libisl23_0.27-1build1_arm64.deb 7330868538614d28d452624846a30c8f253322b32de3630a4674dd7852fa5aa4 675662
gcc15 pool/main/g/gcc-15/gcc-15-aarch64-linux-gnu_15.2.0-16ubuntu1_arm64.deb e3483ce05b22e201393a40a8cea4414144dc73f45ca902dcc026123f76312d6a 23124142
gcc15 pool/main/g/gcc-15/libgcc-15-dev_15.2.0-16ubuntu1_arm64.deb d088c97ff459ab243eb369666dfc43b92f278556e45d72c2def4d7657d728fe4 2600202
gcc15 pool/main/g/gcc-16/libatomic1_16-20260322-1ubuntu1_arm64.deb b9b2c94062924229201e25b694536119b153146abb8f464e31afa9e422d07d22 11116
gcc15 pool/main/g/gcc-16/libgomp1_16-20260322-1ubuntu1_arm64.deb a9d1fc09eebccb7049b408ef51362ad6c44d0421570d47410af072b52d14481e 153930
gcc15 pool/main/g/gcc-15/g++-15_15.2.0-16ubuntu1_arm64.deb 80ce785d7c6cfc9a4801e53e8d9b476cc0920333ed3fe3df2617b058650e6f91 26746
gcc15 pool/main/g/gcc-15/g++-15-aarch64-linux-gnu_15.2.0-16ubuntu1_arm64.deb f119b847153c7d2b096e4e2130bec64e0361154350289eefb37292a5b20596d4 13198884
gcc15 pool/main/g/gcc-15/libstdc++-15-dev_15.2.0-16ubuntu1_arm64.deb f3a53cb1834a15fda5b509332a0f473ca4f1f0dd9a04da355c939df449914f9b 2871808
gcc15 pool/main/g/glibc/libc6-dev_2.43-2ubuntu2_arm64.deb 26060610ffbcb3e7260d113e659dbedfe0bacd5dd116affa3bde72431184d328 1844200
gcc15 pool/main/l/linux/linux-libc-dev_7.0.0-14.14_arm64.deb e86f6bbf7bebdc1958241b546ca9467c35fc29f57c01d4f0336c1908ca21f2fe 1521622
gcc13 pool/universe/g/gcc-13/gcc-13_13.4.0-10ubuntu1_arm64.deb be0952037303566b2573c246f56f97cd42ebeee59258b085475276bb4ebe12da 510338
gcc13 pool/universe/g/gcc-13/cpp-13-aarch64-linux-gnu_13.4.0-10ubuntu1_arm64.deb 5244efcbc8c84d08cf23e95c40adbd73ca023de953f55a0af0d102186e3fe048 9536964
gcc13 pool/universe/g/gcc-13/gcc-13-aarch64-linux-gnu_13.4.0-10ubuntu1_arm64.deb a017c6b0bdf1443c16d92fa48f4283dcd22595bb1974253e808316dbe61f5432 18659872
gcc13 pool/universe/g/gcc-13/libgcc-13-dev_13.4.0-10ubuntu1_arm64.deb e75b4f8591ae750683675008380059228cde23722600366472788e1c0190fd92 2449280
gcc13 pool/universe/g/gcc-13/g++-13_13.4.0-10ubuntu1_arm64.deb 17095ac1d51968157a6866c50bdb1c30a8a23bf19a2d1b0e215ee8e8eee5e290 20392
gcc13 pool/universe/g/gcc-13/g++-13-aarch64-linux-gnu_13.4.0-10ubuntu1_arm64.deb c980dbd06cc7375bdbace81e3fa98e6983777e50d9b605ee3c1a8fd6b06a1658 10866698
gcc13 pool/universe/g/gcc-13/libstdc++-13-dev_13.4.0-10ubuntu1_arm64.deb eac3402ddb302cad09bca14e030103aead9441e1d214688904a0f74fdc28b9d2 2748212
gcc11 pool/universe/g/gcc-11/gcc-11_11.5.0-11ubuntu2_arm64.deb 6f6b8d6bf7268f23faf18199fda018c6a5f44cc695ef2a288977d79dce9e6035 19227608
gcc11 pool/universe/g/gcc-11/libgcc-11-dev_11.5.0-11ubuntu2_arm64.deb f5cf1fc9ab00d260a557f7667df8dfe8f127e7ec846bc5186a5c7324c1636d49 1117386
gcc11 pool/universe/g/gcc-11/cpp-11_11.5.0-11ubuntu2_arm64.deb 515624c3f0728a66a88116cb91432685dbd468fb7962e116ee878325e1795f3a 9590976
gcc11 pool/universe/g/gcc-11/g++-11_11.5.0-11ubuntu2_arm64.deb 7251c443c131ea54397fe905c6c564924032d1b93c34feb71bdbbaa076eb1885 11005514
gcc11 pool/universe/g/gcc-11/libstdc++-11-dev_11.5.0-11ubuntu2_arm64.deb d278ef1878a418369337be9e0fbbfa152c1c6d60258204179bc75e3ff6e6a912 2375158
'

# ── what this machine is ────────────────────────────────────────────────────

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
ME=$(id -un)
say() { printf '%s\n' "$*"; }
stop() { printf 'STOP: %s\n' "$*" >&2; exit "${CODE:-1}"; }

if [ -n "${JUDGE_MODE:-}" ]; then MODE=$JUDGE_MODE
elif [ -e /opt/sid-judge/mode ]; then MODE=system
elif [ -e "$HOME/.sid-judge/mode" ]; then MODE=user
elif sudo -n true 2>/dev/null; then MODE=system
else MODE=user; fi
case $MODE in
  system) J=/opt/sid-judge; UNITS=/etc/systemd/system; SOCKET=/run/sid-judge.sock; ctl() { sudo -n systemctl "$@"; } ;;
  user) J=$HOME/.sid-judge; UNITS=$HOME/.config/systemd/user; SOCKET=/run/user/$(id -u)/sid-judge.sock
        export XDG_RUNTIME_DIR=/run/user/$(id -u) DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/$(id -u)/bus
        ctl() { systemctl --user "$@"; } ;;
  *) stop 'JUDGE_MODE is system or user' ;;
esac

field() { printf '%s\n' "$TOOLS" | awk -F'|' -v t="$1" -v n="$2" '$1==t {print $n}'; }
names() { printf '%s\n' "$TOOLS" | awk -F'|' 'NF>5 {print $1}'; }
in_set() { # the tools of a set, or the single ones that were named, with what they need themselves
  local t want; want=" $* $(cat "$J/want" 2>/dev/null || true) "
  for t in $(names); do
    if [[ $want == *' all '* ]] || { [[ $want == *' small '* ]] && [[ " $(field "$t" 2) " == *' small '* ]]; } || [[ $want == *" $t "* ]] \
      || [[ $t =~ ^(base|gvisor|gcc15)$ ]] || { [[ $t == jdk21 ]] && [[ $want == *' kotlin '* ]]; } || { [[ $t =~ ^(node24|tstypes)$ ]] && [[ $want =~ \ ts[57] ]]; }; then echo "$t"; fi
  done
}
done_with() { [ -e "$J/done/$1" ] && [ "$(cat "$J/done/$1")" = "$(mark "$1")" ]; }
mark() { { field "$1" 6; [[ $1 == gcc* ]] && printf '%s\n' "$DEBS" | grep "^$1 " && declare -f gcc header; declare -f "make_$1" 2>/dev/null || true; } | sha256sum | cut -c1-16; }

missing_here() { # one line for everything that is missing; nothing when all is well
  [ "$(uname -s)" = Linux ] || { echo 'This is no Linux.'; return; }
  [ "$(uname -m)" = aarch64 ] || echo "The list holds programs for arm64 (aarch64), this machine is $(uname -m)."
  local v; v=$(uname -r | cut -d. -f1,2)
  [ "$(printf '5.14\n%s\n' "$v" | sort -V | head -1)" = 5.14 ] || echo "The kernel is $v, the room needs 5.14 or newer."
  [ "$(stat -fc %T /sys/fs/cgroup 2>/dev/null)" = cgroup2fs ] || echo 'The system has no cgroups of the second version.'
  [ "$(sysctl -n user.max_user_namespaces 2>/dev/null || echo 0)" -gt 0 ] && [ "$(sysctl -n kernel.unprivileged_userns_clone 2>/dev/null || echo 1)" = 1 ] \
    && [ "$(sysctl -n kernel.apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0)" = 0 ] || echo 'The system does not let a plain user make namespaces.'
  for v in python3 curl tar xz bzip2 dpkg-deb systemctl flock sha256sum sha512sum base64 gpgv node; do command -v "$v" >/dev/null || echo "The program $v is missing."; done
}
lasting() { # without sudo the service belongs to the user, and the services of a user need a word from the system to run without a login
  [ "$MODE" = user ] || return 0
  if [ ! -e "/var/lib/systemd/linger/$ME" ]; then loginctl enable-linger "$ME" 2>/dev/null && touch "$J/lingers" || CODE=3 stop "Services of this user do not run without a login, and it may not change that itself. Once, over SSH: sudo loginctl enable-linger \$USER"; fi
  local i; for i in 1 2 3 4 5 6 7 8 9 10; do [ -S "/run/user/$(id -u)/systemd/private" ] && return 0; sleep 1; done
  CODE=3 stop 'The services of this user do not start.'
}

room_mb() { df -Pm "$1" | awk 'NR==2 {print $4}'; }
where() { local d=$J; while [ ! -d "$d" ]; do d=$(dirname "$d"); done; echo "$d"; }

calls() { # ms that 100,000 tiny system calls take here, outside of any room
  python3 -I -S -c 'import os, time
def t(f):
    a = time.process_time()
    for _ in range(100000): f()
    return time.process_time() - a
print("%.1f" % (1000 * max(0, min(t(os.getppid) for _ in range(5)) - min(t(b"".isdigit) for _ in range(5)))))' 2>/dev/null || echo 0
}
computer() { # what this machine is. Two of the same speed can differ by four in everything that goes through the kernel, and a room does that a lot
  [ "$(uname -s)" = Linux ] || return 0
  local p v=/sys/devices/system/cpu/vulnerabilities x y; p=$(awk -F': *' '/^CPU part/ {print $2; exit}' /proc/cpuinfo)
  case $p in 0xd0c) p="$p (Neoverse N1)" ;; 0xd49) p="$p (Neoverse N2)" ;; 0xd40) p="$p (Neoverse V1)" ;; 0xd4f) p="$p (Neoverse V2)" ;; esac
  say "This computer: $(nproc) cores, processor part ${p:-unknown}, kernel $(uname -r), large pages: $(sed -n 's/.*\[\(.*\)\].*/\1/p' /sys/kernel/mm/transparent_hugepage/enabled 2>/dev/null)"
  for x in meltdown spectre_v2 spec_store_bypass; do say "  $x: $(cat "$v/$x" 2>/dev/null || echo unknown)"; done
  y=$(sed -n 's/.*"speed":{[^}]*"calls":\([0-9.]*\).*/\1/p' "$J/installed.json" 2>/dev/null || true)
  say "  100,000 tiny system calls: $(calls) ms, and in a room: $([ -n "$y" ] && echo "$y ms" || echo "the setup will measure it")"
}

plan() {
  local t sum=0 most=0 mb load left; left=$(room_mb "$(where)")
  [ "$MODE" = system ] && say 'With sudo: the room gets a user of its own.' || say 'Without sudo: the room runs under the user of the server, locked in by namespaces.'
  for t in $(in_set "$@"); do
    mb=$(field "$t" 4); load=$(field "$t" 7)
    if done_with "$t"; then say "  there     $t  $(field "$t" 3)  $(du -sm "$J/lang/$t" 2>/dev/null | cut -f1) MB"; continue; fi
    say "  to come   $t  $(field "$t" 3)  $mb MB, $load MB to load"; sum=$((sum + mb)); [ "$load" -gt "$most" ] && most=$load
  done
  [ "$MODE" = system ] || [ -e "/var/lib/systemd/linger/$ME" ] || say "  Services of this user do not run without a login yet. The setup tries to change that; if the system says no, it needs once, over SSH: sudo loginctl enable-linger \$USER"
  NEED=$((sum + most * 3)); say "Together $sum MB more, free are $left MB."
  ROOM_LEFT=$((left - NEED))
}

# ── loading and unpacking ───────────────────────────────────────────────────

fetch() { # address checksum -> path of the checked file. Goes on with a half one
  local url=$1 kind=${2%%:*} sum=${2#*:} f; f=$J/load/$(printf '%s' "$1" | sha256sum | cut -c1-12)-$(basename "${1%%\?*}" | tr -c 'A-Za-z0-9._\n-' _)
  if [ -e "$f" ] && printf '%s  %s\n' "$sum" "$f" | "${kind}sum" -c --status; then echo "$f"; return; fi
  local i; for i in 1 2 3 4; do
    if curl -fsSL --retry 3 --connect-timeout 20 --speed-limit 2000 --speed-time 60 -C - -o "$f.part" "$url"; then break; fi
    [ "$i" = 3 ] && rm -f "$f.part"; [ "$i" = 4 ] && stop "could not be loaded: $url"; sleep $((i * 3))
  done
  printf '%s  %s\n' "$sum" "$f.part" | "${kind}sum" -c --status || { rm -f "$f.part"; stop "the checksum differs, thrown away: $url"; }
  mv "$f.part" "$f"; echo "$f"
}
of_maker() { fetch "$(field "$1" 5)" "$(field "$1" 6)"; }

# A look from inside: the base as the system, all tools, no network, nothing else of this server. For what has to be prepared once.
inside() { nice -n 19 "$(bw)" --unshare-all --die-with-parent --new-session --clearenv --setenv PATH /usr/bin:/bin --setenv HOME /tmp --ro-bind "$J/base" / --proc /proc --dev /dev \
  --tmpfs /tmp --bind "$J/lang" /lang --bind "$J/work" /box --chdir /box "$@"; }
bw() { [ -x /usr/bin/bwrap ] && echo /usr/bin/bwrap || echo "$J/bin/bwrap"; }

make_base() {
  local f; f=$(of_maker base); rm -rf "$J/base" "$J/base.new"; mkdir -p "$J/base.new" "$J/lang"
  tar -C "$J/base.new" --exclude='dev/*' --no-same-owner --no-same-permissions -xzf "$f"
  rm -rf "$J/base.new"/{var/cache,var/lib/apt,usr/share/doc,usr/share/man,usr/share/locale,etc/apt}
  mkdir -p "$J/base.new"/{room,lang,box,proc,sys,dev,tmp}; find "$J/base.new" -perm /6000 -exec chmod ug-s {} +
  mv "$J/base.new" "$J/base"; rm -f "$J"/done/gcc*
  get_bwrap
}
get_bwrap() { # the one of the system when it has one; else the package of Ubuntu, only unpacked: the newest that apt knows of and has checked, or the one of the list
  [ ! -x /usr/bin/bwrap ] || return 0
  local d=$J/load/bwrap f; rm -rf "$d"; mkdir -p "$d"
  (cd "$d" && apt-get download -qq bubblewrap > /dev/null 2>&1) || true
  f=$(ls "$d"/bubblewrap_*.deb 2>/dev/null | head -1 || true); [ -n "$f" ] || f=$(fetch "${BWRAP%%|*}" "${BWRAP#*|}")
  dpkg-deb -x "$f" "$d/x"; cp "$d/x/usr/bin/bwrap" "$J/bin/bwrap.new"; mv "$J/bin/bwrap.new" "$J/bin/bwrap"; rm -rf "$d"
}
make_gvisor() {
  local f v=20261221 have; have=$(cat "$J/gvisor/version" 2>/dev/null || echo 0)
  if [ "$have" != 0 ] && [ "$(printf '%s\n%s\n' "$v" "$have" | sort -V | tail -1)" = "$have" ]; then return; fi      # a renewal was faster than this list
  f=$(of_maker gvisor); rm -rf "$J/gvisor.new"; mkdir -p "$J/gvisor.new"; tar -C "$J/gvisor.new" --no-same-owner -xjf "$f"
  slim_gvisor; echo "$v" > "$J/gvisor.new/version"; rm -rf "$J/gvisor"; mv "$J/gvisor.new" "$J/gvisor"; touch -d "$v" "$J/looked"
}
slim_gvisor() { rm -f "$J/gvisor.new/containerd-shim-runsc-v1" "$J/gvisor.new"/gvisor-bin/{checkpointgofer,runsc-metric-server,runsc-netgofer}; }

gcc() { # unpacks the packages of one version into the base
  local t path sum size f
  while read -r t path sum size; do
    [ "$t" = "$1" ] || continue
    f=$(fetch "$PORTS/$path" "sha256:$sum"); dpkg-deb -x "$f" "$J/base"; rm -f "$f"
  done <<< "$DEBS"
  local v=${1#gcc}; rm -rf "$J/base/usr/share"/{doc,man,lintian,locale,bug}
  find "$J/base/usr/lib" "$J/base/usr/libexec" -path "*/aarch64-linux-gnu/$v/*" \( -name 'lto1' -o -name 'lto-wrapper' -o -name 'g++-mapper-server' -o -name 'lib[alt]san*' -o -name 'libhwasan*' -o -name 'libubsan*' \) -delete
  rm -f "$J/base/usr/bin/aarch64-linux-gnu-lto-dump-$v" "$J/base/usr/bin/lto-dump-$v"
}
# Nearly every program begins with the one header of everything, and reading it is most of the time of compiling. It is prepared once for
# the three newest standards of the usual GCC. Each takes 130 to 180 MB, so the others read it every time.
# The flags have to be those of languages.js, else the compiler passes over it without a word; the proof at the end measures the time.
header() { # gcc, its words for a division by zero, standards
  local v=$1 zero=$2 at h std; shift 2; rm -rf "$J/work"; mkdir -p "$J/work"
  h=$(cd "$J/base" && find usr/include -path "*/c++/$v/bits/stdc++.h" -type f | head -1); [ -n "$h" ] || stop "GCC $v has no header of everything."
  mkdir -p "$J/base/$h.gch"; at=$SECONDS
  for std in "$@"; do
    inside "/usr/bin/aarch64-linux-gnu-g++-$v" "-std=gnu++$std" -O2 -w -DONLINE_JUDGE -fsanitize=integer-divide-by-zero "$zero" -x c++-header "/$h" -o /box/h.gch
    mv "$J/work/h.gch" "$J/base/$h.gch/gnu++$std.gch"
  done
  say "        the header of everything for $# standards: $(du -sm "$J/base/$h.gch" | cut -f1) MB, $((SECONDS - at)) s"
}
make_gcc15() { gcc gcc15; header 15 -fsanitize-trap=integer-divide-by-zero 23 20 17; }
make_gcc13() { gcc gcc13; }
make_gcc11() { gcc gcc11; }

unpack() { # tool, folders to cut off, more words for tar -> lang/<tool>.new
  local t=$1 cut=$2 f; shift 2; f=$(of_maker "$t"); rm -rf "$J/lang/$t.new"; mkdir -p "$J/lang/$t.new"
  tar -C "$J/lang/$t.new" --strip-components="$cut" --no-same-owner --no-same-permissions -xf "$f" "$@"
}
ready() { rm -rf "${J:?}/lang/$1"; mv "$J/lang/$1.new" "$J/lang/$1"; }

jdk() {
  unpack "$1" 1 --exclude='*/jmods' --exclude='*/src.zip' --exclude='*/demo' --exclude='*/sample' --exclude='*/man' --exclude='*/libjfx*'; ready "$1"
  local v=${1#jdk} b=/lang/$1/bin
  printf 'import java.util.*;\npublic class Main { public static void main(String[] a) { Scanner s = new Scanner(System.in); Map<String, List<Integer>> m = new TreeMap<>(); m.computeIfAbsent("a", k -> new ArrayList<>()).add(1); StringBuilder o = new StringBuilder(); m.forEach((k, x) -> o.append(k).append(x.stream().mapToInt(i -> i).sum())); System.out.println(o); } }\n' > "$J/work/Main.java"
  if [ "$v" -ge 17 ]; then
    inside "$b/javac" -J-XX:+UseSerialGC -J-XX:TieredStopAtLevel=1 -J-Xmx512m "-J-XX:ArchiveClassesAtExit=/lang/$1/javac.jsa" -encoding UTF-8 -nowarn -proc:none -d /box Main.java > "$J/work/log" 2>&1 || { cat "$J/work/log"; stop "Java $v does not run here"; }
  else inside "$b/java" -XX:+UseSerialGC -Xshare:dump > "$J/work/log" 2>&1 || true; fi
}
make_jdk8() { jdk jdk8; }; make_jdk11() { jdk jdk11; }; make_jdk17() { jdk jdk17; }; make_jdk21() { jdk jdk21; }; make_jdk25() { jdk jdk25; }

py() {
  unpack "$1" 1; local d=$J/lang/$1.new v; v=$(basename "$(ls -d "$d"/lib/python3.*)")
  rm -rf "$d"/share "$d"/include "$d"/lib/{itcl*,tcl*,tk*,thread*,pkgconfig,libtcl*,libtk*} "$d/lib/$v"/{test,idlelib,ensurepip,tkinter,turtledemo,lib2to3,site-packages/*,config-*}
  ready "$1"; inside "/lang/$1/bin/$v" -m compileall -q -j 0 "/lang/$1/lib/$v" || true
}
make_py310() { py py310; }; make_py311() { py py311; }; make_py312() { py py312; }; make_py313() { py py313; }; make_py314() { py py314; }; make_py315() { py py315; }
make_pypy312() {
  unpack pypy312 1; rm -rf "$J/lang/pypy312.new"/{include,lib/pypy3.12/{test,idlelib,ensurepip,tkinter,turtledemo,lib2to3,site-packages/*}}; ready pypy312
  inside /lang/pypy312/bin/pypy3 -m compileall -q /lang/pypy312/lib/pypy3.12 || true
}
node_js() { unpack "$1" 1 --wildcards '*/bin/node'; ready "$1"; }
make_node20() { node_js node20; }; make_node22() { node_js node22; }; make_node24() { node_js node24; }; make_node26() { node_js node26; }
make_ts71() { unpack ts71 1; ready ts71; }
make_ts59() { unpack ts59 1 --exclude='*/lib/typescript.js' --exclude='*/lib/tsserver*' --exclude='*/lib/??' --exclude='*/lib/??-??'; ready ts59; }
make_tstypes() {
  local d=$J/lang/tstypes.new f; rm -rf "$d"; mkdir -p "$d/node_modules/@types/node" "$d/node_modules/undici-types"
  f=$(of_maker tstypes); tar -C "$d/node_modules/@types/node" --strip-components=1 -xzf "$f"; f=$(fetch "${UNDICI%%|*}" "${UNDICI#*|}"); tar -C "$d/node_modules/undici-types" --strip-components=1 -xzf "$f"; ready tstypes
}
make_rust() {
  unpack rust 2 --exclude='*/share' --exclude='*/rustdoc' --exclude='*/rust-gdb*' --exclude='*/rust-lldb' --exclude='*/libexec' --exclude='*/rustlib/*/bin' --exclude='*.md'
  local f; f=$(fetch "${RUST_STD%%|*}" "${RUST_STD#*|}"); tar -C "$J/lang/rust.new" --strip-components=2 --no-same-owner -xf "$f" --wildcards '*/lib/rustlib/*'; ready rust
}
go_lang() {
  unpack "$1" 1 --exclude='*/testdata' --anchored --exclude='go/test' --exclude='go/doc' --exclude='go/api' --exclude='go/misc'; ready "$1"
  inside --setenv GOROOT "/lang/$1" --setenv CGO_ENABLED 0 --setenv GODEBUG installgoroot=all --setenv GOCACHE /tmp/cache --setenv GOFLAGS -trimpath "/lang/$1/bin/go" install std > "$J/work/log" 2>&1 || { cat "$J/work/log"; stop "$1 does not build its library"; }
  (cd "$J/lang/$1/pkg/linux_arm64" && find . -name '*.a' | sed -E "s#^\./(.*)\.a\$#packagefile \1=/lang/$1/pkg/linux_arm64/\1.a#") > "$J/lang/$1/importcfg"
  [ "$(wc -l < "$J/lang/$1/importcfg")" -gt 100 ] || stop "$1 has no library"
  rm -rf "$J/lang/$1"/{src,lib,bin} "$J/lang/$1/pkg/include"; find "$J/lang/$1/pkg/tool/linux_arm64" -type f ! -name compile ! -name link -delete
}
make_go126() { go_lang go126; }; make_go127() { go_lang go127; }
make_dotnet10() {
  unpack dotnet10 1 --wildcards './dotnet' './host/*' './shared/Microsoft.NETCore.App/*' './packs/Microsoft.NETCore.App.Ref/*/ref/*' './sdk/*/Roslyn/bincore/*'
  local d=$J/lang/dotnet10.new v; v=$(ls "$d/shared/Microsoft.NETCore.App"); mv "$d"/sdk/*/Roslyn/bincore "$d/csc"; rm -rf "$d/sdk" "$d"/csc/{??,??-*}; find "$d/packs" -name '*.xml' -delete
  { printf -- '-nologo\n-noconfig\n-nostdlib+\n-optimize+\n-debug-\n-warn:0\n-target:exe\n-unsafe+\n-utf8output\n-shared-\n'; (cd "$d" && find packs -name '*.dll' | sed 's#^#-r:/lang/dotnet10/#'); echo /lang/dotnet10/Usings.cs; } | grep -v '^-shared-' > "$d/judge.rsp"
  printf 'global using System;\nglobal using System.Collections.Generic;\nglobal using System.IO;\nglobal using System.Linq;\nglobal using System.Text;\nglobal using System.Threading;\nglobal using System.Threading.Tasks;\n' > "$d/Usings.cs"
  printf '{"runtimeOptions":{"tfm":"net10.0","framework":{"name":"Microsoft.NETCore.App","version":"%s"}}}\n' "$v" > "$d/Main.runtimeconfig.json"; ready dotnet10
}
make_kotlin() {
  local f d=$J/lang/kotlin.new; f=$(of_maker kotlin); rm -rf "$d" "$J/work/k"; mkdir -p "$d/lib" "$J/work/k"; python3 -I -m zipfile -e "$f" "$J/work/k"
  local n; for n in kotlin-compiler kotlin-stdlib kotlin-script-runtime kotlin-reflect kotlinx-coroutines-core-jvm trove4j annotations-13.0; do [ ! -e "$J/work/k/kotlinc/lib/$n.jar" ] || cp "$J/work/k/kotlinc/lib/$n.jar" "$d/lib/"; done
  cp "$J/work/k/kotlinc/build.txt" "$d/"; rm -rf "$J/work/k"; ready kotlin
  printf 'fun main() { val n = readLine()!!.trim().toInt(); val m = mutableMapOf<Int, MutableList<String>>(); for (i in 0..n) m.getOrPut(i %% 3) { mutableListOf() }.add("$i"); println(m.entries.sortedBy { it.key }.joinToString { "${it.key}:${it.value.size}" }) }\n' > "$J/work/Main.kt"
  local l=/lang/kotlin/lib cp=; for n in kotlin-compiler kotlin-stdlib kotlin-script-runtime kotlin-reflect kotlinx-coroutines-core-jvm trove4j annotations-13.0; do cp=$cp:$l/$n.jar; done
  inside /lang/jdk21/bin/java -Xmx768m -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:ArchiveClassesAtExit=/lang/kotlin/kotlinc.jsa -cp "${cp#:}" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -kotlin-home /lang/kotlin -no-reflect -nowarn -jvm-target 21 -d /box Main.kt > "$J/work/log" 2>&1 || { tail -20 "$J/work/log"; stop 'Kotlin does not run here'; }
}

# ── the room itself ─────────────────────────────────────────────────────────

room() {
  say 'The room: its first process, its warden and the service'
  rm -rf "$J/work"; mkdir -p "$J/work" "$J/room" "$J/bin"
  cp "$HERE/services/judge/room/inner.c" "$J/work/"; inside /usr/bin/aarch64-linux-gnu-gcc-15 -O2 -Wall -static -s -o inner inner.c; mv "$J/work/inner" "$J/room/inner"
  local f; for f in services/judge/room/warden.py services/judge/room/inner.c scripts/judge-setup.sh; do cp "$HERE/$f" "$J/bin/.new"; mv "$J/bin/.new" "$J/bin/${f##*/}"; done
  local own set='' as=()
  if [ "$MODE" = system ]; then as=(sudo -n); set="SocketUser=$ME"
    own='DynamicUser=yes
User=sj-%i
ProtectHome=yes
PrivateNetwork=yes
IPAddressDeny=any
PrivateTmp=yes
ProtectSystem=strict
ProtectClock=yes
ProtectKernelModules=yes
InaccessiblePaths=-/root -/var/lib -/var/log -/var/www -/srv -/mnt -/media -/etc/ssh -/etc/letsencrypt -/etc/nginx'
  else own="PrivateUsers=yes
PrivateNetwork=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=tmpfs
BindReadOnlyPaths=$J"; fi
  mkdir -p "$J/units"
  cat > "$J/units/sid-judge.socket" <<U
[Unit]
Description=Door of the room for programs of visitors
[Socket]
ListenStream=$SOCKET
SocketMode=0600
$set
Accept=yes
MaxConnections=8
RemoveOnStop=yes
[Install]
WantedBy=sockets.target
U
  # All rooms together: a fifth of what the other services may have when both want the processor, and never more than this much memory.
  # When no room is open it is stopped, and with that systemd sweeps: a room that ended in an odd moment can leave an empty group, and they would add up.
  cat > "$J/units/sidjudge.slice" <<U
[Unit]
Description=All rooms for programs of visitors together
StopWhenUnneeded=yes
[Slice]
CPUWeight=20
IOWeight=20
MemoryMax=3500M
MemorySwapMax=0
TasksMax=2500
U
  cat > "$J/units/sid-judge@.service" <<U
[Unit]
Description=A room for one program of a visitor
CollectMode=inactive-or-failed
[Service]
Slice=sidjudge.slice
ExecStart=/usr/bin/python3 -I -S -B $J/bin/warden.py
StandardInput=socket
StandardOutput=socket
StandardError=journal
Delegate=yes
OOMPolicy=continue
KillMode=control-group
KillSignal=SIGKILL
TimeoutStopSec=5
RuntimeMaxSec=900
MemoryMax=1800M
MemorySwapMax=0
TasksMax=800
LimitCORE=0
LimitNOFILE=4096
LimitMSGQUEUE=0
KeyringMode=private
OOMScoreAdjust=1000
Nice=10
NoNewPrivileges=yes
RestrictRealtime=yes
RestrictSUIDSGID=yes
RestrictAddressFamilies=AF_UNIX AF_NETLINK
LockPersonality=yes
CapabilityBoundingSet=
PrivateDevices=yes
ProtectHostname=yes
ProtectKernelLogs=yes
ProtectKernelTunables=yes
ProtectProc=invisible
UMask=0077
SystemCallArchitectures=native
SystemCallFilter=~@clock @cpu-emulation @keyring @module @obsolete @raw-io @reboot @swap bpf perf_event_open userfaultfd io_uring_setup io_uring_enter io_uring_register open_by_handle_at kexec_load kexec_file_load acct quotactl lookup_dcookie
SystemCallErrorNumber=EPERM
$own
U
  "${as[@]}" mkdir -p "$UNITS"; "${as[@]}" cp "$J"/units/* "$UNITS/"
  ctl daemon-reload; ctl enable --quiet sid-judge.socket; ctl restart sid-judge.socket
}

alone() { exec 9> "$J/lock"; flock -n 9 || CODE=5 stop 'The setup is running already.'; }
# Is the room older than the code beside this setup? A new release of the server doesn't touch what is installed.
behind() {
  local f; for f in services/judge/room/warden.py services/judge/room/inner.c; do cmp -s "$HERE/$f" "$J/bin/${f##*/}" || { echo true; return; }; done
  cmp -s <(sed -n '/^room() {/,/^}/p' "$HERE/scripts/judge-setup.sh") <(sed -n '/^room() {/,/^}/p' "$J/bin/judge-setup.sh") && echo false || echo true
}
not_measuring() { # a file for the measurements on GitHub: with it the room takes other ways to read files
  [ ! -e "$J/measure" ] || stop 'The room is set to measuring. That is for tests only, so the setup does not finish. Take the file "measure" out of its folder.'
}
prove() { # every wall and every language, by the server's own code; writes installed.json
  JUDGE_CALLS=$(calls) JUDGE_HOME=$J JUDGE_SOCKET=$SOCKET JUDGE_KIND=$MODE node "$HERE/services/judge/room/prove.mjs" "$@"
}

install() {
  local m; m=$(missing_here); [ -z "$m" ] || { printf '%s\n' "$m"; CODE=3 stop 'Something is missing here, nothing was changed.'; }
  plan "$@"; [ "$ROOM_LEFT" -ge "${JUDGE_KEEP_FREE:-2000}" ] || CODE=4 stop "That leaves only $ROOM_LEFT MB free on the disk, 2000 MB have to stay free. Nothing was changed."
  if [ ! -d "$J" ]; then
    if [ "$MODE" = system ]; then sudo -n mkdir -p "$J"; sudo -n chown "$ME:" "$J"; else mkdir -p "$J"; fi
  fi
  mkdir -p "$J"/{done,load,lang,bin,work}; echo "$MODE" > "$J/mode"
  alone
  not_measuring; lasting; half_renewed
  [ -e "$J/installed.json" ] || not_ready 'The compilers are being put in place. That takes some minutes.'
  local t list n=0 all at ready; ready=$(grep -o '"ready":true' "$J/installed.json" || true); list=$(in_set "$@"); all=$(wc -w <<< "$list"); tr '\n' ' ' <<< "$list" > "$J/want"
  for t in $list; do
    n=$((n + 1)); done_with "$t" && { say "[$n/$all] $(field "$t" 3): there already"; continue; }
    # A language more is only added. What every room stands on is exchanged: no program runs until all of it is tried again.
    case $t in base | gcc* | gvisor) not_ready 'The room is being renewed. If that takes longer than some minutes, the setup has to run once more.'; [ -z "$ready" ] || { drained; ready=; } ;; esac
    say "[$n/$all] $(field "$t" 3): $(field "$t" 7) MB to load"; at=$SECONDS; rm -rf "$J/work"; mkdir -p "$J/work"
    "make_$t"; mark "$t" > "$J/done/$t"; rm -rf "${J:?}"/load/*
    say "        in place after $((SECONDS - at)) s, $(du -sm "$([[ $t =~ ^(base|gcc|gvisor) ]] && echo "$J/$([ "$t" = gvisor ] && echo gvisor || echo base)" || echo "$J/lang/$t")" | cut -f1) MB"
  done
  room; rm -rf "$J/work" "$J/load"; mkdir -p "$J/load" "$J/work"; not_measuring
  say 'Every wall and every language is tried'; prove
  say "gVisor $(cat "$J/gvisor/version") is in use. The button \"renew\" looks for a newer one; nothing does that by itself."
  say "Done. $(du -sm "$J" | cut -f1) MB in all, $(room_mb "$J") MB stay free."
}

drained() { # rooms that are open get some seconds to end, then they are ended: none of them may meet what is exchanged now
  local i; sleep 2.5      # so long the judge may still believe the note from before
  for i in {1..20}; do [ -n "$(ctl list-units --plain --no-legend --state=active 'sid-judge@*' 2>/dev/null)" ] || return 0; sleep 1; done
  ctl stop 'sid-judge@*' || true
}
not_ready() { printf '{"version":1,"ready":false,"why":"%s"}\n' "$1" > "$J/installed.new"; mv "$J/installed.new" "$J/installed.json"; }
half_renewed() { # a renewal that was cut off, or one that did not hold: the old one comes back, with what was known about it
  rm -rf "$J/gvisor.gone"
  [ ! -d "$J/gvisor.old" ] || { rm -rf "$J/gvisor"; mv "$J/gvisor.old" "$J/gvisor"; }
  [ ! -e "$J/installed.was" ] || mv "$J/installed.was" "$J/installed.json"
}
# One line for each renewal. end: renewed · back (not every wall held, the old one is in use again) · failed (not loaded, or not as its makers signed it)
renewed() { printf '{"at":"%s","from":"%s","to":"%s","end":"%s"}\n' "$(date -u +%FT%TZ)" "$FROM" "$TO" "$1" >> "$J/renewals.jsonl"; trap - EXIT; }

renew() {
  [ -e "$J/done/gvisor" ] || stop 'The room is not set up yet.'
  alone
  not_measuring; half_renewed; FROM=$(cat "$J/gvisor/version"); TO=; trap 'half_renewed; renewed failed' EXIT
  local at=https://storage.googleapis.com/gvisor/releases d=$J/load/renew v have sum; have=$(cat "$J/gvisor/version"); rm -rf "$d"; mkdir -p "$d"; cd "$d"
  get_bwrap
  local key; key=$(fetch "${GVISOR_KEY%%|*}" "${GVISOR_KEY#*|}"); awk '/^-----END/ {p=0} p && !/^=/ {print} /^$/ {p=1}' "$key" | base64 -d > key.gpg
  curl -fsSL -o InRelease "$at/dists/release/InRelease"; gpgv -q --keyring "$d/key.gpg" -o Release InRelease 2> gpg.log || { cat gpg.log; stop 'The list is not signed by the makers of gVisor.'; }
  [ $(($(date +%s) - $(date -d "$(sed -n 's/^Date: //p' Release)" +%s))) -lt $((30 * 86400)) ] || stop 'The list of gVisor is older than 30 days. That is not the newest one, whoever sent it.'
  curl -fsSL -o Packages "$at/dists/release/main/binary-arm64/Packages"
  sum=$(awk '/^SHA256:/ {p=1; next} /^[^ ]/ {p=0} p && $3=="main/binary-arm64/Packages" {print $1}' Release); printf '%s  Packages\n' "$sum" | sha256sum -c --status || stop 'The list of gVisor differs from its signature.'
  v=$(awk '/^Version:/ {print $2}' Packages)
  [ "$(printf '%s\n%s\n' "$have" "$v" | sort -V | tail -1)" != "$have" ] || { say "gVisor $have is the newest."; touch "$J/looked"; trap - EXIT; cd /; rm -rf "$d"; return; }
  TO=$v; say "gVisor $v is there, $have is in use."; curl -fsSL -o runsc.deb "$at/$(awk '/^Filename:/ {print $2}' Packages)"
  printf '%s  runsc.deb\n' "$(awk '/^SHA256:/ {print $2}' Packages)" | sha256sum -c --status || stop 'The file differs from the signed list.'
  rm -rf x "$J/gvisor.new"; dpkg-deb -x runsc.deb x; mkdir "$J/gvisor.new"; cp -r "$(dirname "$(find x -name runsc -type f | head -1)")"/. "$J/gvisor.new/"; slim_gvisor; echo "$v" > "$J/gvisor.new/version"
  # Until the new one is proven nothing runs in it, also when this ends in the middle: the next start of the setup brings the old one back.
  cp "$J/installed.json" "$J/installed.was"; not_ready 'The room is being renewed. That takes a minute. If it takes longer, the setup has to run once more.'
  drained
  mv "$J/gvisor" "$J/gvisor.old"; mv "$J/gvisor.new" "$J/gvisor"; cd /; rm -rf "$d"
  if prove quick; then mv "$J/gvisor.old" "$J/gvisor.gone"; rm -rf "$J/gvisor.gone" "$J/installed.was"; touch "$J/looked"; renewed renewed; say "gVisor $v is in use."
  else half_renewed; renewed back; prove quick || true; stop "With gVisor $v not every wall held. $have stays."; fi
}

undo() {
  [[ $J == /opt/sid-judge || $J == "$HOME/.sid-judge" ]] && [ -n "$HOME" ] || stop 'This is not the folder of the room.'
  if [ -d "$J" ]; then alone; fi
  local lingers=''; [ ! -e "$J/lingers" ] || lingers=1
  # First the door, then every room that is still open, then the files.
  ctl disable --now --quiet sid-judge.socket 2>/dev/null || true; ctl stop 'sid-judge@*' sidjudge.slice 2>/dev/null || true
  local as=(); [ "$MODE" = system ] && as=(sudo -n); "${as[@]}" rm -f "$UNITS/sid-judge.socket" "$UNITS/sid-judge@.service" "$UNITS/sidjudge.slice"; ctl daemon-reload || true; ctl reset-failed 'sid-judge*' 2>/dev/null || true
  [ "$MODE" = system ] || rmdir --ignore-fail-on-non-empty "$UNITS" 2>/dev/null || true
  [ -d "$J" ] && [ ! -L "$J" ] && "${as[@]}" rm -rf --one-file-system "$J"; [ -z "$lingers" ] || loginctl disable-linger "$ME" 2>/dev/null || true      # last: with it the services of this user end, and systemd no longer answers
  say 'The room and its compilers are gone. Nothing else was touched.'
}

# Only words that are known here: nothing else is ever taken.
verb=${1:-help}; [ $# = 0 ] || shift
if [ "$verb" = switch ]; then
  [ -e "$J/done/gvisor" ] || stop 'The room is not set up yet.'
  case ${1:-} in
    on) touch "$J/daily"; say 'The clock may renew gVisor from now on.' ;;
    off) rm -f "$J/daily"; say 'The clock no longer renews. Without a renewal for 90 days no program runs any more.' ;;
    *) stop 'on or off' ;;
  esac
  exit 0
fi
for word in "$@"; do [[ " small all $(names | tr '\n' ' ')" == *" $word "* ]] || stop 'That is no set and no tool of this setup.'; done
case $verb in
  plan) m=$(missing_here); [ -z "$m" ] || printf 'Missing: %s\n' "$m"; computer; plan "${@:-small}" ;;
  install) install "${@:-small}" ;;
  check) [ -e "$J/done/gvisor" ] || stop 'The room is not set up yet.'; alone; not_measuring; half_renewed; prove ;;
  look) prove look ;;
  renew) renew ;;
  clock) if [ -e "$J/daily" ]; then renew; else say 'Renewing by the clock is switched off.'; fi ;;
  state) if [ -e "$J/installed.json" ]; then
      days() { echo $((($(date +%s) - $1) / 86400)); }
      printf '%s,"gvisorDays":%s,"looked":%s,"lookedDays":%s,"daily":%s,"behind":%s,"renewals":[%s]}\n' "$(sed 's/}$//' "$J/installed.json")" \
        "$([ -e "$J/gvisor/version" ] && days "$(date -d "$(cut -c1-8 "$J/gvisor/version")" +%s)" || echo null)" \
        "$([ -e "$J/looked" ] && date -u -r "$J/looked" +'"%FT%TZ"' || echo null)" "$([ -e "$J/looked" ] && days "$(stat -c %Y "$J/looked")" || echo null)" \
        "$([ -e "$J/daily" ] && echo true || echo false)" "$(behind)" "$(tail -n 20 "$J/renewals.jsonl" 2>/dev/null | paste -sd, || true)"
    else echo '{"ready":false,"why":"The room is not set up yet."}'; fi ;;
  undo) undo ;;
  *) sed -n '2,17p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' ;;
esac
