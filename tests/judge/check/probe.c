// Stands where gVisor stands, to look at the second wall alone: what the service and bubblewrap leave to a program when nothing else is there.
// It only looks. Started by outer.test.mjs, one line for each thing it tried.
//   probe walls <address> <port> <file> …    probe memory    probe processes
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <stddef.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <sys/un.h>
#include <unistd.h>

static const char *reach(int s, struct sockaddr *a, socklen_t n) {
  if (s < 0) return "refused";
  if (!connect(s, a, n)) return "open";
  if (errno != EINPROGRESS) return "refused";
  struct pollfd p = { s, POLLOUT, 0 }; int e = 1; socklen_t l = sizeof e;
  if (poll(&p, 1, 2000) == 1 && !getsockopt(s, SOL_SOCKET, SO_ERROR, &e, &l) && !e) return "open";
  return "waits";
}
static const char *tcp(const char *to, int port) {
  struct sockaddr_in a = { .sin_family = AF_INET, .sin_port = htons(port) }; inet_pton(AF_INET, to, &a.sin_addr);
  return reach(socket(AF_INET, SOCK_STREAM | SOCK_NONBLOCK, 0), (struct sockaddr *)&a, sizeof a);
}

static void walls(char **more) {
  const char *own = more[0]; int port = atoi(more[1]);
  printf("internet=%s\nserver=%s\n", tcp("1.1.1.1", 443), tcp(own, port));
  struct sockaddr_un u = { .sun_family = AF_UNIX }; const char *name = "judge-check"; memcpy(u.sun_path + 1, name, strlen(name));
  printf("abstract=%s\n", reach(socket(AF_UNIX, SOCK_STREAM | SOCK_NONBLOCK, 0), (struct sockaddr *)&u, offsetof(struct sockaddr_un, sun_path) + 1 + strlen(name)));
  for (char **f = more + 2; *f && strncmp(*f, "--", 2); f++) printf("file=%s\n", access(*f, F_OK) ? "not there" : *f);
  const char *ro[] = { "/base", "/lang", "/gvisor", "/room" };
  for (int i = 0; i < 4; i++) { char p[64]; snprintf(p, sizeof p, "%s/tried", ro[i]); int fd = open(p, O_WRONLY | O_CREAT, 0600); printf("write %s=%s\n", ro[i], fd >= 0 ? "written" : errno == EROFS ? "read only" : strerror(errno)); if (fd >= 0) unlink(p); }
  int n = 0; DIR *d = opendir("/proc"); for (struct dirent *e; d && (e = readdir(d));) n += *e->d_name >= '0' && *e->d_name <= '9'; printf("processes=%d\n", n);
  char row[300]; FILE *s = fopen("/proc/self/status", "r"); while (s && fgets(row, sizeof row, s)) if (!strncmp(row, "NoNewPrivs:\t", 12) || !strncmp(row, "Seccomp:\t", 9)) { *strchr(row, ':') = '='; printf("%s", row); }
  // Two calls of the list the service refuses. Without the list the first works, the second complains about its address.
  printf("keyring=%s\n", syscall(SYS_keyctl, 0, -3, 0) < 0 && errno == EPERM ? "refused" : "answered");
  printf("io_uring=%s\n", syscall(SYS_io_uring_setup, 1, 0) < 0 && errno == EPERM ? "refused" : "answered");
}

int main(int n, char **a) {
  setvbuf(stdout, 0, _IOLBF, 0);
  if (n < 2) return 1;
  if (!strcmp(a[1], "walls") && n > 4) walls(a + 2);
  if (!strcmp(a[1], "memory")) for (int mb = 100; mb <= 3000; mb += 100) { char *p = malloc(100 << 20); if (!p) break; memset(p, 1, 100 << 20); printf("holds=%d\n", mb); }
  if (!strcmp(a[1], "processes")) { int k = 0; for (; k < 1500; k++) { pid_t g = fork(); if (g < 0) break; if (!g) { pause(); _exit(0); } } printf("started=%d\n", k); fflush(stdout); usleep(100000); }
  printf("end=\n");
  return 0;
}
