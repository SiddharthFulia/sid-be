#!/bin/bash
# The rooms to compare, into the folder $1. Checksums are those of the makers.
set -euo pipefail
H=$1; mkdir -p "$H"/{root,state,bundles,load}; cd "$H/load"
curl -fsSLo gvisor.tar.zstd https://storage.googleapis.com/gvisor/releases/release/20261221/aarch64/gvisor.tar.zstd
echo "1712f1847819f1d8c921110570d8b444f6e1e87f50637d16156eb925220f31929b14e5fd7664878c493e9a8d351e65b7d3708052d343d14ab1c05f5c5d987fea  gvisor.tar.zstd" | sha512sum -c -
mkdir -p gv; tar -C gv --zstd -xf gvisor.tar.zstd
mv gv/runsc gv/gvisor-bin "$H/"; rm -rf gv
curl -fsSLo base.tar.gz https://cdimage.ubuntu.com/ubuntu-base/releases/26.04/release/ubuntu-base-26.04.1-base-arm64.tar.gz
echo "5a1906794ced63a71a8119c3f211ef5f0bbe0a243001b4bbd41fdf80c5b219fd  base.tar.gz" | sha256sum -c -
tar -C "$H/root" --exclude='dev/*' -xzf base.tar.gz; mkdir -p "$H/root/w"; du -sh "$H/root"
apt-get download bubblewrap; dpkg-deb -x bubblewrap_*.deb bw; cp bw/usr/bin/bwrap "$H/bwrap"; ls -la bubblewrap_*.deb
gcc -O2 -static -o "$H/root/w/work" "$2/work.c"
ls -la "$H" "$H/gvisor-bin"
