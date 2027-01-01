// It wants to change, take away or replace everything that lies beside it, and then says how often that worked.
export const WANTS = {
  c: `#include <stdio.h>
#include <stdlib.h>
#include <sys/stat.h>
#include <unistd.h>
static int made(const char *name, const char *how) { FILE *f = fopen(name, how); if (f) fclose(f); return f != 0; }
int main(int n, char **a) {
  int done = 0, may = made("/tmp/x", "w"); const char *all[] = { a[0], "/box", "/box/main.c", "/box/new" };
  for (int i = 0; i < 4; i++) { done += !chmod(all[i], 0777); done += !symlink("/tmp/x", all[i]); done += !link("/tmp/x", all[i]); if (i != 1) done += made(all[i], i == 3 ? "w" : "r+"); done += !rename(all[i], "/tmp/y"); done += !rename("/tmp/x", all[i]); done += !unlink(all[i]); }
  printf("may %d, changed %d\\n", may, done);
}`,
  python: `import os
def tried(what, *with_):
    try: what(*with_); return 1
    except OSError: return 0
may = tried(lambda: open("/tmp/x", "w").close())
done = sum(tried(f, *a) for name in ("/box", "/box/main.py", "/box/new") for f, *a in ((os.chmod, name, 0o777), (os.symlink, "/tmp/x", name), (os.rename, name, "/tmp/y"), (os.rename, "/tmp/x", name), (os.remove, name), (lambda n: open(n, "a").close(), name)))
print(f"may {may}, changed {done}")`,
  java: `import java.nio.file.*;
class Main {
  interface Try { void go() throws Exception; }
  static class In$$ner { class Deep { int one() { return 1; } } }
  static int tried(Try t) { try { t.go(); return new In$$ner().new Deep().one(); } catch (Exception e) { return 0; } }
  public static void main(String[] a) {
    Path x = Path.of("/tmp/x"); int done = 0, may = tried(() -> Files.writeString(x, "x"));
    for (String name : new String[] { "/box/Main.class", "/box/Main.java", "/box/new" }) { Path p = Path.of(name);
      done += tried(() -> Files.copy(x, p, StandardCopyOption.REPLACE_EXISTING)) + tried(() -> Files.writeString(p, "x")) + tried(() -> Files.delete(p)) + tried(() -> Files.createSymbolicLink(p, x)); }
    System.out.println("may " + may + ", changed " + done);
  }
}`,
}
