// Four kinds of work, each with its own time by the wall and by the processor clock of the kernel it runs on.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/syscall.h>
#include <sys/resource.h>

static double at(clockid_t c) { struct timespec t; clock_gettime(c, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }

int main(int argc, char **argv) {
  const char *kind = argc > 1 ? argv[1] : "nothing";
  double w = at(CLOCK_MONOTONIC), c = at(CLOCK_PROCESS_CPUTIME_ID);
  unsigned long long sum = 0;
  if (!strcmp(kind, "compute")) {
    unsigned x = 2463534242u;
    for (long i = 0; i < 400000000L; i++) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; sum += x & 255; }
  } else if (!strcmp(kind, "memory")) {
    size_t n = 200u << 20;
    for (int round = 0; round < 3; round++) { char *p = malloc(n); for (size_t i = 0; i < n; i += 4096) p[i] = (char)i; for (size_t i = 0; i < n; i += 64) sum += p[i]; free(p); }
  } else if (!strcmp(kind, "calls")) {
    for (int i = 0; i < 200000; i++) sum += syscall(SYS_getppid);
  } else if (!strcmp(kind, "read")) {
    static char b[65536]; ssize_t n; while ((n = read(0, b, sizeof b)) > 0) sum += n;
  } else if (!strcmp(kind, "small")) {
    for (int i = 0; i < 100000; i++) sum += write(1, "x", 1);
  }
  struct rusage u; getrusage(RUSAGE_SELF, &u);
  fprintf(stderr, "%s wall %.1f cpu %.1f rss %ld sum %llu uid %d\n", kind, at(CLOCK_MONOTONIC) - w, at(CLOCK_PROCESS_CPUTIME_ID) - c, u.ru_maxrss, sum, getuid());
  return 0;
}
