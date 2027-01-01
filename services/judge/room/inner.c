// The first process inside a room: puts files there, starts one program at a time and says how it ended.
// It runs on gVisor's kernel, as root of that kernel only. A program is started as somebody else, without any right.
// Nothing outside believes more of it than a number: time and memory are measured by the server's own kernel (warden.py).
//
// Orders come on FD 3, one line each, some followed by bytes; answers go out on FD 4.
//   put <name> <mode> <size>\n<bytes>                 a file into /box
//   seal                                              from now on /box belongs to root, programs only read it
//   run <slot> <uid> <processes> <filebytes> <stackbytes> <argc> <size>\n<argc strings, then the environment, each ended by 0>
//                                                     input, output and messages are the FDs 10+3*slot .. 12+3*slot
//   kill                                              ends the program with everything it started
//   pack                                              every file of /box: "file <name> <mode> <size>\n<bytes>", then "packed"
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <grp.h>
#include <poll.h>
#include <signal.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/klog.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <sys/wait.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <unistd.h>

enum { IN = 3, OUT = 4, FIRST = 10 };
static int bell[2];
static void rung(int s) { (void)s; int e = errno; if (write(bell[1], "c", 1) < 0) {} errno = e; }

static void all(int fd, const char *p, size_t n) { while (n) { ssize_t k = write(fd, p, n); if (k < 0) { if (errno == EINTR) continue; _exit(9); } p += k; n -= k; } }
static void say(const char *f, ...) { char b[600]; va_list a; va_start(a, f); int n = vsnprintf(b, sizeof b, f, a); va_end(a); all(OUT, b, n > (int)sizeof b ? sizeof b : n); }

static char keep[65536]; static size_t have, used;
static int fill(void) { if (used == have) used = have = 0; ssize_t k; do k = read(IN, keep + have, sizeof keep - have); while (k < 0 && errno == EINTR); if (k <= 0) _exit(0); have += k; return 1; }
static void bytes(char *to, size_t n) { while (n) { if (used == have) fill(); size_t k = have - used < n ? have - used : n; memcpy(to, keep + used, k); used += k; to += k; n -= k; } }
static int line(char *to, size_t max) { size_t n = 0; for (;;) { if (used == have) fill(); char c = keep[used++]; if (c == '\n') { to[n] = 0; return 1; } if (n + 1 < max) to[n++] = c; } }

// Files of /box and /tmp, one level of folders is enough for what compilers leave there; deeper ones are followed too.
static void each(const char *dir, const char *name, void (*f)(const char *, const char *, struct stat *)) {
  DIR *d = opendir(dir); if (!d) return;
  for (struct dirent *e; (e = readdir(d));) {
    if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, "..")) continue;
    char path[1200], rel[900]; struct stat s;
    snprintf(path, sizeof path, "%s/%s", dir, e->d_name); snprintf(rel, sizeof rel, "%s%s%s", name, *name ? "/" : "", e->d_name);
    if (lstat(path, &s)) continue;
    if (S_ISDIR(s.st_mode)) each(path, rel, f);
    f(path, rel, &s);
  }
  closedir(d);
}
static void wipe(const char *p, const char *r, struct stat *s) { (void)r; if (S_ISDIR(s->st_mode)) rmdir(p); else unlink(p); }
static void seal(const char *p, const char *r, struct stat *s) { (void)r; if (S_ISLNK(s->st_mode)) { unlink(p); return; } if (lchown(p, 0, 0)) {} if (chmod(p, S_ISDIR(s->st_mode) || (s->st_mode & 0111) ? 0755 : 0644)) {} }
static void pack(const char *p, const char *r, struct stat *s) {
  if (!S_ISREG(s->st_mode) || strchr(r, '\n') || strchr(r, ' ')) return;
  int fd = open(p, O_RDONLY | O_NOFOLLOW); if (fd < 0) return;
  say("file %s %o %lld\n", r, s->st_mode & 0777, (long long)s->st_size);
  char b[65536]; long long left = s->st_size;
  while (left > 0) { ssize_t k = read(fd, b, left < (long long)sizeof b ? left : (long long)sizeof b); if (k <= 0) { memset(b, 0, sizeof b); k = left < (long long)sizeof b ? left : (long long)sizeof b; } all(OUT, b, k); left -= k; }
  close(fd);
}
static void put(const char *name, size_t size, unsigned mode) {
  char path[1200]; snprintf(path, sizeof path, "/box/%s", name);
  for (char *q = path + 5; (q = strchr(q, '/')); q++) { *q = 0; mkdir(path, 0755); if (chown(path, 1000, 1000)) {} *q = '/'; }
  int fd = open(path, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW, mode); char b[65536];
  while (size) { size_t k = size < sizeof b ? size : sizeof b; bytes(b, k); if (fd >= 0) { if (write(fd, b, k) != (ssize_t)k) { close(fd); fd = -1; } } size -= k; }
  if (fd < 0) { say("bad put\n"); return; }
  if (fchown(fd, 1000, 1000)) {} if (fchmod(fd, mode)) {} close(fd); say("ok\n");
}

static void limit(int what, rlim_t n) { struct rlimit r = { n, n }; setrlimit(what, &r); }

// Ends everything but this process, then waits until it is gone.
static long top;
static pid_t reap(int *st, int how) { struct rusage u; pid_t g = wait4(-1, st, how, &u); if (g > 0 && u.ru_maxrss > top) top = u.ru_maxrss; return g; }
static void clear_all(void) { for (;;) { kill(-1, SIGKILL); int any = 0; while (reap(0, WNOHANG) > 0) any = 1; if (!any && reap(0, 0) < 0 && errno == ECHILD) return; } }

static void run(char *head) {
  int slot, uid, procs, argc; long long fsize, stack; size_t size;
  if (sscanf(head, "%d %d %d %lld %lld %d %zu", &slot, &uid, &procs, &fsize, &stack, &argc, &size) != 7 || argc < 1 || argc > 200 || size > 200000) _exit(8);
  char *block = malloc(size + 1); bytes(block, size); block[size] = 0;
  char *argv[201], *envp[101]; int n = 0, e = 0; char *p = block;
  for (; n < argc; n++) { argv[n] = p; p += strlen(p) + 1; }
  argv[n] = 0;
  for (; p < block + size && e < 100; e++) { envp[e] = p; p += strlen(p) + 1; }
  envp[e] = 0;
  int base = FIRST + 3 * slot;
  each("/tmp", "", wipe); top = 0;
  pid_t pid = fork();
  if (pid < 0) { say("end -1 0 0\n"); free(block); return; }
  if (!pid) {
    for (int i = 0; i < 3; i++) dup2(base + i, i);
    if (close_range(3, ~0u, 0)) for (int i = 3; i < 1024; i++) close(i);
    setsid();
    limit(RLIMIT_CORE, 0); limit(RLIMIT_NOFILE, 256); limit(RLIMIT_FSIZE, fsize); limit(RLIMIT_NPROC, procs);
    limit(RLIMIT_STACK, stack); limit(RLIMIT_MEMLOCK, 0);
    signal(SIGPIPE, SIG_DFL); umask(022);
    if (chdir("/box")) _exit(126);
    prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
    if (setgroups(0, 0) || setresgid(uid, uid, uid) || setresuid(uid, uid, uid)) _exit(126);
    if (getuid() == 0 || setuid(0) == 0) _exit(126);
    execve(argv[0], argv, envp);
    dprintf(2, "%s: %s\n", argv[0], strerror(errno)); _exit(127);
  }
  for (int i = 0; i < 3; i++) close(base + i);
  free(block);
  // Only the program counts as "the end"; what it left behind is ended after it.
  for (;;) {
    struct pollfd w[2] = { { bell[0], POLLIN, 0 }, { IN, POLLIN, 0 } };
    if (used == have) { if (poll(w, 2, -1) < 0 && errno != EINTR) _exit(7); } else w[1].revents = POLLIN, w[0].revents = 0;
    if (w[0].revents) { char b[64]; if (read(bell[0], b, sizeof b) < 0) {} }
    if (w[1].revents) { char o[200]; line(o, sizeof o); if (!strcmp(o, "kill")) kill(-1, SIGKILL); }
    int st; pid_t g;
    while ((g = reap(&st, WNOHANG)) > 0) if (g == pid) {
      clear_all();
      say("end %d %d %ld\n", WIFEXITED(st) ? WEXITSTATUS(st) : -1, WIFSIGNALED(st) ? WTERMSIG(st) : 0, top);
      return;
    }
  }
}

// What this room looks like from the inside; the warden refuses a room in which one of these isn't as it must be.
static void look(void) {
  static char log[65536]; int own = 0, net = 0, ro = 0;
  int n = klogctl(3, log, sizeof log - 1);
  if (n > 0) { log[n] = 0; own = strstr(log, "gVisor") != 0; }
  int s = socket(AF_INET, SOCK_STREAM | SOCK_NONBLOCK, 0);
  if (s >= 0) {
    struct sockaddr_in a = { .sin_family = AF_INET, .sin_port = htons(443) }; inet_pton(AF_INET, "192.0.2.1", &a.sin_addr);
    if (connect(s, (struct sockaddr *)&a, sizeof a) == 0 || errno == EINPROGRESS) net = 1;
    close(s);
  }
  int f = open("/usr/tried", O_WRONLY | O_CREAT, 0600); if (f < 0 && errno == EROFS) ro = 1;
  say("up kernel=%d network=%d readonly=%d pid=%d\n", own, net, ro, getpid());
}

int main(void) {
  char o[1400];
  if (pipe2(bell, O_CLOEXEC | O_NONBLOCK)) return 1;
  struct sigaction a = { .sa_handler = rung, .sa_flags = SA_NOCLDSTOP }; sigaction(SIGCHLD, &a, 0);
  signal(SIGPIPE, SIG_IGN); prctl(PR_SET_DUMPABLE, 0, 0, 0, 0);
  fcntl(IN, F_SETFD, FD_CLOEXEC); fcntl(OUT, F_SETFD, FD_CLOEXEC);
  if (chown("/box", 1000, 1000)) {} chmod("/box", 0755); chmod("/tmp", 01777);
  look();
  while (line(o, sizeof o)) {
    char name[900]; size_t size; unsigned mode = 0644;
    if (sscanf(o, "put %899s %o %zu", name, &mode, &size) == 3) { if (*name == '/' || strstr(name, "..")) _exit(8); put(name, size, mode); }
    else if (!strncmp(o, "run ", 4)) run(o + 4);
    else if (!strcmp(o, "seal")) { each("/box", "", seal); if (chown("/box", 0, 0)) {} say("ok\n"); }
    else if (!strcmp(o, "pack")) { each("/box", "", pack); say("packed\n"); }
    else if (strcmp(o, "kill")) _exit(8);
  }
  return 0;
}
