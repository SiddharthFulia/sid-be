#!/usr/bin/env bash
# A made-up Ollama, laid out as its own installer does it: a program, a user of its own, files, a unit.
# The program only listens. machine.sh runs this, and clean.mjs a second time after it was removed.
#   bash ollama.sh [home of the user]
set -euo pipefail
[ "${GITHUB_ACTIONS:-}" = true ] && [ "$(id -u)" = 0 ] || exit 1
home=${1:-/usr/share/ollama}; H=/home/ubuntu
systemctl stop ollama 2>/dev/null || true

cat > /tmp/made-up.c <<'END'
#include <arpa/inet.h>
#include <poll.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>
static const char says[] = "HTTP/1.1 200 OK\r\nContent-Length: 17\r\n\r\nOllama is running";
int main(void) {
  int s = socket(AF_INET, SOCK_STREAM, 0), on = 1;
  struct sockaddr_in a = { .sin_family = AF_INET, .sin_port = htons(11434) };
  inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
  setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
  if (bind(s, (struct sockaddr *)&a, sizeof a) || listen(s, 8)) return 1;
  for (;;) {                                   /* keeps a caller until the caller goes, or asks to be let go */
    int c = accept(s, 0, 0); if (c < 0) continue;
    if (fork() == 0) { char b[2048]; ssize_t n; while ((n = read(c, b, sizeof b - 1)) > 0) { b[n] = 0; if (write(c, says, sizeof says - 1) < 0 || strstr(b, "onnection: close")) break; } _exit(0); }
    close(c);
  }
}
END
gcc -O1 -o /tmp/made-up /tmp/made-up.c 2>/dev/null
install -m 755 /tmp/made-up /usr/local/bin/ollama; rm -f /tmp/made-up /tmp/made-up.c
mkdir -p /usr/local/lib/ollama/cuda; head -c 20000000 /dev/urandom > /usr/local/lib/ollama/cuda/lib.so
id ollama >/dev/null 2>&1 || useradd -r -s /bin/false -U -m -d /usr/share/ollama ollama
usermod -aG ollama ubuntu; usermod -d "$home" ollama
mkdir -p /usr/share/ollama/.ollama/models/blobs; head -c 30000000 /dev/urandom > /usr/share/ollama/.ollama/models/blobs/sha256-made-up
ln -sfn "$H/precious" /usr/share/ollama/.ollama/way-out
chown -R ollama:ollama /usr/share/ollama; chmod 750 /usr/share/ollama
mkdir -p "$H/.ollama"; echo key > "$H/.ollama/id_ed25519"; echo words > "$H/.ollama/history"; chown -R ubuntu:ubuntu "$H/.ollama"
cat > /etc/systemd/system/ollama.service <<'END'
[Unit]
Description=Ollama Service
After=network-online.target

[Service]
ExecStart=/usr/local/bin/ollama serve
User=ollama
Group=ollama
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
END
mkdir -p /etc/systemd/system/ollama.service.d; printf '[Service]\nEnvironment="OLLAMA_HOST=127.0.0.1"\n' > /etc/systemd/system/ollama.service.d/override.conf
systemctl daemon-reload; systemctl enable -q ollama; systemctl restart ollama; sleep 1; systemctl is-active ollama
