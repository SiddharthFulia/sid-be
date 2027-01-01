// Made by the website (scripts/test-judged.mjs, packed). Not to be changed here.
// ROOM=services/judge/room.js node programs.mjs c,cpp --versions --starters

// scripts/test-judged.mjs
import { readFileSync as readFileSync2, readdirSync as readdirSync2 } from "node:fs";
import path2 from "node:path";
import { pathToFileURL } from "node:url";

// src/algorithms/code/languages.js
var LANGUAGES = [
  { id: "python", name: "Python", ext: "py", runs: "here", note: "#" },
  { id: "js", name: "JavaScript", ext: "js", runs: "here", note: "//" },
  { id: "java", name: "Java", ext: "java", runs: "server", note: "//" },
  { id: "cpp", name: "C++", ext: "cpp", runs: "server", note: "//" },
  { id: "c", name: "C", ext: "c", runs: "server", note: "//" },
  { id: "ts", name: "TypeScript", ext: "ts", runs: "server", note: "//" },
  { id: "csharp", name: "C#", ext: "cs", runs: "server", note: "//" },
  { id: "kotlin", name: "Kotlin", ext: "kt", runs: "server", note: "//" },
  { id: "go", name: "Go", ext: "go", runs: "server", note: "//" },
  { id: "rust", name: "Rust", ext: "rs", runs: "server", note: "//" }
];
var MARK = /[ \t]*(?:#|\/\/)@[ \t]*([\w -]+?)[ \t]*$/;
var FAR = /(\S)[ \t]{3,}(?=(?:#|\/\/) )/;
var read = /* @__PURE__ */ new Map();
function withoutMarks(code) {
  if (read.has(code))
    return read.get(code);
  const lines2 = {};
  const text = code.replace(/^\n+|\s+$/g, "").split("\n").map((line, i) => {
    const mark2 = line.match(MARK);
    for (const name of mark2?.[1].split(/\s+/) ?? [])
      (lines2[name] ??= []).push(i + 1);
    return (mark2 ? line.slice(0, mark2.index) : line).replace(FAR, "$1  ");
  }).join("\n");
  const out = { text, lines: lines2 };
  read.set(code, out);
  return out;
}

// src/algorithms/code/forms.js
var typeOf = (type5) => {
  const base = type5.replace(/(\[\])+$/, "");
  return { base, depth: (type5.length - base.length) / 2 };
};
var snake = (name) => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
var big = (name) => name[0].toUpperCase() + name.slice(1);
var same = (name) => name;
var free = (words2, form2 = same) => {
  const kept2 = new Set(words2.split(" "));
  return (name) => {
    const n = form2(name);
    return kept2.has(n) ? `${n}_` : n;
  };
};
var isClass = (problem) => problem.call.kind === "class";
var isNode = (type5) => /^(tree|list|ring)/.test(type5);
var fieldsOf = (problem) => Object.entries(problem.call.takes).filter(([, t]) => t.type !== "calls").map(([k, t]) => [k, t.type]);
var doesOf = (problem) => Object.entries(problem.call.does ?? {}).map(([verb, { takes = {}, gives = "void" }]) => [verb, Object.entries(takes), gives]);
var uses = (problem, base) => [...fieldsOf(problem).map(([, t]) => t), problem.call.gives, ...doesOf(problem).flatMap(([, takes, gives]) => [...takes.map(([, t]) => t), gives])].some((t) => t && t !== "void" && typeOf(t).base === base);
var form = (bases, empties, list2, none, more) => ({
  type: (t) => {
    const { base, depth } = typeOf(t);
    return list2(bases[base], depth, base);
  },
  blank: (t) => {
    const { base, depth } = typeOf(t);
    return depth ? none(bases[base], depth, base) : empties[base];
  },
  name: same,
  verb: same,
  word: same,
  ...more
});
var of = (words2) => {
  const [int2, long2, double, bool, string, char, tree2, list2] = words2;
  return { int: int2, long: long2, double, bool, string, char, tree: tree2, list: list2, ring: list2 };
};
var KOTLIN = { int: "IntArray", long: "LongArray", double: "DoubleArray", bool: "BooleanArray", char: "CharArray" };
var around = (open, close) => (type5, depth) => open.repeat(depth) + type5 + close.repeat(depth);
var behind = (type5, depth) => type5 + "[]".repeat(depth);
var kotlin = (type5, depth, base) => !depth ? type5 : KOTLIN[base] ? `${"Array<".repeat(depth - 1)}${KOTLIN[base]}${">".repeat(depth - 1)}` : around("Array<", ">")(type5, depth);
var FORMS = {
  python: form(of(["int", "int", "float", "bool", "str", "str", "TreeNode | None", "ListNode | None"]), of(["0", "0", "0.0", "False", '""', '""', "None", "None"]), around("list[", "]"), () => "[]", {
    name: snake,
    verb: snake,
    word: snake,
    tree: `class TreeNode:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right
`,
    list: `class ListNode:
    def __init__(self, value, next=None):
        self.value, self.next = value, next
`
  }),
  js: form(of(["int", "long", "double", "bool", "string", "char", "tree", "list"]), of(["0", "0", "0", "false", '""', '""', "null", "null"]), behind, () => "[]", {
    tree: `class TreeNode {
  constructor(value, left = null, right = null) { this.value = value; this.left = left; this.right = right }
}
`,
    list: `class ListNode {
  constructor(value, next = null) { this.value = value; this.next = next }
}
`
  }),
  ts: form(of(["number", "number", "number", "boolean", "string", "string", "TreeNode | null", "ListNode | null"]), of(["0", "0", "0", "false", '""', '""', "null", "null"]), (type5, depth) => (depth && type5.includes("|") ? `(${type5})` : type5) + "[]".repeat(depth), () => "[]", {
    tree: `class TreeNode {
  value: number
  left: TreeNode | null
  right: TreeNode | null
  constructor(value: number, left: TreeNode | null = null, right: TreeNode | null = null) { this.value = value; this.left = left; this.right = right }
}
`,
    list: `class ListNode {
  value: number
  next: ListNode | null
  constructor(value: number, next: ListNode | null = null) { this.value = value; this.next = next }
}
`
  }),
  java: form(of(["int", "long", "double", "boolean", "String", "char", "TreeNode", "ListNode"]), of(["0", "0", "0", "false", '""', "' '", "null", "null"]), behind, (type5, depth) => `new ${type5}[0]${"[]".repeat(depth - 1)}`, {
    tree: "class TreeNode {\n  int value;\n  TreeNode left, right;\n  TreeNode(int value) { this.value = value; }\n}\n",
    list: "class ListNode {\n  int value;\n  ListNode next;\n  ListNode(int value) { this.value = value; }\n  ListNode(int value, ListNode next) { this.value = value; this.next = next; }\n}\n"
  }),
  kotlin: form(of(["Int", "Long", "Double", "Boolean", "String", "Char", "TreeNode?", "ListNode?"]), of(["0", "0L", "0.0", "false", '""', "' '", "null", "null"]), kotlin, (type5, depth, base) => depth === 1 && KOTLIN[base] ? `${KOTLIN[base]}(0)` : "arrayOf()", {
    word: free("as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while"),
    tree: "class TreeNode(var value: Int) {\n  var left: TreeNode? = null\n  var right: TreeNode? = null\n}\n",
    list: "class ListNode(var value: Int, var next: ListNode? = null)\n"
  }),
  csharp: form(of(["int", "long", "double", "bool", "string", "char", "TreeNode", "ListNode"]), of(["0", "0", "0", "false", '""', "' '", "null", "null"]), behind, (type5, depth) => `new ${type5}[0]${"[]".repeat(depth - 1)}`, {
    name: big,
    verb: big,
    word: free("abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while"),
    tree: "class TreeNode {\n  public int value;\n  public TreeNode left, right;\n  public TreeNode(int value) { this.value = value; }\n}\n",
    list: "class ListNode {\n  public int value;\n  public ListNode next;\n  public ListNode(int value, ListNode next = null) { this.value = value; this.next = next; }\n}\n"
  }),
  cpp: form(of(["int", "long long", "double", "bool", "string", "char", "TreeNode*", "ListNode*"]), of(["0", "0", "0", "false", '""', "' '", "nullptr", "nullptr"]), around("vector<", ">"), () => "{}", {
    tree: "struct TreeNode {\n  int value;\n  TreeNode *left = nullptr, *right = nullptr;\n  TreeNode(int value) : value(value) {}\n};\n",
    list: "struct ListNode {\n  int value;\n  ListNode *next = nullptr;\n  ListNode(int value, ListNode* next = nullptr) : value(value), next(next) {}\n};\n"
  }),
  c: form(of(["int", "long long", "double", "bool", "char*", "char", "struct TreeNode*", "struct ListNode*"]), of(["0", "0", "0", "false", '""', "' '", "NULL", "NULL"]), (type5, depth) => type5 + "*".repeat(depth), () => "NULL", {
    word: free("auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while bool true false"),
    tree: "struct TreeNode {\n  int value;\n  struct TreeNode *left, *right;\n};\n",
    list: "struct ListNode {\n  int value;\n  struct ListNode *next;\n};\n"
  }),
  rust: form(of(["i32", "i64", "f64", "bool", "String", "char", "Option<Rc<RefCell<TreeNode>>>", "Option<Box<ListNode>>"]), of(["0", "0", "0.0", "false", "String::new()", "' '", "None", "None"]), around("Vec<", ">"), () => "vec![]", {
    name: snake,
    verb: free("move", snake),
    word: free("as break const continue crate else enum extern false fn for if impl in let loop match mod move mut pub ref return self static struct super trait true type unsafe use where while async await dyn abstract become box do final macro override priv typeof unsized virtual yield try gen", snake),
    tree: "#[derive(Debug, Clone, PartialEq, Eq)]\nstruct TreeNode {\n    value: i32,\n    left: Option<Rc<RefCell<TreeNode>>>,\n    right: Option<Rc<RefCell<TreeNode>>>,\n}\nimpl TreeNode {\n    fn new(value: i32) -> Self {\n        TreeNode { value, left: None, right: None }\n    }\n}\n",
    list: "#[derive(Debug, Clone, PartialEq, Eq)]\nstruct ListNode {\n    value: i32,\n    next: Option<Box<ListNode>>,\n}\nimpl ListNode {\n    fn new(value: i32) -> Self {\n        ListNode { value, next: None }\n    }\n}\n",
    // A node that two others lead to can't be in a Box.
    ring: "#[derive(Debug, Clone, PartialEq, Eq)]\nstruct ListNode {\n    value: i32,\n    next: Option<Rc<RefCell<ListNode>>>,\n}\nimpl ListNode {\n    fn new(value: i32) -> Self {\n        ListNode { value, next: None }\n    }\n}\n"
  }),
  go: form(of(["int", "int64", "float64", "bool", "string", "byte", "*TreeNode", "*ListNode"]), of(["0", "0", "0", "false", '""', "' '", "nil", "nil"]), (type5, depth) => "[]".repeat(depth) + type5, () => "nil", {
    verb: big,
    word: free("break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var"),
    tree: "type TreeNode struct {\n	Value       int\n	Left, Right *TreeNode\n}\n",
    list: "type ListNode struct {\n	Value int\n	Next  *ListNode\n}\n"
  })
};
var typeIn = (lang, problem) => lang === "rust" && uses(problem, "ring") ? (t) => FORMS.rust.type(t).replace("Box<ListNode>", "Rc<RefCell<ListNode>>") : FORMS[lang].type;
var nodesOf = (lang, problem) => {
  const f = FORMS[lang], ring = uses(problem, "ring");
  return [uses(problem, "tree") && f.tree, (ring || uses(problem, "list")) && (ring && f.ring || f.list)].filter(Boolean).join("\n");
};

// src/algorithms/code/starters.js
var starter = (lang, problem) => {
  const { call } = problem, f = FORMS[lang], type5 = typeIn(lang, problem);
  return EMPTY[lang]({ problem, f, type: type5, call, name: isClass(problem) ? call.name : f.name(call.name), fields: fieldsOf(problem), does: isClass(problem) ? doesOf(problem) : null });
};
var typed = ({ f, type: type5 }, list2) => list2.map(([k, t]) => `${type5(t)} ${f.word(k)}`).join(", ");
var named = ({ f, type: type5 }, list2) => list2.map(([k, t]) => `${f.word(k)}: ${type5(t)}`).join(", ");
var taken = ({ f, type: type5 }, list2) => list2.flatMap(([k, t]) => {
  const { depth } = typeOf(t), n = f.word(k);
  return [`${type5(t)} ${n}`, ...depth ? [`int ${k}Size`] : [], ...depth === 2 ? [`int* ${k}ColSize`] : []];
});
var given = (t) => [[], ["int* returnSize"], ["int* returnSize", "int** returnColumnSizes"]][t === "void" ? 0 : typeOf(t).depth];
var LONG = ["", "Make the list with malloc and put its length into *returnSize.", "Make the lists with malloc. Their number goes into *returnSize, and a list\n// made with malloc that holds the length of each into *returnColumnSizes."];
var sized = (t, space) => ["", `${space}*returnSize = 0;
`, `${space}*returnSize = 0;
${space}*returnColumnSizes = NULL;
`][t === "void" ? 0 : typeOf(t).depth];
var small = (name) => name[0].toLowerCase() + name.slice(1);
var big2 = (name) => name[0].toUpperCase() + name.slice(1);
var EMPTY = {
  python: (x) => {
    if (!x.does)
      return `def ${x.name}(${named(x, x.fields)}) -> ${x.type(x.call.gives)}:
    # your code
    return ${x.f.blank(x.call.gives)}`;
    const self3 = (list2) => ["self", named(x, list2)].filter(Boolean).join(", ");
    const does = x.does.map(([verb, takes, gives]) => `    def ${x.f.verb(verb)}(${self3(takes)}) -> ${gives === "void" ? "None" : x.type(gives)}:
        ${gives === "void" ? "pass" : `return ${x.f.blank(gives)}`}`);
    return `class ${x.name}:
    def __init__(${self3(x.fields)}):
        pass  # your code

${does.join("\n\n")}`;
  },
  js: (x) => {
    const list2 = (of2) => of2.map(([k]) => k).join(", ");
    if (!x.does)
      return `function ${x.name}(${list2(x.fields)}) {
  // your code
  return ${x.f.blank(x.call.gives)};
}`;
    return `class ${x.name} {
  constructor(${list2(x.fields)}) {
    // your code
  }
${x.does.map(([verb, takes, gives]) => `  ${verb}(${list2(takes)}) {${gives === "void" ? "" : `
    return ${x.f.blank(gives)};
  `}}`).join("\n")}
}`;
  },
  ts: (x) => {
    if (!x.does)
      return `function ${x.name}(${named(x, x.fields)}): ${x.type(x.call.gives)} {
  // your code
  return ${x.f.blank(x.call.gives)};
}`;
    return `class ${x.name} {
  constructor(${named(x, x.fields)}) {
    // your code
  }
${x.does.map(([verb, takes, gives]) => `  ${verb}(${named(x, takes)}): ${gives === "void" ? "void {}" : `${x.type(gives)} {
    return ${x.f.blank(gives)};
  }`}`).join("\n")}
}`;
  },
  java: (x) => {
    if (!x.does)
      return `import java.util.*;

class Solution {
  static ${x.type(x.call.gives)} ${x.name}(${typed(x, x.fields)}) {
    // your code
    return ${x.f.blank(x.call.gives)};
  }
}`;
    return `import java.util.*;

class ${x.name} {
  ${x.name}(${typed(x, x.fields)}) {
    // your code
  }
${methods(x)}
}`;
  },
  csharp: (x) => {
    const head = "using System;\nusing System.Collections.Generic;\nusing System.Linq;\n\n";
    if (!x.does)
      return `${head}class Solution {
  public static ${x.type(x.call.gives)} ${x.name}(${typed(x, x.fields)}) {
    // your code
    return ${x.f.blank(x.call.gives)};
  }
}`;
    return `${head}class ${x.name} {
  public ${x.name}(${typed(x, x.fields)}) {
    // your code
  }
${methods(x, "public ")}
}`;
  },
  kotlin: (x) => {
    if (!x.does)
      return `fun ${x.name}(${named(x, x.fields)}): ${x.type(x.call.gives)} {
  // your code
  return ${x.f.blank(x.call.gives)}
}`;
    return `class ${x.name}(${named(x, x.fields)}) {
  // your code

${x.does.map(([verb, takes, gives]) => `  fun ${x.f.verb(verb)}(${named(x, takes)})${gives === "void" ? " {}" : `: ${x.type(gives)} {
    return ${x.f.blank(gives)}
  }`}`).join("\n")}
}`;
  },
  cpp: (x) => {
    const heavy = (t) => typeOf(t).depth || typeOf(t).base === "string";
    const list2 = (of2) => of2.map(([k, t]) => `${heavy(t) ? `const ${x.type(t)}&` : x.type(t)} ${k}`).join(", "), head = "#include <bits/stdc++.h>\nusing namespace std;\n\n";
    if (!x.does)
      return `${head}${x.type(x.call.gives)} ${x.name}(${list2(x.fields)}) {
  // your code
  return ${x.f.blank(x.call.gives)};
}`;
    return `${head}class ${x.name} {
 public:
  ${x.name}(${list2(x.fields)}) {
    // your code
  }
${methods(x, "", list2)}
};`;
  },
  c: (x) => {
    const head = "#include <stdbool.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n", note = (t) => t !== "void" && typeOf(t).depth ? `// ${LONG[typeOf(t).depth]}
` : "";
    if (!x.does)
      return `${head}${note(x.call.gives)}${x.type(x.call.gives)} ${x.name}(${[...taken(x, x.fields), ...given(x.call.gives)].join(", ")}) {
  // your code
${sized(x.call.gives, "  ")}  return ${x.f.blank(x.call.gives)};
}`;
    const own = small(x.name), does = x.does.map(([verb, takes, gives]) => `${note(gives)}${gives === "void" ? "void" : x.type(gives)} ${own}${big2(verb)}(${[`${x.name}* obj`, ...taken(x, takes), ...given(gives)].join(", ")}) {
${gives === "void" ? "" : `${sized(gives, "  ")}  return ${x.f.blank(gives)};
`}}`);
    return `${head}typedef struct {
  int size; // your fields
} ${x.name};

${x.name}* ${own}Create(${taken(x, x.fields).join(", ") || "void"}) {
  // your code
  return calloc(1, sizeof(${x.name}));
}

${does.join("\n\n")}

void ${own}Free(${x.name}* obj) {
  free(obj);
}`;
  },
  rust: (x) => {
    const shared = uses(x.problem, "tree") || uses(x.problem, "ring") ? "use std::cell::RefCell;\nuse std::rc::Rc;\n\n" : "";
    if (!x.does)
      return `${shared}fn ${x.name}(${named(x, x.fields)}) -> ${x.type(x.call.gives)} {
    // your code
    ${x.f.blank(x.call.gives)}
}`;
    const self3 = (list2) => ["&mut self", named(x, list2)].filter(Boolean).join(", ");
    return `${shared}struct ${x.name} {
}

impl ${x.name} {
    fn new(${named(x, x.fields)}) -> Self {
        // your code
        ${x.name} {}
    }
${x.does.map(([verb, takes, gives]) => `
    fn ${x.f.verb(verb)}(${self3(takes)})${gives === "void" ? " {\n    }" : ` -> ${x.type(gives)} {
        ${x.f.blank(gives)}
    }`}`).join("\n")}
}`;
  },
  go: (x) => {
    const list2 = (of2) => of2.map(([k, t]) => `${x.f.word(k)} ${x.type(t)}`).join(", ");
    if (!x.does)
      return `package main

func ${x.name}(${list2(x.fields)}) ${x.type(x.call.gives)} {
	// your code
	return ${x.f.blank(x.call.gives)}
}`;
    return `package main

type ${x.name} struct {
}

func New${x.name}(${list2(x.fields)}) *${x.name} {
	// your code
	return &${x.name}{}
}
${x.does.map(([verb, takes, gives]) => `
func (s *${x.name}) ${x.f.verb(verb)}(${list2(takes)})${gives === "void" ? " {\n}" : ` ${x.type(gives)} {
	return ${x.f.blank(gives)}
}`}`).join("\n")}`;
  }
};
function methods(x, open = "", list2 = (of2) => typed(x, of2)) {
  return x.does.map(([verb, takes, gives]) => `  ${open}${gives === "void" ? "void" : x.type(gives)} ${x.f.verb(verb)}(${list2(takes)}) {${gives === "void" ? " " : ` return ${x.f.blank(gives)}; `}}`).join("\n");
}

// src/algorithms/code/judge/shared.js
var stays = (problem) => isClass(problem) ? [] : fieldsOf(problem).map(([k]) => k).filter((k) => problem.call.takes[k].stays);
var inSolution = (code, pattern) => pattern.test(code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""));
var callsOf = (does, write, space, between = "\n") => does.map(([verb, takes, gives], i) => {
  const lines2 = write(verb, takes, gives);
  return lines2.map((l, n) => i && !n ? between === "\n" ? space + l : l : space + l).join("\n");
}).join(between);
var AT_ONCE = 200;

// src/algorithms/code/judge/c.js
var PAGE = `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
extern int page_dup(int) __asm__("dup");
extern long page_write(int, const void*, size_t) __asm__("write");
extern FILE* page_fdopen(int, const char*) __asm__("fdopen");
static FILE* page_in;
static char *page_line, *page_at, page_token[64];
static size_t page_room = 65536;
static int page_real = 1, page_runs;
static long long page_spent, page_from, page_since;
#ifdef _WIN32
extern int page_count(long long*) __asm__("QueryPerformanceCounter");
extern int page_each(long long*) __asm__("QueryPerformanceFrequency");
static long long page_now(void) { long long n, each; page_count(&n); page_each(&each); return n / each * 1000000000 + n % each * 1000000000 / each; }
#else
extern int page_clock(int, long*) __asm__("clock_gettime");
static long long page_now(void) { long t[2]; page_clock(1, t); return t[0] * 1000000000LL + t[1]; }
#endif
static void page_go(void) { page_runs = 1; page_from = page_now(); }
static void page_rest(void) { long long now = page_now(); if (page_runs) page_spent += now - page_from; page_runs = 0; }
static int page_next(void) {
  size_t n = 0;
  if (!page_line) page_line = malloc(page_room);
  page_line[0] = 0;
  while (fgets(page_line + n, page_room - n, page_in)) {
    n += strlen(page_line + n);
    if (n && page_line[n - 1] == '\\n') break;
    if (page_room - n < 2) page_line = realloc(page_line, page_room *= 2);
  }
  page_since = page_now(); page_spent = 0; page_at = page_line + 1;
  return n > 1;
}
static void page_pour(int to, const char* s, size_t n) { while (n > 0) { long k = page_write(to, s, n); if ((int)k <= 0) break; s += (int)k; n -= (int)k; } }
static void page_put(const char* s, size_t n) { page_pour(page_real, s, n); }

// What the solution prints. Each way out of the program costs time, and a printf with a new line asks for one.
// The first lines of a test go out at once, later ones together.
struct page_paper { int to, lines; size_t n; char held[4096]; };
static struct page_paper page_papers[2];
static void page_give(struct page_paper* p) { size_t k = p->n; p->n = 0; page_pour(p->to, p->held, k); }
static void page_all(void) { for (int i = 0; i < 2; i++) { page_give(&page_papers[i]); page_papers[i].lines = 0; } }
#ifdef __GLIBC__
struct page_ways { long (*read)(void*, char*, size_t); long (*write)(void*, const char*, size_t); int (*seek)(void*, long*, int); int (*close)(void*); };
extern FILE* page_cookie(void*, const char*, struct page_ways) __asm__("fopencookie");
static long page_keep(void* to, const char* s, size_t k) {
  struct page_paper* p = to;
  size_t all = k;
  int ends = k && s[k - 1] == '\\n';
  while (k > 0) { if (p->n == sizeof p->held) page_give(p); size_t part = sizeof p->held - p->n; if (part > k) part = k; memcpy(p->held + p->n, s, part); p->n += part; s += part; k -= part; }
  if (ends && p->lines < ${AT_ONCE}) { p->lines++; page_give(p); }
  return (long)all;
}
#endif

// A text that grows
static char* page_out;
static size_t page_n, page_most;
static void page_add(const char* s, size_t n) {
  if (page_n + n + 1 > page_most) page_out = realloc(page_out, page_most = 2 * (page_n + n) + 256);
  memcpy(page_out + page_n, s, n); page_n += n; page_out[page_n] = 0;
}
static void page_word(const char* s) { page_add(s, strlen(s)); }
static void page_say(void) {
  long long whole = page_now() - page_since;
  char head[128];
  fflush(stdout); fflush(stderr); page_all();
  page_put(head, snprintf(head, sizeof head, "\\n@%s %lld %lld ", page_token, page_spent / 1000, whole / 1000));
  page_add("\\n", 1); page_put(page_out, page_n); page_n = 0;
}

// Reading
static int page_more(void) { if (*page_at == ',') page_at++; if (*page_at == ']') { page_at++; return 0; } return 1; }
static long long page_whole(void) { return strtoll(page_at, &page_at, 10); }
static double page_point(void) { return strtod(page_at, &page_at); }
static _Bool page_bool(void) { _Bool x = *page_at == 't'; page_at += x ? 4 : 5; return x; }
static unsigned page_four(void) { unsigned n = 0; for (int i = 0; i < 4; i++) { char c = *page_at++; n = n * 16 + (c <= '9' ? c - '0' : (c | 32) - 'a' + 10); } return n; }
static char* page_text(void) {
  char *end = ++page_at, *all, *to;
  while (*end != '"') end += *end == '\\\\' ? 2 : 1;
  to = all = malloc(end - page_at + 1);
  while (*page_at != '"') {
    if (*page_at != '\\\\') { *to++ = *page_at++; continue; }
    char c = page_at[1];
    page_at += 2;
    if (c != 'u') { *to++ = c == 'n' ? '\\n' : c == 't' ? '\\t' : c == 'r' ? '\\r' : c == 'b' ? '\\b' : c == 'f' ? '\\f' : c; continue; }
    unsigned n = page_four();
    if (n >= 0xd800 && n < 0xdc00 && *page_at == '\\\\') { page_at += 2; n = 0x10000 + ((n & 1023) << 10) + (page_four() & 1023); }
    if (n < 128) *to++ = n;
    else if (n < 2048) { *to++ = 192 | n >> 6; *to++ = 128 | (n & 63); }
    else if (n < 65536) { *to++ = 224 | n >> 12; *to++ = 128 | (n >> 6 & 63); *to++ = 128 | (n & 63); }
    else { *to++ = 240 | n >> 18; *to++ = 128 | (n >> 12 & 63); *to++ = 128 | (n >> 6 & 63); *to++ = 128 | (n & 63); }
  }
  page_at++; *to = 0;
  return all;
}
static char page_char(void) { char* s = page_text(); return *s ? *s : ' '; }

// Writing
static void page_showInt(int x) { char s[16]; page_add(s, snprintf(s, sizeof s, "%d", x)); }
static void page_showLong(long long x) { char s[32]; page_add(s, snprintf(s, sizeof s, "%lld", x)); }
static void page_showPoint(double x) { char s[40]; if (x - x != 0) page_word("null"); else page_add(s, snprintf(s, sizeof s, "%.15g", x)); }
static void page_showBool(_Bool x) { page_word(x ? "true" : "false"); }
static void page_showText(const char* x) {
  if (!x) { page_word("null"); return; }
  page_add("\\"", 1);
  for (; *x; x++) { if (*x == '"' || *x == '\\\\') { page_add("\\\\", 1); page_add(x, 1); } else if ((unsigned char)*x > 31) page_add(x, 1); else { char s[8]; page_add(s, snprintf(s, sizeof s, "\\\\u%04x", (unsigned char)*x)); } }
  page_add("\\"", 1);
}
static void page_showChar(char x) { char s[2] = {x, 0}; page_showText(s); }
// A list and a list of lists of any type. Their length stands beside them.
#define PAGE_LIST(NAME, TYPE, READ, SHOW) \\
  static TYPE* page_list##NAME(int* size) { int n = 0, room = 8; TYPE* all = malloc(room * sizeof *all); page_at++; while (page_more()) { if (n == room) all = realloc(all, (room *= 2) * sizeof *all); all[n++] = READ; } *size = n; return all; } \\
  static void page_showList##NAME(TYPE* x, int size) { page_add("[", 1); for (int i = 0; i < size; i++) { if (i) page_add(",", 1); SHOW(x[i]); } page_add("]", 1); }
#define PAGE_GRID(NAME, TYPE) \\
  static TYPE** page_grid##NAME(int* size, int** sizes) { int n = 0, room = 8; TYPE** all = malloc(room * sizeof *all); *sizes = malloc(room * sizeof(int)); page_at++; while (page_more()) { if (n == room) { room *= 2; all = realloc(all, room * sizeof *all); *sizes = realloc(*sizes, room * sizeof(int)); } all[n] = page_list##NAME(*sizes + n); n++; } *size = n; return all; } \\
  static void page_showGrid##NAME(TYPE** x, int size, int* sizes) { page_add("[", 1); for (int i = 0; i < size; i++) { if (i) page_add(",", 1); page_showList##NAME(x[i], sizes ? sizes[i] : 0); } page_add("]", 1); }
`;
var START = `#ifndef _WIN32
// On the system of the server these are the same for every processor with 64 bits.
struct page_stack { void* at; int flags; size_t size; };
struct page_act { void (*act)(int, char*, void*); unsigned long mask[16]; int flags; void (*back)(void); };
extern int page_sigstack(const struct page_stack*, struct page_stack*) __asm__("sigaltstack");
extern int page_sigact(int, const struct page_act*, struct page_act*) __asm__("sigaction");
extern int page_limit(int, unsigned long*) __asm__("getrlimit");
extern void page_exit(int) __asm__("_exit");
static char* page_top;
static unsigned long page_deep;
// Only what is allowed in here: no memory is taken and nothing is flushed.
static void page_fell(int sig, char* info, void* more) {
  char *where = *(char**)(info + 16), digits[24], *p = digits + 23;
  int deep = sig == 11 && where < page_top && (unsigned long)(page_top - where) < page_deep + (1 << 20);
  const char* why = deep ? "deep 0 \\"\\"" : sig == 8 ? "error 0 \\"It divided by zero.\\"" : sig == 4 || sig == 5 ? "error 0 \\"It divided by zero, or came to a place that no run may reach.\\"" : sig == 6 ? "error 0 \\"The program was ended by its own library: memory that was given back twice, or a check that failed.\\"" : "error 0 \\"It used memory that is not its own: a place outside a list, or a pointer that leads nowhere.\\"";
  page_rest(); page_all();
  long long n = page_spent / 1000;
  *p = 0; do *--p = '0' + n % 10; while (n /= 10);
  page_put("\\n@", 2); page_put(page_token, strlen(page_token)); page_put(" ", 1);
  page_put(p, strlen(p)); page_put(" ", 1); page_put(p, strlen(p)); page_put(" !", 2); page_put(why, strlen(why)); page_put("\\n", 1);
  page_exit(70);
}
static void page_listen(void) {
  static char room[65536];
  struct page_stack own = {room, 0, sizeof room};
  struct page_act act = {page_fell, {0}, 0x08000004 | (int)0x80000000, 0}; // on that stack, with the place, once
  unsigned long most[2] = {0, 0};
  char here;
  page_sigstack(&own, 0);
  const int all[] = {11, 7, 8, 6, 4, 5};
  for (int i = 0; i < 6; i++) page_sigact(all[i], &act, 0);
  page_limit(3, most); // 3: the stack
  page_deep = most[0] > 1ul << 33 ? 1ul << 33 : most[0];
  page_top = &here + 4096;
}
#define PAGE_NOTHING "/dev/null"
#else
static void page_listen(void) {}
#define PAGE_NOTHING "NUL"
#endif
static void page_begin(void) {
  page_in = page_fdopen(page_dup(0), "r");
  page_real = page_dup(1);
  if (!freopen(PAGE_NOTHING, "r", stdin)) fclose(stdin);
  for (int i = 0; i < 2; i++) page_papers[i].to = page_dup(i + 1);
  atexit(page_all);
#ifdef __GLIBC__
  struct page_ways how = {0, page_keep, 0, 0};
  FILE *out = page_cookie(&page_papers[0], "w", how), *err = page_cookie(&page_papers[1], "w", how);
  if (out) { setvbuf(out, NULL, _IONBF, 0); stdout = out; }
  if (err) { setvbuf(err, NULL, _IONBF, 0); stderr = err; }
#else
  setvbuf(stdout, NULL, _IOLBF, 1 << 16);
#endif
  page_next();
  page_line[strcspn(page_line, "\\r\\n")] = 0;
  strncpy(page_token, page_line, sizeof page_token - 1);
  page_listen();
  page_put("\\n@", 2); page_put(page_token, strlen(page_token)); page_put(" ready\\n", 7);
}
`;
var TREE = `static struct TreeNode* page_tree(void) {
  int n = 0, room = 64;
  struct TreeNode **all = malloc(room * sizeof *all), *root = NULL;
  page_at++;
  for (int i = 0; page_more(); i++) {
    if (*page_at == 'n') { page_at += 4; continue; }
    struct TreeNode* x = malloc(sizeof *x);
    x->value = (int)page_whole(); x->left = x->right = NULL;
    if (!i) root = x; else if (i % 2) all[(i - 1) / 2]->left = x; else all[(i - 1) / 2]->right = x;
    if (n == room) all = realloc(all, (room *= 2) * sizeof *all);
    all[n++] = x;
  }
  free(all);
  return root;
}
static void page_showTree(struct TreeNode* x) {
  int n = 1, room = 64, real = 0;
  struct TreeNode** all = malloc(room * sizeof *all);
  all[0] = x;
  for (int i = 0; i < n && i < 400000; i++) if (all[i]) { real = i + 1; if (n + 2 > room) all = realloc(all, (room *= 2) * sizeof *all); struct TreeNode* at = all[i]; all[n++] = at->left; all[n++] = at->right; }
  page_add("[", 1);
  for (int i = 0; i < real; i++) { if (i) page_add(",", 1); if (all[i]) page_showInt(all[i]->value); else page_word("null"); }
  page_add("]", 1);
  free(all);
}
PAGE_LIST(Tree, struct TreeNode*, page_tree(), page_showTree)
`;
var LIST = `static struct ListNode* page_ring(int ring) {
  struct ListNode *head = NULL, *last = NULL, *x;
  if (ring) { page_at++; page_more(); }
  page_at++;
  while (page_more()) { x = malloc(sizeof *x); x->value = (int)page_whole(); x->next = NULL; if (last) last->next = x; else head = x; last = x; }
  if (ring) { page_more(); if (*page_at == 'n') page_at += 4; else { int back = (int)page_whole(); for (x = head; back--; ) x = x->next; last->next = x; } page_more(); }
  return head;
}
static struct ListNode* page_chain(void) { return page_ring(0); }
static void page_showChain(struct ListNode* x) { page_add("[", 1); for (int i = 0; x && i < 250000; i++, x = x->next) { if (i) page_add(",", 1); page_showInt(x->value); } page_add("]", 1); }
PAGE_LIST(Chain, struct ListNode*, page_chain(), page_showChain)
`;
var KIND = { int: ["Int", "(int)page_whole()", "page_showInt"], long: ["Long", "page_whole()", "page_showLong"], double: ["Point", "page_point()", "page_showPoint"], bool: ["Bool", "page_bool()", "page_showBool"], string: ["Text", "page_text()", "page_showText"], char: ["Char", "page_char()", "page_showChar"], tree: ["Tree", "page_tree()", "page_showTree"], list: ["Chain", "page_chain()", "page_showChain"], ring: ["Chain", "page_ring(1)", "page_showChain"] };
var type = FORMS.c.type;
var take = (k, t) => {
  const { base, depth } = typeOf(t), [name, read5] = KIND[base];
  if (!depth)
    return `page_more(); ${type(t)} ${k} = ${read5};`;
  return depth === 1 ? `page_more(); int ${k}Size; ${type(t)} ${k} = page_list${name}(&${k}Size);` : `page_more(); int ${k}Size, *${k}ColSize; ${type(t)} ${k} = page_grid${name}(&${k}Size, &${k}ColSize);`;
};
var pass = ([k, t]) => [k, `${k}Size`, `${k}ColSize`].slice(0, typeOf(t).depth + 1).join(", ");
var show = (t, k, n, ns) => {
  const { base, depth } = typeOf(t), name = KIND[base][0];
  return depth === 2 ? `page_showGrid${name}(${k}, ${n}, ${ns});` : depth ? `page_showList${name}(${k}, ${n});` : `${KIND[base][2]}(${k});`;
};
var back = (t) => t === "void" ? [] : ["&page_size", "&page_sizes"].slice(0, given(t).length);
function build({ problem, code }) {
  const { call } = problem, tree2 = uses(problem, "tree"), list2 = uses(problem, "list") || uses(problem, "ring"), fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t, k]), own = small(call.name), same2 = stays(problem);
  const types = [...fields.map(([, t]) => t), call.gives, ...doesOf(problem).flatMap(([, takes, gives]) => [...takes.map(([, t]) => t), gives])].filter((t) => t && t !== "void").map(typeOf);
  const lists = ["int", "long", "double", "bool", "string", "char"].filter((b) => types.some((t) => t.base === b && t.depth)).map((b) => `PAGE_LIST(${KIND[b][0]}, ${type(b)}, ${KIND[b][1]}, ${KIND[b][2]})
`).join("");
  const grids = [...new Set(types.filter((t) => t.depth > 1).map((t) => t.base))].map((b) => `PAGE_GRID(${KIND[b][0]}, ${type(b)})
`).join("");
  const reads = fields.map(([k, t]) => `  ${take(k, t)}`).join("\n"), sizes = "  int page_size = 0, *page_sizes = NULL;\n";
  const body = isClass(problem) ? `${sizes}${reads}
  page_word("="); page_add("[", 1);
  page_more(); page_at++;
  page_go();
  ${call.name}* page_it = ${own}Create(${fields.map(pass).join(", ")});
  page_rest();
  while (page_more()) {
    page_at++; page_more();
    char* page_verb = page_text();
    if (page_n > 2) page_add(",", 1);
    page_size = 0; page_sizes = NULL;
${callsOf(doesOf(problem), (verb, takes, gives) => {
    const args2 = takes.map(([k, t]) => [`${k}_`, t]), run = `${own}${verb[0].toUpperCase()}${verb.slice(1)}(${["page_it", ...args2.map(pass), ...back(gives)].join(", ")})`;
    return [`if (!strcmp(page_verb, "${verb}")) {`, ...args2.map(([k, t]) => `  ${take(k, t)}`), gives === "void" ? `  page_go(); ${run}; page_rest(); page_word("null");` : `  page_go(); ${type(gives)} page_got = ${run}; page_rest(); ${show(gives, "page_got", "page_size", "page_sizes")}`, "}"];
  }, "    ", " else ")}
    page_more();
  }
  page_add("]", 1);
  page_say();` : `${sizes}${reads}
${same2.map((k, i) => {
    const [name, t] = fields.find((f) => f[2] === k);
    return `  ${show(t, name, `${name}Size`, `${name}ColSize`)} page_add("", 1); char* page_was${i} = page_out; page_out = NULL; page_n = page_most = 0;
`;
  }).join("")}  page_go();
  ${type(call.gives)} page_got = ${call.name}(${[...fields.map(pass), ...back(call.gives)].join(", ")});
  page_rest();
${same2.map((k, i) => {
    const [name, t] = fields.find((f) => f[2] === k);
    return `  ${show(t, name, `${name}Size`, `${name}ColSize`)} page_add("", 1); if (strcmp(page_was${i}, page_out)) { page_n = 0; page_word("~${k}"); page_say(); return; } page_n = 0;
`;
  }).join("")}  page_word("=");
  ${show(call.gives, "page_got", "page_size", "page_sizes")}
  page_say();`;
  return `${nodesOf("c", problem)}#line 1 "your-code"
${code}

// \u2500\u2500 Added by the page \u2500\u2500
#pragma GCC optimize("O1")
${PAGE}${tree2 ? TREE : ""}${list2 ? LIST : ""}${lists}${grids}${START}static void page_test(void) {
${body}
}
int main(void) {
  page_begin();
  while (page_next()) page_test();
  return 0;
}
`;
}

// src/algorithms/code/judge/cpp.js
var HEAD = `#include <bits/stdc++.h>
extern "C" int page_dup(int) __asm__("dup");
extern "C" long long page_write(int, const void*, std::size_t) __asm__("write");
#ifndef _WIN32
extern "C" int page_limit(int, unsigned long long*) __asm__("getrlimit");
#endif
`;
var PAGE2 = (tree2, list2) => `#pragma GCC push_options
#pragma GCC optimize("O1")
namespace page_ {
${tree2 ? "void read(TreeNode*& x);\nvoid show(std::string& out, TreeNode* x);\n" : ""}${list2 ? "void read(ListNode*& x);\nvoid show(std::string& out, ListNode* x);\n" : ""}typedef std::chrono::steady_clock Clock;
std::FILE* in = nullptr;
std::string line, token;
const char* at = nullptr;
int real = 1;
bool runs = false;
long long spent = 0;
Clock::time_point from, since;
long long between(Clock::time_point a, Clock::time_point b) { return std::chrono::duration_cast<std::chrono::nanoseconds>(b - a).count(); }
void go() { runs = true; from = Clock::now(); }
void rest() { Clock::time_point now = Clock::now(); if (runs) spent += between(from, now); runs = false; }
bool next() {
  static char some[65536];
  line.clear();
  while (std::fgets(some, sizeof some, in)) { line += some; if (line[line.size() - 1] == '\\n') break; }
  since = Clock::now();
  spent = 0;
  at = line.c_str() + 1;
  return line.size() > 1;
}
void pour(int to, const char* s, std::size_t n) { while (n > 0) { long long k = (long)page_write(to, s, n); if (k <= 0) break; s += k; n -= k; } }
void put(const char* s, std::size_t n) { pour(real, s, n); }
// What the solution prints. Each way out of the program costs time, and endl asks for one with every line.
// The first lines of a test go out at once, later ones together.
struct Paper : std::streambuf {
  int to, lines;
  std::size_t n;
  std::atomic_flag busy = ATOMIC_FLAG_INIT;
  char held[4096];
  explicit Paper(int to) : to(to), lines(0), n(0) {}
  void out() { std::size_t k = n; n = 0; pour(to, held, k); }
  void line() { if (lines < ${AT_ONCE}) { lines++; out(); } }
  void keep(const char* s, std::size_t k) {
    while (busy.test_and_set(std::memory_order_acquire)) {}
    bool ends = k && s[k - 1] == '\\n';
    while (k > 0) { if (n == sizeof held) out(); std::size_t part = std::min(k, sizeof held - n); std::memcpy(held + n, s, part); n += part; s += part; k -= part; }
    if (ends) line();
    busy.clear(std::memory_order_release);
  }
  int overflow(int c) { if (c != EOF) { char one = (char)c; keep(&one, 1); } return 0; }
  std::streamsize xsputn(const char* s, std::streamsize k) { keep(s, k); return k; }
  int sync() { while (busy.test_and_set(std::memory_order_acquire)) {} if (n) line(); busy.clear(std::memory_order_release); return 0; }
};
Paper* papers[2] = {nullptr, nullptr}; // never given back: the last words come after everything else has ended
void all_out() { for (Paper* p : papers) if (p) { p->out(); p->lines = 0; } }
void say(const std::string& text) {
  long long whole = between(since, Clock::now());
  std::cout.flush(); std::cerr.flush(); std::fflush(stdout);
  all_out();
  std::string all = "\\n@" + token + " " + std::to_string(spent / 1000) + " " + std::to_string(whole / 1000) + " " + text + "\\n";
  put(all.data(), all.size());
}

// Reading: the types are known, so this is all the JSON there is.
bool more() { if (*at == ',') at++; if (*at == ']') { at++; return false; } return true; }
void open() { at++; }
void read(int& x) { char* end; x = (int)std::strtoll(at, &end, 10); at = end; }
void read(long long& x) { char* end; x = std::strtoll(at, &end, 10); at = end; }
void read(double& x) { char* end; x = std::strtod(at, &end); at = end; }
void read(bool& x) { x = *at == 't'; at += x ? 4 : 5; }
unsigned four() { unsigned n = 0; for (int i = 0; i < 4; i++) { char c = *at++; n = n * 16 + (c <= '9' ? c - '0' : (c | 32) - 'a' + 10); } return n; }
void letter(std::string& s, unsigned c) {
  if (c < 128) s += (char)c;
  else if (c < 2048) { s += (char)(192 | c >> 6); s += (char)(128 | (c & 63)); }
  else if (c < 65536) { s += (char)(224 | c >> 12); s += (char)(128 | (c >> 6 & 63)); s += (char)(128 | (c & 63)); }
  else { s += (char)(240 | c >> 18); s += (char)(128 | (c >> 12 & 63)); s += (char)(128 | (c >> 6 & 63)); s += (char)(128 | (c & 63)); }
}
void read(std::string& x) {
  x.clear();
  for (at++; *at != '"';) {
    if (*at != '\\\\') { x += *at++; continue; }
    char c = at[1];
    at += 2;
    if (c == 'u') { unsigned n = four(); if (n >= 0xd800 && n < 0xdc00 && *at == '\\\\') { at += 2; n = 0x10000 + ((n & 1023) << 10) + (four() & 1023); } letter(x, n); }
    else x += c == 'n' ? '\\n' : c == 't' ? '\\t' : c == 'r' ? '\\r' : c == 'b' ? '\\b' : c == 'f' ? '\\f' : c;
  }
  at++;
}
void read(char& x) { std::string s; read(s); x = s.empty() ? ' ' : s[0]; }
template <class T> void read(std::vector<T>& x) { x.clear(); for (open(); more();) { T y = T(); read(y); x.push_back(std::move(y)); } }

// Writing
void show(std::string& out, bool x) { out += x ? "true" : "false"; }
void show(std::string& out, int x) { out += std::to_string(x); }
void show(std::string& out, long x) { out += std::to_string(x); }
void show(std::string& out, long long x) { out += std::to_string(x); }
void show(std::string& out, unsigned x) { out += std::to_string(x); }
void show(std::string& out, unsigned long x) { out += std::to_string(x); }
void show(std::string& out, unsigned long long x) { out += std::to_string(x); }
void show(std::string& out, double x) { char some[40]; if (x - x != 0) out += "null"; else { std::snprintf(some, sizeof some, "%.15g", x); out += some; } }
void show(std::string& out, const std::string& x) {
  out += '"';
  for (char c : x) { if (c == '"' || c == '\\\\') { out += '\\\\'; out += c; } else if ((unsigned char)c > 31) out += c; else { char odd[8]; std::snprintf(odd, sizeof odd, "\\\\u%04x", (unsigned)(unsigned char)c); out += odd; } }
  out += '"';
}
void show(std::string& out, char x) { show(out, std::string(1, x)); }
template <class A, class B> void show(std::string& out, const std::pair<A, B>& x);
template <class T> void show(std::string& out, const std::vector<T>& x) { out += '['; bool first = true; for (T y : x) { if (!first) out += ','; first = false; show(out, y); } out += ']'; }
template <class A, class B> void show(std::string& out, const std::pair<A, B>& x) { out += '['; show(out, x.first); out += ','; show(out, x.second); out += ']'; }
`;
var START2 = `template <class T> std::string text(const T& x) { std::string out; show(out, x); return out; }
void fault(const char* kind, const char* words) { rest(); std::string s; show(s, std::string(words).substr(0, 600)); say(std::string("!") + kind + " 0 " + s); }
#ifndef _WIN32
const char* top = nullptr;
unsigned long long room = 0;
const char* digits(unsigned long long n) { static char d[24]; char* p = d + 23; *p = 0; do *--p = '0' + n % 10; while (n /= 10); return p; }
// Only what is allowed in here: no memory is taken and nothing is flushed.
void fell(int sig, siginfo_t* info, void*) {
  const char* where = (const char*)info->si_addr;
  bool deep = sig == SIGSEGV && where < top && (unsigned long long)(top - where) < room + (1 << 20);
  const char* why = deep ? "deep 0 \\"\\"" : sig == SIGFPE ? "error 0 \\"It divided by zero.\\"" : sig == SIGILL || sig == SIGTRAP ? "error 0 \\"It divided by zero, or came to a place that no run may reach.\\"" : sig == SIGABRT ? "error 0 \\"The program was ended by its own library: an error that nobody caught, or memory that was given back twice.\\"" : "error 0 \\"It used memory that is not its own: a place outside a list, or a pointer that leads nowhere.\\"";
  rest();
  all_out();
  put("\\n@", 2); put(token.data(), token.size()); put(" ", 1);
  const char* n = digits(spent / 1000); put(n, std::strlen(n)); put(" ", 1); put(n, std::strlen(n)); put(" !", 2);
  put(why, std::strlen(why)); put("\\n", 1);
  std::_Exit(70);
}
void listen() {
  static char stack[65536];
  stack_t own = stack_t();
  own.ss_sp = stack; own.ss_size = sizeof stack;
  sigaltstack(&own, nullptr);
  struct sigaction act = {};
  act.sa_sigaction = fell; act.sa_flags = SA_SIGINFO | SA_ONSTACK | SA_RESETHAND;
  for (int sig : {SIGSEGV, SIGBUS, SIGFPE, SIGABRT, SIGILL, SIGTRAP}) sigaction(sig, &act, nullptr);
  unsigned long long most[2] = {0, 0};
  page_limit(3, most); // 3: the stack
  room = most[0] > 1ull << 33 ? 1ull << 33 : most[0];
  char here; top = &here + 4096;
}
const char* const NOTHING = "/dev/null";
#else
void listen() {}
const char* const NOTHING = "NUL";
#endif
void begin() {
  std::cout.flush(); std::fflush(stdout);
  for (int i = 0; i < 2; i++) papers[i] = new Paper(page_dup(i + 1));
  std::ios::sync_with_stdio(false); // it works once only, so a solution that says it too changes nothing
  std::cout.rdbuf(papers[0]); std::cerr.rdbuf(papers[1]); std::clog.rdbuf(papers[1]);
  std::cerr << std::nounitbuf;
  std::atexit(all_out);
#ifdef __GLIBC__
  // printf writes on the same paper, so that both keep their order.
  cookie_io_functions_t how = {nullptr, [](void* to, const char* s, std::size_t k) -> ssize_t { ((Paper*)to)->keep(s, k); return k; }, nullptr, nullptr};
  if (std::FILE* f = ::fopencookie(papers[0], "w", how)) { std::setvbuf(f, nullptr, _IONBF, 0); stdout = f; }
  if (std::FILE* f = ::fopencookie(papers[1], "w", how)) { std::setvbuf(f, nullptr, _IONBF, 0); stderr = f; }
#else
  std::setvbuf(stdout, nullptr, _IOLBF, 1 << 16);
#endif
  in = ::fdopen(page_dup(0), "r");
  real = page_dup(1);
  if (!std::freopen(NOTHING, "r", stdin)) std::fclose(stdin);
  next();
  token = line.substr(0, line.find_last_not_of("\\r\\n") + 1);
  listen();
  std::string all = "\\n@" + token + " ready\\n";
  put(all.data(), all.size());
}
}
`;
var TREE2 = `void read(TreeNode*& x) {
  std::vector<TreeNode*> all;
  x = nullptr;
  open();
  for (std::size_t i = 0; more(); i++) {
    if (*at == 'n') { at += 4; continue; }
    int v; read(v);
    TreeNode* n = new TreeNode(v);
    if (i == 0) x = n; else if (i % 2) all[(i - 1) / 2]->left = n; else all[(i - 1) / 2]->right = n;
    all.push_back(n);
  }
}
void show(std::string& out, TreeNode* x) {
  std::vector<TreeNode*> all(1, x);
  std::size_t real = 0;
  for (std::size_t i = 0; i < all.size() && i < 400000; i++) if (all[i]) { real = i + 1; TreeNode *l = all[i]->left, *r = all[i]->right; all.push_back(l); all.push_back(r); }
  out += '[';
  for (std::size_t i = 0; i < real; i++) { if (i) out += ','; if (all[i]) out += std::to_string(all[i]->value); else out += "null"; }
  out += ']';
}
`;
var LIST2 = `ListNode* chain(int back, const std::vector<int>& values) {
  std::vector<ListNode*> all;
  for (int v : values) { all.push_back(new ListNode(v)); if (all.size() > 1) all[all.size() - 2]->next = all.back(); }
  if (back >= 0) all.back()->next = all[back];
  return all.empty() ? nullptr : all[0];
}
void read(ListNode*& x) { std::vector<int> v; read(v); x = chain(-1, v); }
void ring(ListNode*& x) { std::vector<int> v; int back = -1; open(); more(); read(v); more(); if (*at == 'n') at += 4; else read(back); more(); x = chain(back, v); }
void show(std::string& out, ListNode* x) { out += '['; for (int i = 0; x && i < 250000; i++, x = x->next) { if (i) out += ','; out += std::to_string(x->value); } out += ']'; }
`;
var type2 = (t) => {
  const { base, depth } = typeOf(t);
  return `${"std::vector<".repeat(depth)}${base === "string" ? "std::" : ""}${FORMS.cpp.type(base)}${">".repeat(depth)}`;
};
var NEW = { int: " = 0", long: " = 0", double: " = 0", bool: " = false", char: " = ' '", tree: " = nullptr", list: " = nullptr", ring: " = nullptr" };
var take2 = (k, t) => {
  const { base, depth } = typeOf(t);
  return `page_::more(); ${type2(t)} ${k}${depth ? "" : NEW[base] ?? ""}; page_::${base === "ring" ? "ring" : "read"}(${k});`;
};
function cpp({ problem, code }) {
  const { call } = problem, same2 = stays(problem), fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t, k]), names = fields.map(([k]) => k).join(", ");
  const tree2 = uses(problem, "tree"), list2 = uses(problem, "list") || uses(problem, "ring");
  const reads = fields.map(([k, t]) => `  ${take2(k, t)}`).join("\n");
  const body = isClass(problem) ? `${reads}
  std::string out = "[", verb;
  page_::more(); page_::open();
  page_::go();
  ${call.name} it${names && `(${names})`};
  page_::rest();
  while (page_::more()) {
    page_::open(); page_::more(); page_::read(verb);
    if (out.size() > 1) out += ',';
${callsOf(doesOf(problem), (verb, takes, gives) => {
    const list3 = takes.map(([k, t]) => [`${k}_`, t]);
    return [`if (verb == "${verb}") {`, ...list3.map(([k, t]) => `  ${take2(k, t)}`), `  page_::go(); ${gives === "void" ? "" : "auto got = "}it.${verb}(${list3.map(([k]) => k).join(", ")}); page_::rest(); ${gives === "void" ? 'out += "null"' : "page_::show(out, got)"};`, "}"];
  }, "    ", " else ")}
    page_::more();
  }
  page_::say("=" + out + "]");` : `${reads}
${same2.map((k, i) => `  std::string was${i} = page_::text(${k}_);
`).join("")}  page_::go();
  auto got = ${inSolution(code, /\b(?:class|struct)\s+Solution\b/) ? "Solution()." : ""}${call.name}(${names});
  page_::rest();
${same2.map((k, i) => `  if (page_::text(${k}_) != was${i}) { page_::say("~${k}"); return; }
`).join("")}  page_::say("=" + page_::text(got));`;
  return `${HEAD}${nodesOf("cpp", problem)}${PAGE2(tree2, list2)}${tree2 ? TREE2 : ""}${list2 ? LIST2 : ""}${START2}#pragma GCC pop_options
#line 1 "your-code"
${code}

// \u2500\u2500 Added by the page \u2500\u2500
#pragma GCC optimize("O1")
static void page_test() {
${body}
}
signed main() {
  page_::begin();
  while (page_::next()) {
    try { page_test(); }
    catch (const std::bad_alloc&) { page_::fault("memory", ""); }
    catch (const std::exception& e) { page_::fault("error", e.what()); }
    catch (...) { page_::fault("error", "Something was thrown that is no std::exception."); }
  }
}
`;
}

// src/algorithms/code/judge/csharp.js
var F = FORMS.csharp;
var type3 = F.type;
var G = "global::System";
var PAGE3 = (lines2, tree2, list2) => `static class Page_ {
  static ${G}.IO.Stream to;
  static ${G}.IO.StreamReader input;
  static string token, line;
  public static int at;
  static bool runs;
  static long spent, since, start;

  static long Now() => ${G}.Diagnostics.Stopwatch.GetTimestamp();
  static long Micro(long ticks) => (long)(ticks * 1000000.0 / ${G}.Diagnostics.Stopwatch.Frequency);
  // What the solution prints. Each way out of the program costs time: the first lines of a test go out at once, later ones together.
  class Paper : ${G}.IO.Stream {
    readonly ${G}.IO.Stream to;
    readonly byte[] held = new byte[4096];
    int n, lines;
    public Paper(${G}.IO.Stream to) { this.to = to; }
    void Out() { lock (held) { int k = n; n = 0; if (k > 0) { to.Write(held, 0, k); to.Flush(); } } }
    public void Pour() { Out(); lines = 0; }
    public override void Flush() { if (lines < ${AT_ONCE}) { lines++; Out(); } }
    public override void Write(byte[] some, int from, int k) {
      lock (held) { while (k > 0) { if (n == held.Length) Out(); int part = ${G}.Math.Min(k, held.Length - n); ${G}.Buffer.BlockCopy(some, from, held, n, part); n += part; from += part; k -= part; } }
    }
    public override bool CanRead => false;
    public override bool CanSeek => false;
    public override bool CanWrite => true;
    public override long Length => throw new ${G}.NotSupportedException();
    public override long Position { get => throw new ${G}.NotSupportedException(); set => throw new ${G}.NotSupportedException(); }
    public override int Read(byte[] some, int from, int k) => throw new ${G}.NotSupportedException();
    public override long Seek(long to, ${G}.IO.SeekOrigin from) => throw new ${G}.NotSupportedException();
    public override void SetLength(long k) => throw new ${G}.NotSupportedException();
  }
  static readonly Paper Out = new Paper(${G}.Console.OpenStandardOutput()), Err = new Paper(${G}.Console.OpenStandardError());
  public static void Put(string text) { byte[] all = new ${G}.Text.UTF8Encoding(false).GetBytes("\\n@" + token + " " + text + "\\n"); to.Write(all, 0, all.Length); to.Flush(); }
  public static void Begin() {
    var plain = new ${G}.Text.UTF8Encoding(false);
    input = new ${G}.IO.StreamReader(${G}.Console.OpenStandardInput(), plain, false, 65536);
    to = ${G}.Console.OpenStandardOutput();
    ${G}.Console.SetIn(${G}.IO.TextReader.Null);
    ${G}.Console.SetOut(new ${G}.IO.StreamWriter(Out, plain) { AutoFlush = true });
    ${G}.Console.SetError(new ${G}.IO.StreamWriter(Err, plain) { AutoFlush = true });
    token = input.ReadLine();
    Put("ready");
  }
  public static bool Next() { line = input.ReadLine(); since = Now(); spent = 0; at = 1; return !string.IsNullOrEmpty(line); }
  public static void Go() { runs = true; start = Now(); }
  public static void Rest() { long now = Now(); if (runs) spent += now - start; runs = false; }
  public static void Say(string text) { long whole = Now() - since; Out.Pour(); Err.Pour(); Put(Micro(spent) + " " + Micro(whole) + " " + text); }
  public static void Fault(${G}.Exception e) {
    Rest();
    int place = 0;
    // The compiler lets all such mistakes of a method jump to one place at its end, so the line would be a wrong one.
    string name = null;
    foreach (var f in new ${G}.Diagnostics.StackTrace(e, true).GetFrames()) if (place == 0 && f.GetFileLineNumber() > 0 && f.GetFileLineNumber() <= ${lines2}) { place = f.GetFileLineNumber(); name = f.GetMethod()?.Name; }
    bool shared = e is ${G}.IndexOutOfRangeException || e is ${G}.ArithmeticException;
    if (shared) place = 0;
    string words = e.GetType().Name + ": " + e.Message + (shared && name != null ? " It happened in " + name + "." : "");
    var text = new ${G}.Text.StringBuilder();
    Show(text, words.Length > 600 ? words.Substring(0, 600) : words);
    Say("!" + (e is ${G}.OutOfMemoryException ? "memory" : "error") + " " + place + " " + text);
  }

  public static bool More() { if (line[at] == ',') at++; if (line[at] == ']') { at++; return false; } return true; }
  static long Whole() {
    bool minus = line[at] == '-';
    if (minus) at++;
    long x = 0;
    for (; line[at] >= '0' && line[at] <= '9'; at++) x = x * 10 + line[at] - '0';
    return minus ? -x : x;
  }
  public static string Text() {
    var all = new ${G}.Text.StringBuilder();
    for (at++; line[at] != '"'; at++) {
      char c = line[at];
      if (c != '\\\\') { all.Append(c); continue; }
      c = line[++at];
      if (c == 'u') { all.Append((char)${G}.Convert.ToInt32(line.Substring(at + 1, 4), 16)); at += 4; }
      else all.Append(c == 'n' ? '\\n' : c == 't' ? '\\t' : c == 'r' ? '\\r' : c == 'b' ? '\\b' : c == 'f' ? '\\f' : c);
    }
    at++;
    return all.ToString();
  }
  public static object Read(${G}.Type type) {
    if (type == typeof(int)) return (int)Whole();
    if (type == typeof(long)) return Whole();
    if (type == typeof(bool)) { bool yes = line[at] == 't'; at += yes ? 4 : 5; return yes; }
    if (type == typeof(double)) { int first = at; while (line[at] != ',' && line[at] != ']') at++; return double.Parse(line.Substring(first, at - first), ${G}.Globalization.CultureInfo.InvariantCulture); }
    if (type == typeof(string)) return Text();
    if (type == typeof(char)) { string s = Text(); return s.Length == 0 ? ' ' : s[0]; }
${tree2 ? "    if (type == typeof(TreeNode)) return Tree();\n" : ""}${list2 ? "    if (type == typeof(ListNode)) return Chain((int[])Read(typeof(int[])), -1);\n" : ""}    at++;
    if (type == typeof(int[])) { var row = new ${G}.Collections.Generic.List<int>(); while (More()) row.Add((int)Whole()); return row.ToArray(); }
    var all = new ${G}.Collections.Generic.List<object>();
    while (More()) all.Add(Read(type.GetElementType()));
    var list = ${G}.Array.CreateInstance(type.GetElementType(), all.Count);
    for (int i = 0; i < all.Count; i++) list.SetValue(all[i], i);
    return list;
  }

  public static void Show(${G}.Text.StringBuilder to, object x) {
    if (x == null) to.Append("null");
    else if (x is int[] row) { to.Append('['); for (int i = 0; i < row.Length; i++) { if (i > 0) to.Append(','); to.Append(row[i]); } to.Append(']'); }
    else if (x is bool b) to.Append(b ? "true" : "false");
    else if (x is double || x is float) { double d = ${G}.Convert.ToDouble(x); to.Append(d - d != 0 ? "null" : d.ToString("R", ${G}.Globalization.CultureInfo.InvariantCulture)); }
    else if (x is string s) {
      to.Append('"');
      foreach (char c in s) { if (c == '"' || c == '\\\\') to.Append('\\\\').Append(c); else if (c < 32 || c >= 0xd800 && c < 0xe000) to.Append("\\\\u").Append(((int)c).ToString("x4")); else to.Append(c); }
      to.Append('"');
    }
${tree2 ? `    else if (x is TreeNode root) {
      var all = new ${G}.Collections.Generic.List<TreeNode> { root };
      int last = 0;
      for (int i = 0; i < all.Count && i < 400000; i++) if (all[i] != null) { last = i + 1; all.Add(all[i].left); all.Add(all[i].right); }
      to.Append('[');
      for (int i = 0; i < last; i++) { if (i > 0) to.Append(','); if (all[i] == null) to.Append("null"); else to.Append(all[i].value); }
      to.Append(']');
    }
` : ""}${list2 ? `    else if (x is ListNode head) {
      to.Append('[');
      for (int i = 0; head != null && i < 250000; i++, head = head.next) { if (i > 0) to.Append(','); to.Append(head.value); }
      to.Append(']');
    }
` : ""}    else if (x is ${G}.Runtime.CompilerServices.ITuple t) { to.Append('['); for (int i = 0; i < t.Length; i++) { if (i > 0) to.Append(','); Show(to, t[i]); } to.Append(']'); }
    else if (x is ${G}.Collections.IEnumerable list) { to.Append('['); bool first = true; foreach (object y in list) { if (!first) to.Append(','); first = false; Show(to, y); } to.Append(']'); }
    else if (x is char) Show(to, x.ToString());
    else if (x is ${G}.IFormattable n) to.Append(n.ToString(null, ${G}.Globalization.CultureInfo.InvariantCulture));
    else Show(to, x.ToString());
  }
  public static string Text(object x) { var to = new ${G}.Text.StringBuilder(); Show(to, x); return to.ToString(); }
${tree2 ? `  static TreeNode Tree() {
    var all = new ${G}.Collections.Generic.List<TreeNode>();
    at++;
    for (int i = 0; More(); i++) {
      if (line[at] == 'n') { at += 4; continue; }
      var n = new TreeNode((int)Whole());
      if (i > 0) { var up = all[(i - 1) / 2]; if (i % 2 == 1) up.left = n; else up.right = n; }
      all.Add(n);
    }
    return all.Count == 0 ? null : all[0];
  }
` : ""}${list2 ? `  static ListNode Chain(int[] values, int back) {
    var all = new ListNode[values.Length];
    for (int i = 0; i < all.Length; i++) { all[i] = new ListNode(values[i]); if (i > 0) all[i - 1].next = all[i]; }
    if (back >= 0) all[all.Length - 1].next = all[back];
    return all.Length == 0 ? null : all[0];
  }
  public static ListNode Ring() {
    at++; More();
    var values = (int[])Read(typeof(int[]));
    More();
    int back = -1;
    if (line[at] == 'n') at += 4; else back = (int)Whole();
    More();
    return Chain(values, back);
  }
` : ""}}
`;
var take3 = (k, t) => `Page_.More(); ${type3(t)} ${k} = ${typeOf(t).base === "ring" ? "Page_.Ring()" : `(${type3(t)})Page_.Read(typeof(${type3(t)}))`};`;
function build2({ problem, code }) {
  const { call } = problem, fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t]), names = fields.map(([k]) => k).join(", "), same2 = stays(problem), list2 = uses(problem, "list") || uses(problem, "ring");
  const bare = code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""), has = (name2) => new RegExp(`\\b${name2}\\s*\\(`).test(bare);
  const name = !has(F.name(call.name)) && has(call.name) ? call.name : F.name(call.name), at = new RegExp(`\\bstatic\\b[^;{}()]*\\b${name}\\s*\\(`).test(bare) ? "Solution" : "new Solution()";
  const reads = fields.map(([k, t]) => `    ${take3(k, t)}
`).join("");
  const body = isClass(problem) ? `${reads}    var got = new ${G}.Text.StringBuilder("=[");
    Page_.More(); Page_.at++;
    Page_.Go();
    var it = new ${call.name}(${names});
    Page_.Rest();
    while (Page_.More()) {
      Page_.at++; Page_.More();
      string verb = Page_.Text();
      if (got.Length > 2) got.Append(',');
${callsOf(doesOf(problem), (verb, takes, gives) => {
    const run = `it.${F.verb(verb)}(${takes.map(([k]) => `${k}_`).join(", ")})`;
    return [`if (verb == "${verb}") {`, ...takes.map(([k, t]) => `  ${take3(`${k}_`, t)}`), gives === "void" ? `  Page_.Go(); ${run}; Page_.Rest(); got.Append("null");` : `  Page_.Go(); var one = ${run}; Page_.Rest(); Page_.Show(got, one);`, "}"];
  }, "      ", " else ")}
      Page_.More();
    }
    Page_.Say(got.Append(']').ToString());
` : `${reads}${same2.map((k, i) => `    string was${i} = Page_.Text((object)${k}_);
`).join("")}    Page_.Go();
    var got = ${at}.${name}(${names});
    Page_.Rest();
${same2.map((k, i) => `    if (Page_.Text((object)${k}_) != was${i}) { Page_.Say("~${k}"); return; }
`).join("")}    Page_.Say("=" + Page_.Text((object)got));
`;
  return `${code}

// \u2500\u2500 Added by the page \u2500\u2500
${nodesOf("csharp", problem)}${PAGE3(code.split("\n").length, uses(problem, "tree"), list2)}static class Main_ {
  static void Test() {
${body}  }
  static void Run() {
    Page_.Begin();
    while (Page_.Next()) {
      try { Test(); }
      catch (${G}.Exception e) { Page_.Fault(e); }
    }
  }
  static void Main() {
    var one = new ${G}.Threading.Thread(Run, 64 << 20);
    one.Start();
    one.Join();
    ${G}.Environment.Exit(0);
  }
}
`;
}

// src/algorithms/code/judge/go.js
var IMPORTS = ["bufio", "encoding/json", "fmt", "os", "reflect", "runtime", "runtime/debug", "strconv", "strings", "time", "unicode/utf8"].map((p) => `import page_${p.split("/").pop()} "${p}"`).join("; ");
var HEAD2 = /^((?:\s|\/\/[^\n]*(?=\n)|\/\*[\s\S]*?\*\/)*)package[ \t]+\w+/;
var PAGE4 = (lines2, tree2, list2) => `
var page_in = page_bufio.NewReaderSize(page_os.Stdin, 65536)
var page_out = page_os.Stdout
var page_line []byte
var page_token string
var page_at int
var page_runs bool
var page_spent page_time.Duration
var page_from, page_since page_time.Time

func page_next() bool {
	page_line, _ = page_in.ReadBytes('\\n')
	page_since, page_spent, page_at = page_time.Now(), 0, 1
	return len(page_line) > 2
}
func page_go() { page_runs, page_from = true, page_time.Now() }
func page_rest() {
	if page_runs {
		page_spent += page_time.Since(page_from)
	}
	page_runs = false
}
func page_put(text string) { page_out.WriteString("\\n@" + page_token + " " + text + "\\n") }
func page_say(text string) {
	page_put(page_fmt.Sprintf("%d %d %s", page_spent.Microseconds(), page_time.Since(page_since).Microseconds(), text))
}
func page_fault(e any) {
	page_rest()
	line, where := 0, make([]uintptr, 64)
	frames := page_runtime.CallersFrames(where[:page_runtime.Callers(2, where)])
	for more := true; more && line == 0; {
		var f page_runtime.Frame
		f, more = frames.Next()
		if page_strings.HasSuffix(f.File, "main.go") && f.Line <= ${lines2} {
			line = f.Line
		}
	}
	text := page_fmt.Sprint(e)
	if len(text) > 600 {
		text = text[:600]
	}
	page_say(page_fmt.Sprintf("!error %d %s", line, page_text(text)))
}

func page_more() bool {
	if page_line[page_at] == ',' {
		page_at++
	}
	if page_line[page_at] == ']' {
		page_at++
		return false
	}
	return true
}
func page_whole() int64 {
	minus := page_line[page_at] == '-'
	if minus {
		page_at++
	}
	var x int64
	for ; page_line[page_at] >= '0' && page_line[page_at] <= '9'; page_at++ {
		x = x*10 + int64(page_line[page_at]-'0')
	}
	if minus {
		return -x
	}
	return x
}
func page_int() int { return int(page_whole()) }
func page_double() float64 {
	start := page_at
	for page_line[page_at] != ',' && page_line[page_at] != ']' {
		page_at++
	}
	x, _ := page_strconv.ParseFloat(string(page_line[start:page_at]), 64)
	return x
}
func page_bool() bool {
	yes := page_line[page_at] == 't'
	if yes {
		page_at += 4
	} else {
		page_at += 5
	}
	return yes
}
func page_string() string {
	start, odd := page_at, false
	for page_at++; page_line[page_at] != '"'; page_at++ {
		if page_line[page_at] == '\\\\' {
			page_at++
			odd = true
		}
	}
	page_at++
	if !odd {
		return string(page_line[start+1 : page_at-1])
	}
	var s string
	page_json.Unmarshal(page_line[start:page_at], &s)
	return s
}
func page_char() byte {
	s := page_string()
	if s == "" {
		return ' '
	}
	return s[0]
}
func page_list[T any](one func() T) func() []T {
	return func() []T {
		all := []T{}
		for page_at++; page_more(); {
			all = append(all, one())
		}
		return all
	}
}

func page_text(s string) string {
	var out page_strings.Builder
	out.WriteByte('"')
	for _, c := range page_strings.ToValidUTF8(s, string(page_utf8.RuneError)) {
		if c == '"' || c == '\\\\' {
			out.WriteByte('\\\\')
			out.WriteRune(c)
		} else if c < 32 {
			page_fmt.Fprintf(&out, "\\\\u%04x", c)
		} else {
			out.WriteRune(c)
		}
	}
	out.WriteByte('"')
	return out.String()
}
func page_show(out []byte, x any) []byte {
	switch v := x.(type) {
	case nil:
		return append(out, "null"...)
	case int:
		return page_strconv.AppendInt(out, int64(v), 10)
	case bool:
		return page_strconv.AppendBool(out, v)
	case float64:
		if v-v != 0 {
			return append(out, "null"...)
		}
		return page_strconv.AppendFloat(out, v, 'g', -1, 64)
	case string:
		return append(out, page_text(v)...)
	case byte:
		return append(out, page_text(string([]byte{v}))...)
	case []int:
		out = append(out, '[')
		for i, y := range v {
			if i > 0 {
				out = append(out, ',')
			}
			out = page_strconv.AppendInt(out, int64(y), 10)
		}
		return append(out, ']')
${tree2 ? `	case *TreeNode:
		all, last := []*TreeNode{v}, 0
		for i := 0; i < len(all) && i < 400000; i++ {
			if all[i] != nil {
				last = i + 1
				all = append(all, all[i].Left, all[i].Right)
			}
		}
		out = append(out, '[')
		for i := 0; i < last; i++ {
			if i > 0 {
				out = append(out, ',')
			}
			if all[i] == nil {
				out = append(out, "null"...)
			} else {
				out = page_strconv.AppendInt(out, int64(all[i].Value), 10)
			}
		}
		return append(out, ']')
` : ""}${list2 ? `	case *ListNode:
		out = append(out, '[')
		for i := 0; v != nil && i < 250000; i, v = i+1, v.Next {
			if i > 0 {
				out = append(out, ',')
			}
			out = page_strconv.AppendInt(out, int64(v.Value), 10)
		}
		return append(out, ']')
` : ""}	}
	r := page_reflect.ValueOf(x)
	switch r.Kind() {
	case page_reflect.Slice, page_reflect.Array:
		out = append(out, '[')
		for i := 0; i < r.Len(); i++ {
			if i > 0 {
				out = append(out, ',')
			}
			out = page_show(out, r.Index(i).Interface())
		}
		return append(out, ']')
	}
	if text, err := page_json.Marshal(x); err == nil {
		return append(out, text...)
	}
	return append(out, page_text(page_fmt.Sprint(x))...)
}
`;
var TREE3 = `func page_tree() *TreeNode {
	all := []*TreeNode{}
	page_at++
	for i := 0; page_more(); i++ {
		if page_line[page_at] == 'n' {
			page_at += 4
			continue
		}
		n := &TreeNode{Value: page_int()}
		if i > 0 {
			if up := all[(i-1)/2]; i%2 == 1 {
				up.Left = n
			} else {
				up.Right = n
			}
		}
		all = append(all, n)
	}
	if len(all) == 0 {
		return nil
	}
	return all[0]
}
`;
var LIST3 = `func page_chain() *ListNode { return page_chained(page_list(page_int)(), -1) }
func page_chained(values []int, back int) *ListNode {
	all := make([]*ListNode, len(values))
	for i, v := range values {
		all[i] = &ListNode{Value: v}
		if i > 0 {
			all[i-1].Next = all[i]
		}
	}
	if back >= 0 {
		all[len(all)-1].Next = all[back]
	}
	if len(all) == 0 {
		return nil
	}
	return all[0]
}
func page_ring() *ListNode {
	page_at++
	page_more()
	values, back := page_list(page_int)(), -1
	page_more()
	if page_line[page_at] == 'n' {
		page_at += 4
	} else {
		back = page_int()
	}
	page_more()
	return page_chained(values, back)
}
`;
var ONE = { int: "page_int", long: "page_whole", double: "page_double", bool: "page_bool", string: "page_string", char: "page_char", tree: "page_tree", list: "page_chain", ring: "page_ring" };
var read2 = (t) => {
  const { base, depth } = typeOf(t);
  return `${"page_list(".repeat(depth)}${ONE[base]}${")".repeat(depth)}()`;
};
function build3({ problem, code }) {
  const { call } = problem, fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t]), names = fields.map(([k]) => k).join(", "), same2 = stays(problem), tree2 = uses(problem, "tree"), list2 = uses(problem, "list") || uses(problem, "ring");
  const reads = (all, space) => all.map(([k, t]) => `${space}page_more()
${space}${k} := ${read2(t)}
`).join("");
  const body = isClass(problem) ? `${reads(fields, "	")}	out := []byte("=[")
	page_more()
	page_at++
	page_go()
	it := New${call.name}(${names})
	page_rest()
	for page_more() {
		page_at++
		page_more()
		verb := page_string()
		if len(out) > 2 {
			out = append(out, ',')
		}
${callsOf(doesOf(problem), (verb, takes, gives) => {
    const args2 = takes.map(([k, t]) => [`${k}_`, t]), run = `it.${FORMS.go.verb(verb)}(${args2.map(([k]) => k).join(", ")})`;
    return [`if verb == "${verb}" {`, ...reads(args2, "	").split("\n").filter(Boolean), "	page_go()", `	${gives === "void" ? "" : "got := "}${run}`, "	page_rest()", `	out = ${gives === "void" ? 'append(out, "null"...)' : "page_show(out, got)"}`, "}"];
  }, "		", " else ")}
		page_more()
	}
	page_say(string(append(out, ']')))
` : `${reads(fields, "	")}${same2.map((k, i) => `	was${i} := string(page_show(nil, ${k}_))
`).join("")}	page_go()
	got := ${call.name}(${names})
	page_rest()
${same2.map((k, i) => `	if string(page_show(nil, ${k}_)) != was${i} {
		page_say("~${k}")
		return
	}
`).join("")}	page_say(string(page_show([]byte{'='}, got)))
`;
  const head = HEAD2.test(code) ? code.replace(HEAD2, (_, before2) => `${before2}package main; ${IMPORTS}`) : `package main; ${IMPORTS}; ${code}`;
  return `${head}

// \u2500\u2500 Added by the page \u2500\u2500
${nodesOf("go", problem)}${PAGE4(code.split("\n").length, tree2, list2)}${tree2 ? TREE3 : ""}${list2 ? LIST3 : ""}
func page_test() {
	defer func() {
		if e := recover(); e != nil {
			page_fault(e)
		}
	}()
${body}}
func main() {
	page_debug.SetMaxStack(64 << 20)
	page_os.Stdin, _ = page_os.Open(page_os.DevNull)
	page_next()
	page_token = page_strings.TrimSpace(string(page_line))
	page_put("ready")
	for page_next() {
		page_test()
	}
}
`;
}

// src/algorithms/code/judge/java.js
var PAGE5 = (lines2, tree2, list2) => `class Page_ {
  static java.io.PrintStream out;
  static java.io.BufferedReader in;
  static String token, line;
  static int at;
  static boolean runs;
  static long spent, from, since;

  static void begin() throws Exception {
    out = new java.io.PrintStream(new java.io.BufferedOutputStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), 65536), false, "UTF-8");
    in = new java.io.BufferedReader(new java.io.InputStreamReader(System.in, "UTF-8"), 65536);
    System.setIn(new java.io.ByteArrayInputStream(new byte[0]));
    System.setOut(paper(java.io.FileDescriptor.out));
    System.setErr(paper(java.io.FileDescriptor.err));
    token = in.readLine();
  }
  static int lines;
  // What the solution prints. Each way out of the program costs time: the first lines of a test go out at once, later ones together.
  static java.io.PrintStream paper(java.io.FileDescriptor to) throws Exception {
    return new java.io.PrintStream(new java.io.BufferedOutputStream(new java.io.FileOutputStream(to), 4096) {
      public synchronized void flush() throws java.io.IOException { if (lines < ${AT_ONCE}) { lines++; super.flush(); } }
    }, true, "UTF-8");
  }
  static void put(String text) { out.print("\\n@" + token + " "); out.print(text); out.print("\\n"); out.flush(); }
  static boolean next() throws Exception { line = in.readLine(); since = System.nanoTime(); spent = 0; at = 1; return line != null && !line.isEmpty(); }
  static void go() { runs = true; from = System.nanoTime(); }
  static void rest() { long now = System.nanoTime(); if (runs) spent += now - from; runs = false; }
  static void say(CharSequence text) { long whole = System.nanoTime() - since; lines = 0; System.out.flush(); System.err.flush(); lines = 0; put(spent / 1000 + " " + whole / 1000 + " " + text); }
  static void fault(Throwable e) {
    rest();
    int where = 0;
    for (StackTraceElement s : e.getStackTrace()) if (s.getLineNumber() > 0 && s.getLineNumber() <= ${lines2} && "Main.java".equals(s.getFileName())) { where = s.getLineNumber(); break; }
    String words;
    try { words = String.valueOf(e); } catch (Throwable no) { words = e.getClass().getName(); }
    StringBuilder text = new StringBuilder();
    show(text, words.length() > 600 ? words.substring(0, 600) : words);
    say("!" + (e instanceof StackOverflowError ? "deep" : e instanceof OutOfMemoryError ? "memory" : "error") + " " + where + " " + text);
  }

  static boolean more() { if (line.charAt(at) == ',') at++; if (line.charAt(at) == ']') { at++; return false; } return true; }
  static long whole() {
    boolean minus = line.charAt(at) == '-';
    if (minus) at++;
    long x = 0;
    for (char c; (c = line.charAt(at)) >= '0' && c <= '9'; at++) x = x * 10 + c - '0';
    return minus ? -x : x;
  }
  static String text() {
    StringBuilder all = new StringBuilder();
    for (at++; line.charAt(at) != '"'; at++) {
      char c = line.charAt(at);
      if (c != '\\\\') { all.append(c); continue; }
      c = line.charAt(++at);
      if (c == 'u') { all.append((char) Integer.parseInt(line.substring(at + 1, at + 5), 16)); at += 4; }
      else all.append(c == 'n' ? '\\n' : c == 't' ? '\\t' : c == 'r' ? '\\r' : c == 'b' ? '\\b' : c == 'f' ? '\\f' : c);
    }
    at++;
    return all.toString();
  }
  static Object read(Class<?> type) {
    if (type == int.class) return (int) whole();
    if (type == long.class) return whole();
    if (type == boolean.class) { boolean yes = line.charAt(at) == 't'; at += yes ? 4 : 5; return yes; }
    if (type == double.class) { int start = at; while (",]".indexOf(line.charAt(at)) < 0) at++; return Double.parseDouble(line.substring(start, at)); }
    if (type == String.class) return text();
    if (type == char.class) { String s = text(); return s.isEmpty() ? ' ' : s.charAt(0); }
${tree2 ? "    if (type == TreeNode.class) return tree();\n" : ""}${list2 ? "    if (type == ListNode.class) return chain((int[]) read(int[].class), -1);\n" : ""}    at++;
    if (type == int[].class) {
      int[] all = new int[8];
      int n = 0;
      while (more()) { if (n == all.length) all = java.util.Arrays.copyOf(all, 2 * n); all[n++] = (int) whole(); }
      return java.util.Arrays.copyOf(all, n);
    }
    java.util.ArrayList<Object> all = new java.util.ArrayList<>();
    while (more()) all.add(read(type.getComponentType()));
    Object list = java.lang.reflect.Array.newInstance(type.getComponentType(), all.size());
    for (int i = 0; i < all.size(); i++) java.lang.reflect.Array.set(list, i, all.get(i));
    return list;
  }

  static void show(StringBuilder out, Object x) {
    if (x instanceof int[]) { out.append('['); int[] all = (int[]) x; for (int i = 0; i < all.length; i++) { if (i > 0) out.append(','); out.append(all[i]); } out.append(']'); }
    else if (x instanceof Double || x instanceof Float) { double d = ((Number) x).doubleValue(); if (d - d != 0) out.append("null"); else out.append(x); }
    else if (x == null || x instanceof Number || x instanceof Boolean) out.append(x);
    else if (x.getClass().isArray()) {
      out.append('[');
      for (int i = 0, n = java.lang.reflect.Array.getLength(x); i < n; i++) { if (i > 0) out.append(','); show(out, java.lang.reflect.Array.get(x, i)); }
      out.append(']');
    }
    else if (x instanceof java.util.Map) show(out, ((java.util.Map<?, ?>) x).entrySet());
    else if (x instanceof java.util.Map.Entry) show(out, new Object[]{((java.util.Map.Entry<?, ?>) x).getKey(), ((java.util.Map.Entry<?, ?>) x).getValue()});
    else if (x instanceof Iterable) { out.append('['); boolean first = true; for (Object y : (Iterable<?>) x) { if (!first) out.append(','); first = false; show(out, y); } out.append(']'); }
${tree2 ? `    else if (x instanceof TreeNode) {
      java.util.ArrayList<TreeNode> all = new java.util.ArrayList<>();
      int real = 0;
      all.add((TreeNode) x);
      for (int i = 0; i < all.size() && i < 400000; i++) { TreeNode n = all.get(i); if (n != null) { real = i + 1; all.add(n.left); all.add(n.right); } }
      out.append('[');
      for (int i = 0; i < real; i++) { if (i > 0) out.append(','); if (all.get(i) == null) out.append("null"); else out.append(all.get(i).value); }
      out.append(']');
    }
` : ""}${list2 ? `    else if (x instanceof ListNode) {
      out.append('[');
      int i = 0;
      for (ListNode n = (ListNode) x; n != null && i < 250000; n = n.next) { if (i++ > 0) out.append(','); out.append(n.value); }
      out.append(']');
    }
` : ""}    else {
      String s = x.toString();
      out.append('"');
      for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if (c == '"' || c == '\\\\') out.append('\\\\').append(c); else if (c < 32 || c >= 0xd800 && c < 0xe000) out.append(String.format("\\\\u%04x", (int) c)); else out.append(c); }
      out.append('"');
    }
  }
  static String text(Object x) { StringBuilder out = new StringBuilder(); show(out, x); return out.toString(); }
${tree2 ? `  static TreeNode tree() {
    java.util.ArrayList<TreeNode> all = new java.util.ArrayList<>();
    at++;
    for (int i = 0; more(); i++) {
      if (line.charAt(at) == 'n') { at += 4; continue; }
      TreeNode n = new TreeNode((int) whole());
      if (i > 0) { TreeNode up = all.get((i - 1) / 2); if (i % 2 == 1) up.left = n; else up.right = n; }
      all.add(n);
    }
    return all.isEmpty() ? null : all.get(0);
  }
` : ""}${list2 ? `  static ListNode chain(int[] values, int back) {
    ListNode[] all = new ListNode[values.length];
    for (int i = 0; i < all.length; i++) { all[i] = new ListNode(values[i]); if (i > 0) all[i - 1].next = all[i]; }
    if (back >= 0) all[all.length - 1].next = all[back];
    return all.length == 0 ? null : all[0];
  }
  static ListNode ring() {
    at++; more();
    int[] values = (int[]) read(int[].class);
    more();
    int back = -1;
    if (line.charAt(at) == 'n') at += 4; else back = (int) whole();
    more();
    return chain(values, back);
  }
` : ""}}
`;
var BOX = { int: "Integer", long: "Long", double: "Double", boolean: "Boolean", char: "Character" };
var type4 = FORMS.java.type;
var take4 = (k, t) => `Page_.more(); ${type4(t)} ${k} = ${typeOf(t).base === "ring" ? "Page_.ring()" : `(${BOX[type4(t)] ?? type4(t)}) Page_.read(${type4(t)}.class)`};`;
var quiet = (code) => code.replace(/^(\s*)(package\s[\w.]+\s*;)/, (_, a, b) => a + " ".repeat(b.length)).replace(/^([ \t]*)public(?=\s+(?:final\s+|abstract\s+)*(?:class|interface|enum|record)\b)/gm, "$1      ");
function java({ problem, code }) {
  const { call } = problem, fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t, k]), names = fields.map(([k]) => k).join(", "), same2 = stays(problem);
  const list2 = uses(problem, "list") || uses(problem, "ring"), reads = fields.map(([k, t]) => `    ${take4(k, t)}
`).join("");
  const body = isClass(problem) ? `    StringBuilder out = new StringBuilder("[");
    Page_.more(); Page_.at++;
    Page_.go();
    ${call.name} it = new ${call.name}(${names});
    Page_.rest();
    while (Page_.more()) {
      Page_.at++; Page_.more();
      String verb = Page_.text();
      if (out.length() > 1) out.append(',');
${callsOf(doesOf(problem), (verb, takes, gives) => [
    `if (verb.equals("${verb}")) {`,
    ...takes.map(([k, t]) => `  ${take4(`${k}_`, t)}`),
    gives === "void" ? `  Page_.go(); it.${verb}(${takes.map(([k]) => `${k}_`).join(", ")}); Page_.rest(); out.append("null");` : `  Page_.go(); Object got = it.${verb}(${takes.map(([k]) => `${k}_`).join(", ")}); Page_.rest(); Page_.show(out, got);`,
    "}"
  ], "      ", " else ")}
      Page_.more();
    }
    Page_.say("=" + out + "]");
` : `${same2.map((k, i) => `    String was${i} = Page_.text((Object) ${k}_);
`).join("")}    Page_.line = "";
    Page_.go();
    Object got = new Solution().${call.name}(${names});
    Page_.rest();
${same2.map((k, i) => `    if (!Page_.text((Object) ${k}_).equals(was${i})) { Page_.say("~${k}"); return; }
`).join("")}    StringBuilder out = new StringBuilder("=");
    Page_.show(out, got);
    Page_.say(out);
`;
  return `${quiet(code)}

// \u2500\u2500 Added by the page \u2500\u2500
${nodesOf("java", problem)}${PAGE5(code.split("\n").length, uses(problem, "tree"), list2)}public class Main {
  static void test() {
${reads}${body}  }
  public static void main(String[] args) throws Exception {
    Page_.begin();
    Page_.put("ready");
    while (Page_.next()) {
      try { test(); }
      catch (Throwable e) { Page_.fault(e); }
    }
    System.exit(0);
  }
}
`;
}

// src/algorithms/code/values.js
var near = (a, b) => a === b || typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
var alike = (is) => function equal(a, b) {
  return Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => equal(x, b[i])) : is(a ?? null, b ?? null);
};
var [exactly, nearly] = [alike((a, b) => a === b), alike(near)];
var givesOf = (call) => [call.gives, ...Object.values(call.does ?? {}).map((d) => d.gives)].filter(Boolean);
var hasPoint = (call) => givesOf(call).some((t) => t.startsWith("double"));
var before = (a, b) => a < b ? -1 : a > b ? 1 : 0;
var sorted = (v) => v.map((x) => [JSON.stringify(x), x]).sort((a, b) => before(a[0], b[0])).map(([, x]) => x);
var within = (v) => v.map((x) => Array.isArray(x) ? sorted(x) : x);
var long = (v) => Array.isArray(v) ? v.length : -1;
function sameAnswer(problem, got2, want, input) {
  const { same: same2, call } = problem, equal = hasPoint(call) ? nearly : exactly;
  const none = (v, type5) => /^(tree|list)$/.test(type5) ? v ?? [] : /^(tree|list)\[\]$/.test(type5) && Array.isArray(v) ? v.map((x) => x ?? []) : v, calls = call.does && input?.[Object.keys(call.takes).find((k) => call.takes[k].type === "calls")];
  const whole = (v) => calls && Array.isArray(v) ? v.map((x, i) => none(x, call.does[calls[i]?.[0]]?.gives)) : none(v, call.gives);
  got2 = whole(got2);
  want = whole(want);
  if (typeof same2 === "function") {
    try {
      return !!same2(got2, want, input);
    } catch {
      return false;
    }
  }
  if (!same2 || !Array.isArray(got2) || !Array.isArray(want))
    return equal(got2, want);
  if (got2.length !== want.length)
    return false;
  if (same2 === "any order")
    return equal(sorted(got2), sorted(want));
  const sizes = [got2, want].map((v) => v.map(long));
  if (same2 === "any order inside")
    return equal(...sizes) && equal(within(got2), within(want));
  return equal(...sizes.map((v) => v.sort((a, b) => a - b))) && equal(sorted(within(got2)), sorted(within(want)));
}

// src/algorithms/code/short.js
var LONG2 = 60;
var FAR2 = 64;
var SAME = 6;
function pack(x) {
  const out = [];
  let from = 0;
  const plain = (to) => {
    if (to > from) {
      out.push(from - to);
      for (let i = from; i < to; i++)
        out.push(x[i]);
    }
  };
  for (let i = 0; i < x.length; ) {
    let most = 0, far = 0;
    for (let back2 = 1; back2 <= FAR2 && back2 <= i && i + most < x.length; back2++) {
      const add2 = x[i] - x[i - back2];
      let n = 1;
      while (i + n < x.length && x[i + n] - x[i + n - back2] === add2)
        n++;
      if (n > most)
        [most, far] = [n, back2];
    }
    if (most < SAME) {
      i++;
      continue;
    }
    plain(i);
    out.push(most, far, x[i] - x[i - far]);
    from = i += most;
  }
  plain(x.length);
  return out;
}
var codes = (list2) => list2.map((c) => c.codePointAt(0));
function numbersOf(type5, v) {
  const { base, depth } = typeOf(type5);
  if (base === "tree")
    return depth ? null : { gone: v.map((x) => +(x === null)), all: v.filter((x) => x !== null) };
  if (base === "list")
    return depth ? null : { all: v };
  if (base === "ring")
    return { all: v.cells };
  const deep = depth + (base === "string");
  if (!["int", "long", "char", "bool", "string"].includes(base) || deep < 1 || deep > 2)
    return null;
  const rows = deep === 2 ? v.map((r) => [...r]) : null, all = rows ? rows.flat() : [...v];
  return { ...rows && { wide: rows.map((r) => r.length) }, all: base === "char" || base === "string" ? codes(all) : base === "bool" ? all.map(Number) : all };
}
var kept = /* @__PURE__ */ new WeakMap();
function short(type5, v) {
  if (v === null || typeof v !== "object")
    return typeof v === "string" && v.length >= LONG2 ? work(type5, v) : null;
  if (!kept.has(v))
    kept.set(v, work(type5, v));
  return kept.get(v);
}
function work(type5, v) {
  const parts = numbersOf(type5, v);
  if (!parts || Object.values(parts).reduce((n, x) => n + x.length, 0) < LONG2 || /char|string/.test(type5) && parts.all.some((c) => c > 126 || c < 32) || parts.all.some((x) => Math.abs(x) > 2 ** 51))
    return null;
  const steps = Object.fromEntries(Object.entries(parts).map(([k, x]) => [k, pack(x)]));
  const letters = (x) => Object.values(x).reduce((sum2, list2) => sum2 + list2.reduce((n, y) => n + String(y).length + 1, 0), 0);
  return letters(steps) + 60 < letters(parts) * (/char|string/.test(type5) ? 0.3 : 0.8) ? steps : null;
}

// src/algorithms/code/langs/shared.js
var json = (v) => JSON.stringify(v);
var inner = (type5) => type5.slice(0, -2);
var real = (v) => Number.isInteger(v) ? `${v}.0` : String(v);
var needs = (problem, name) => !isNode(name) || uses(problem, name.slice(0, 4)) || /^list(Show)?$/.test(name) && uses(problem, "ring");
var some = (lang, problem, names, between = "\n") => names.filter((n) => needs(problem, n)).map((n) => lang.parts[n]).join(between);
var given2 = (lang, problem, input) => Object.entries(problem.call.takes).filter(([, t]) => t.type !== "calls").map(([key, t]) => {
  const steps = lang.many && short(t.type, input[key]);
  return steps ? lang.many(t.type, steps, input[key]) : lang.value(t.type, input[key]);
});
var verbs = (problem, input) => input[Object.keys(problem.call.takes).find((k) => problem.call.takes[k].type === "calls")];
var verbCall = (lang, problem, [verb, ...args2], name = verb) => `${name}(${Object.values(problem.call.does[verb].takes ?? {}).map((t, i) => lang.value(t, args2[i])).join(", ")})`;

// src/algorithms/code/langs/js.js
var F2 = FORMS.js;
var self = {
  id: "js",
  name: "JavaScript",
  ext: "js",
  runs: "here",
  note: "//",
  type: F2.type,
  value(t, v) {
    if (!isNode(t))
      return json(v);
    if (typeOf(t).depth)
      return `[${v.map((x) => self.value(inner(t), x)).join(", ")}]`;
    return t === "ring" ? `ringOf(${json(v.cells)}, ${v.back})` : `${t}Of(${json(v)})`;
  },
  parts: {
    tree: F2.tree,
    treeOf: `function treeOf(values) {
  const nodes = values.map((v) => (v === null ? null : new TreeNode(v))), waiting = nodes.slice(0, 1)
  let i = 1
  for (const node of waiting) for (const side of ["left", "right"]) if (node && i < nodes.length) {
    node[side] = nodes[i++]
    if (node[side]) waiting.push(node[side])
  }
  return nodes[0] ?? null
}
`,
    list: F2.list,
    listOf: `function listOf(values) {
  return values.reduceRight((next, v) => new ListNode(v, next), null)
}
`,
    ringOf: `function ringOf(values, back) {
  const nodes = values.map((v) => new ListNode(v))
  nodes.forEach((n, i) => { n.next = nodes[i + 1] ?? nodes[back] ?? null })
  return nodes[0] ?? null
}
`,
    plain: `function plain(x) {
  if (x instanceof Map) return [...x].map((e) => e.map(plain))
  if (x instanceof Set || Array.isArray(x) || ArrayBuffer.isView(x)) return Array.from(x, plain)
  if (x && x.constructor?.name === "ListNode") { const out = []; for (let n = x; n && out.length < 250000; n = n.next) out.push(n.value); return out }
  if (x && x.constructor?.name === "TreeNode") {
    const out = [], waiting = [x]
    for (const n of waiting) { if (out.push(n ? n.value : null) > 400000) break; if (n) waiting.push(n.left, n.right) }
    while (out.length && out[out.length - 1] === null) out.pop()
    return out
  }
  return x === undefined ? null : typeof x === "bigint" ? Number(x) : x
}
`
  },
  build({ problem, code, inputs, wants }) {
    const body = inputs.map((input, i) => {
      const call = isClass(problem) ? `(() => { const it = new ${problem.call.name}(${given2(self, problem, input).join(", ")}); return [${verbs(problem, input).map((v) => `it.${verbCall(self, problem, v)}`).join(", ")}] })()` : `${problem.call.name}(${given2(self, problem, input).join(", ")})`;
      return `console.log("Example ${i + 1}:", JSON.stringify(plain(${call})), " expected", ${json(json(wants[i]))})`;
    });
    return `${some(self, problem, ["tree", "list"])}${code}

// \u2500\u2500 Runs the examples \u2500\u2500
${some(self, problem, ["treeOf", "listOf", "ringOf", "plain"])}${body.join("\n")}
`;
  }
};
var js_default = self;

// src/algorithms/code/judge/js.js
var PAGE6 = (call, kit, lines2) => `
  const fs = require("fs"), { Writable } = require("stream")
  const now = () => process.hrtime.bigint(), call = ${call}
${kit}
  const write = (fd, data) => {
    for (let at = 0; at < data.length;) try { at += fs.writeSync(fd, data, at) } catch (e) { if (e.code !== "EAGAIN") throw e }
  }
  // Each way out of the program costs time: the first lines of a test go out at once, later ones together.
  let lines = 0
  const papers = [], pour = () => { for (const out of papers) out(); lines = 0 }
  const stream = (fd) => {
    let all = [], size = 0
    const out = () => { if (size) { const data = Buffer.concat(all); all = []; size = 0; write(fd, data) } }
    papers.push(out)
    return new Writable({ decodeStrings: true, write(data, _, done) { all.push(data); size += data.length; if (lines < ${AT_ONCE} || size >= 4096) { lines++; out() } done() } })
  }
  const out = stream(1), err = stream(2)
  process.on("exit", pour)
  Object.defineProperty(process, "stdout", { value: out, configurable: true })
  Object.defineProperty(process, "stderr", { value: err, configurable: true })
  // Everything in one line, like the page writes it when the code runs in the browser (run/js-worker.js).
  globalThis.console = new (require("console").Console)({ stdout: out, stderr: err, inspectOptions: { compact: true, breakLength: Infinity } })
  let held = Buffer.alloc(0), over = false
  const room = Buffer.alloc(65536)
  const next = () => {
    const parts = [held]
    for (;;) {
      const last = parts[parts.length - 1], at = last.indexOf(10)
      if (at >= 0) { parts[parts.length - 1] = last.subarray(0, at); held = last.subarray(at + 1); return Buffer.concat(parts).toString() }
      if (over) { held = Buffer.alloc(0); return Buffer.concat(parts).toString() }
      let n = 0
      try { n = fs.readSync(0, room, 0, room.length, null) } catch (e) { if (e.code === "EAGAIN") { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1); continue } if (e.code !== "EOF") throw e }
      if (n) parts.push(Buffer.from(room.subarray(0, n))); else over = true
    }
  }
  const token = next().trim(), put = (text) => { pour(); write(1, Buffer.from("\\n@" + token + " " + text + "\\n")) }
  const lineOf = (e, nth) => { const at = [...String((e && e.stack) || "").matchAll(/main\\.(?:js|ts):(\\d+)/g)].map((m) => +m[1]).filter((n) => n <= ${lines2}); return at[nth] || at[0] || 0 }
  const told = (e) => {
    const range = e instanceof RangeError
    if (range && /call stack|recursion/i.test(e.message)) return "!deep " + lineOf(e, 1) + ' ""'
    if (range && /array length|buffer|allocation|string length|map maximum|set maximum/i.test(e.message)) return "!memory " + lineOf(e, 0) + ' ""'
    let text
    try { text = e instanceof Error ? e.name + ": " + e.message : "Thrown: " + (typeof e === "string" ? e : JSON.stringify(e)) } catch { text = "An error that cannot be shown" }
    return "!error " + lineOf(e, 0) + " " + JSON.stringify(text.slice(0, 600))
  }
  const given = (type, v) => type === "ring" ? ringOf(v[0], v[1]) : type === "tree" ? treeOf(v) : type === "list" ? listOf(v) : /^(tree|list)/.test(type) ? v.map((x) => given(type.slice(0, -2), x)) : v
  let spent = 0n
  const test = (line) => {
    const data = JSON.parse(line), args = call.takes.map(([, type], i) => given(type, data[i]))
    if (call.calls) {
      const steps = data[data.length - 1].map(([verb, ...rest]) => [verb, rest.map((v, i) => given(call.calls[verb][i], v))]), got = []
      const start = now()
      try { const one = new it(...args); for (const [verb, rest] of steps) got.push(one[verb](...rest)) } finally { spent = now() - start }
      return "=" + JSON.stringify(got.map(plain))
    }
    const was = call.stays.map((i) => JSON.stringify(plain(args[i])))
    const start = now()
    let got
    try { got = it(...args) } finally { spent = now() - start }
    const changed = call.stays.find((i, n) => JSON.stringify(plain(args[i])) !== was[n])
    return changed === undefined ? "=" + JSON.stringify(plain(got)) : "~" + call.takes[changed][0]
  }
  if (typeof it !== "function") return put('0 0 !missing 0 ""')
  put("ready")
  for (let line; (line = next()).length > 1;) {
    const since = now()
    spent = 0n
    let text
    try { text = test(line) } catch (e) { text = told(e) }
    put(spent / 1000n + " " + (now() - since) / 1000n + " " + text)
  }
  process.exit(0)
`;
var callOf = (problem) => {
  const takes = fieldsOf(problem), same2 = stays(problem);
  return JSON.stringify({ takes, stays: same2.map((k) => takes.findIndex(([key]) => key === k)), ...isClass(problem) && { calls: Object.fromEntries(doesOf(problem).map(([verb, args2]) => [verb, args2.map(([, t]) => t)])) } });
};
var kitOf = (problem) => {
  const P = js_default.parts, tree2 = uses(problem, "tree"), ring = uses(problem, "ring");
  return [tree2 && P.treeOf, (ring || uses(problem, "list")) && P.listOf, ring && P.ringOf, P.plain].filter(Boolean).join("");
};
function build4({ problem, code }) {
  const { name } = problem.call, tree2 = uses(problem, "tree"), list2 = uses(problem, "ring") || uses(problem, "list");
  const one2 = (text, name2) => `globalThis.${name2} = ${text.replace(/\n\s*/g, " ").trim()}; `;
  return `${tree2 ? one2(FORMS.js.tree, "TreeNode") : ""}${list2 ? one2(FORMS.js.list, "ListNode") : ""}${code}
;((it, TreeNode, ListNode) => {${PAGE6(callOf(problem), kitOf(problem), code.split("\n").length)}})(typeof ${name} === "undefined" ? undefined : ${name}, globalThis.TreeNode, globalThis.ListNode)
`;
}

// src/algorithms/code/judge/kotlin.js
var PAGE7 = (lines2, tree2, list2) => `object Page_ {
  private val out = java.io.FileOutputStream(java.io.FileDescriptor.out)
  private lateinit var from: java.io.BufferedReader
  private var token = ""
  private var line = ""
  @JvmField var at = 0
  private var runs = false
  private var spent = 0L
  private var start = 0L
  private var since = 0L

  private var lines = 0
  // What the solution prints. Each way out of the program costs time: the first lines of a test go out at once, later ones together.
  private fun paper(to: java.io.FileDescriptor) = java.io.PrintStream(object : java.io.BufferedOutputStream(java.io.FileOutputStream(to), 4096) {
    override fun flush() { if (lines < ${AT_ONCE}) { lines++; super.flush() } }
  }, true, "UTF-8")
  fun put(text: String) { out.write(("\\n@" + token + " " + text + "\\n").toByteArray()); out.flush() }
  fun begin() {
    from = java.io.BufferedReader(java.io.InputStreamReader(System.\`in\`, "UTF-8"), 65536)
    System.setIn(java.io.ByteArrayInputStream(ByteArray(0)))
    System.setOut(paper(java.io.FileDescriptor.out))
    System.setErr(paper(java.io.FileDescriptor.err))
    token = from.readLine()
    put("ready")
  }
  fun next(): Boolean { line = from.readLine() ?: ""; since = System.nanoTime(); spent = 0; at = 1; return line != "" }
  fun go() { runs = true; start = System.nanoTime() }
  fun rest() { val now = System.nanoTime(); if (runs) spent += now - start; runs = false }
  fun say(text: String) { val whole = System.nanoTime() - since; lines = 0; System.out.flush(); System.err.flush(); lines = 0; put((spent / 1000).toString() + " " + (whole / 1000) + " " + text) }
  fun fault(e: Throwable) {
    rest()
    val where = e.stackTrace.firstOrNull { it.fileName == "Main.kt" && it.lineNumber in 1..${lines2} }?.lineNumber ?: 0
    val words = try { e.toString() } catch (no: Throwable) { e.javaClass.name }
    say("!" + (if (e is StackOverflowError) "deep" else if (e is OutOfMemoryError) "memory" else "error") + " " + where + " " + text(words.take(600)))
  }

  fun more(): Boolean { if (line[at] == ',') at++; if (line[at] == ']') { at++; return false }; return true }
  fun long(): Long {
    val minus = line[at] == '-'
    if (minus) at++
    var x = 0L
    while (line[at] in '0'..'9') { x = x * 10 + (line[at] - '0'); at++ }
    return if (minus) -x else x
  }
  fun int(): Int = long().toInt()
  fun double(): Double { val first = at; while (line[at] != ',' && line[at] != ']') at++; return line.substring(first, at).toDouble() }
  fun bool(): Boolean { val yes = line[at] == 't'; at += if (yes) 4 else 5; return yes }
  fun string(): String {
    val all = StringBuilder()
    at++
    while (line[at] != '"') {
      var c = line[at++]
      if (c != '\\\\') { all.append(c); continue }
      c = line[at++]
      when (c) {
        'u' -> { all.append(line.substring(at, at + 4).toInt(16).toChar()); at += 4 }
        'n' -> all.append('\\n')
        't' -> all.append('\\t')
        'r' -> all.append('\\r')
        'b' -> all.append('\\b')
        'f' -> all.append(12.toChar())
        else -> all.append(c)
      }
    }
    at++
    return all.toString()
  }
  fun char(): Char = string().firstOrNull() ?: ' '
  inline fun <T> list(one: () -> T): ArrayList<T> { val all = ArrayList<T>(); at++; while (more()) all.add(one()); return all }

  fun show(to: StringBuilder, x: Any?) {
    when {
      x == null || x is Boolean || x is Int || x is Long || x is Short || x is Byte -> to.append(x)
      x is Double || x is Float -> { val d = (x as Number).toDouble(); if (d.isNaN() || d.isInfinite()) to.append("null") else to.append(x) }
      x is Number -> to.append(x)
      x.javaClass.isArray -> { to.append('['); for (i in 0 until java.lang.reflect.Array.getLength(x)) { if (i > 0) to.append(','); show(to, java.lang.reflect.Array.get(x, i)) }; to.append(']') }
      x is Pair<*, *> -> show(to, listOf(x.first, x.second))
      x is Map<*, *> -> show(to, x.entries.map { listOf(it.key, it.value) })
      x is Iterable<*> -> { to.append('['); var first = true; for (y in x) { if (!first) to.append(','); first = false; show(to, y) }; to.append(']') }
${tree2 ? `      x is TreeNode -> {
        val all = ArrayList<TreeNode?>()
        var last = 0
        var i = 0
        all.add(x)
        while (i < all.size && i < 400000) { val n = all[i++]; if (n != null) { last = i; all.add(n.left); all.add(n.right) } }
        to.append('[')
        for (j in 0 until last) { if (j > 0) to.append(','); to.append(all[j]?.value) }
        to.append(']')
      }
` : ""}${list2 ? `      x is ListNode -> {
        var n: ListNode? = x
        var i = 0
        to.append('[')
        while (n != null && i < 250000) { if (i++ > 0) to.append(','); to.append(n.value); n = n.next }
        to.append(']')
      }
` : ""}      else -> {
        to.append('"')
        for (c in x.toString()) { if (c == '"' || c == '\\\\') to.append('\\\\').append(c) else if (c.code < 32 || c.isSurrogate()) to.append("\\\\u").append(c.code.toString(16).padStart(4, '0')) else to.append(c) }
        to.append('"')
      }
    }
  }
  fun text(x: Any?): String { val to = StringBuilder(); show(to, x); return to.toString() }
${tree2 ? `  fun tree(): TreeNode? {
    val all = ArrayList<TreeNode>()
    var i = 0
    at++
    while (more()) {
      if (line[at] == 'n') at += 4
      else {
        val n = TreeNode(int())
        if (i > 0) { val up = all[(i - 1) / 2]; if (i % 2 == 1) up.left = n else up.right = n }
        all.add(n)
      }
      i++
    }
    return all.firstOrNull()
  }
` : ""}${list2 ? `  fun chain(values: List<Int> = list { int() }, back: Int = -1): ListNode? {
    val all = values.map { ListNode(it) }
    for (i in 1 until all.size) all[i - 1].next = all[i]
    if (back >= 0) all.last().next = all[back]
    return all.firstOrNull()
  }
  fun ring(): ListNode? {
    at++; more()
    val values = list { int() }
    more()
    var back = -1
    if (line[at] == 'n') at += 4 else back = int()
    more()
    return chain(values, back)
  }
` : ""}}
`;
var ONE2 = { int: "int", long: "long", double: "double", bool: "bool", string: "string", char: "char", tree: "tree", list: "chain", ring: "ring" };
var SMALL = { int: "toIntArray", long: "toLongArray", double: "toDoubleArray", bool: "toBooleanArray", char: "toCharArray" };
var read3 = (t) => {
  const { base, depth } = typeOf(t);
  let text = `Page_.${ONE2[base]}()`;
  for (let d = 1; d <= depth; d++)
    text = `Page_.list { ${text} }.${d === 1 && SMALL[base] || "toTypedArray"}()`;
  return text;
};
function build5({ problem, code }) {
  const { call } = problem, fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t]), names = fields.map(([k]) => k).join(", "), same2 = stays(problem), list2 = uses(problem, "list") || uses(problem, "ring");
  const bare = code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""), at = /\bclass\s+Solution\b/.test(bare) ? "Solution()." : /\bobject\s+Solution\b/.test(bare) ? "Solution." : "";
  const take5 = ([k, t]) => `Page_.more(); val ${k} = ${read3(t)}`, reads = fields.map((f) => `  ${take5(f)}
`).join("");
  const body = isClass(problem) ? `${reads}  val out = StringBuilder("=[")
  Page_.more(); Page_.at++
  Page_.go()
  val it = ${call.name}(${names})
  Page_.rest()
  while (Page_.more()) {
    Page_.at++; Page_.more()
    val verb = Page_.string()
    if (out.length > 2) out.append(',')
${callsOf(doesOf(problem), (verb, takes, gives) => {
    const args2 = takes.map(([k, t]) => [`${k}_`, t]), run = `it.${verb}(${args2.map(([k]) => k).join(", ")})`;
    return [`if (verb == "${verb}") {`, ...args2.map((a) => `  ${take5(a)}`), gives === "void" ? `  Page_.go(); ${run}; Page_.rest(); out.append("null")` : `  Page_.go(); val got = ${run}; Page_.rest(); Page_.show(out, got)`, "}"];
  }, "    ", " else ")}
    Page_.more()
  }
  Page_.say(out.append(']').toString())
` : `${reads}${same2.map((k, i) => `  val was${i} = Page_.text(${k}_)
`).join("")}  Page_.go()
  val got = ${at}${call.name}(${names})
  Page_.rest()
${same2.map((k, i) => `  if (Page_.text(${k}_) != was${i}) { Page_.say("~${k}"); return }
`).join("")}  Page_.say("=" + Page_.text(got))
`;
  return `${code.replace(/^(\s*)(package\s+[\w.]+)/, (_, a, b) => a + " ".repeat(b.length))}

// \u2500\u2500 Added by the page \u2500\u2500
${nodesOf("kotlin", problem)}${PAGE7(code.split("\n").length, uses(problem, "tree"), list2)}private fun page_test() {
${body}}
fun main() {
  Page_.begin()
  while (Page_.next()) {
    try { page_test() } catch (e: Throwable) { Page_.fault(e) }
  }
  System.exit(0)
}
`;
}

// src/algorithms/code/langs/python.js
var F3 = FORMS.python;
var self2 = {
  id: "python",
  name: "Python",
  ext: "py",
  runs: "here",
  note: "#",
  type: F3.type,
  value(t, v) {
    const { base, depth } = typeOf(t);
    if (depth)
      return `[${v.map((x) => self2.value(inner(t), x)).join(", ")}]`;
    if (base === "ring")
      return `ring_of([${v.cells.join(", ")}], ${v.back ?? "None"})`;
    if (isNode(t))
      return `${base}_of([${v.map((x) => x ?? "None").join(", ")}])`;
    return typeof v === "boolean" ? v ? "True" : "False" : v === null ? "None" : base === "double" ? real(v) : json(v);
  },
  parts: {
    tree: F3.tree,
    treeOf: `def tree_of(values):
    nodes = [None if v is None else TreeNode(v) for v in values]
    waiting, i = nodes[:1], 1
    for node in waiting:
        for side in ("left", "right"):
            if node and i < len(nodes):
                setattr(node, side, nodes[i])
                waiting += [nodes[i]] if nodes[i] else []
                i += 1
    return nodes[0] if nodes else None
`,
    list: F3.list,
    listOf: `def list_of(values):
    head = None
    for v in reversed(values):
        head = ListNode(v, head)
    return head
`,
    ringOf: `def ring_of(values, back):
    nodes = [ListNode(v) for v in values]
    for node, after in zip(nodes, nodes[1:]):
        node.next = after
    if back is not None:
        nodes[-1].next = nodes[back]
    return nodes[0] if nodes else None
`,
    plain: `def plain(x):
    if type(x).__name__ == "ListNode":
        out = []
        while x and len(out) < 250000:
            out.append(x.value)
            x = x.next
        return out
    if type(x).__name__ == "TreeNode":
        out, waiting = [], [x]
        for node in waiting:
            out.append(node.value if node else None)
            if len(out) > 400000:
                break
            if node:
                waiting += [node.left, node.right]
        while out and out[-1] is None:
            out.pop()
        return out
    if isinstance(x, dict):
        return [[plain(k), plain(v)] for k, v in x.items()]
    if isinstance(x, (list, tuple, set, frozenset)) or hasattr(x, "popleft"):
        return [plain(y) for y in x]
    if isinstance(x, float) and x - x != 0:
        return None
    return x
`
  },
  build({ problem, code, inputs, wants }) {
    const body = inputs.map((input, i) => {
      const args2 = given2(self2, problem, input).join(", ");
      if (!isClass(problem))
        return `print("Example ${i + 1}:", json.dumps(plain(${snake(problem.call.name)}(${args2}))), " expected", ${json(json(wants[i]))})`;
      return `it = ${problem.call.name}(${args2})
print("Example ${i + 1}:", json.dumps(plain([${verbs(problem, input).map((v) => `it.${verbCall(self2, problem, v, snake(v[0]))}`).join(", ")}])), " expected", ${json(json(wants[i]))})`;
    });
    return `${some(self2, problem, ["tree", "list"])}${code}


# \u2500\u2500 Runs the examples \u2500\u2500
import json

${some(self2, problem, ["treeOf", "listOf", "ringOf", "plain"])}
${body.join("\n")}
`;
  }
};
var python_default = self2;

// src/algorithms/code/judge/python.js
var PAGE8 = (kit, code, call) => `import builtins, io, json, os, sys, time


def _page():
    now, dumps, loads = time.perf_counter_ns, json.dumps, json.loads
    lines, token = os.fdopen(os.dup(0), "rb"), ""
    token = lines.readline().decode().strip()
    real = os.dup(1)
    sys.stdin = io.StringIO("")
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    kit = {"__name__": "kit"}
    exec(${kit}, kit)
    call = loads(${call})
    plain = kit["plain"]
    spent = 0

    def put(text):
        for stream in (sys.stdout, sys.stderr):
            try:
                stream.flush()
            except BaseException:
                pass
        data = ("\\n@" + token + " " + text + "\\n").encode("utf-8", "replace")
        while data:
            data = data[os.write(real, data):]

    def no_input(*_):
        raise RuntimeError("input() has nothing to read here. The tests hand the values to your function.")

    def line_of(error):
        at, line = error.__traceback__, 0
        while at:
            if at.tb_frame.f_code.co_filename == "your-code":
                line = at.tb_lineno or 0
            at = at.tb_next
        return line

    def told(error):
        if isinstance(error, RecursionError):
            kind, text = "deep", ""
        elif isinstance(error, MemoryError):
            kind, text = "memory", ""
        elif isinstance(error, SyntaxError) and error.filename == "your-code":
            return "!compile %d %s" % (error.lineno or 0, dumps(str(error.msg)[:300]))
        else:
            try:
                words = str(error)
            except BaseException:
                words = ""
            kind, text = "error", (type(error).__name__ + (": " + words if words else ""))[:600]
        return "!%s %d %s" % (kind, line_of(error), dumps(text))

    def given(kind, value):
        if kind == "ring":
            return kit["ring_of"](value[0], value[1])
        if kind in ("tree", "list"):
            return kit[kind + "_of"](value)
        if kind == "double":
            return float(value)
        if kind.startswith(("tree", "list", "double")):
            return [given(kind[:-2], v) for v in value]
        return value

    def prepare():
        space = {"__name__": "__main__"}
        for name in ("TreeNode", "ListNode"):
            if name in kit:
                space[name] = kit[name]
        exec(compile(${code}, "your-code", "exec"), space)
        it = space.get(call["name"])
        if it is None and "calls" not in call and isinstance(space.get("Solution"), type):
            it = getattr(space["Solution"](), call["name"], None)
        return it

    def test(line):
        nonlocal spent
        data = loads(line)
        args = [given(kind, value) for (_, kind), value in zip(call["takes"], data)]
        if "calls" in call:
            steps = [(call["calls"][verb][0], [given(kind, v) for kind, v in zip(call["calls"][verb][1], rest)]) for verb, *rest in data[-1]]
            got = []
            start = now()
            try:
                one = it(*args)
                for verb, rest in steps:
                    got.append(getattr(one, verb)(*rest))
            finally:
                spent = now() - start
            return "=" + dumps(plain(got), separators=(",", ":"))
        held = [(key, x, dumps(plain(x))) for (key, _), x in zip(call["takes"], args) if key in call["stays"]]
        start = now()
        try:
            got = it(*args)
        finally:
            spent = now() - start
        for key, x, was in held:
            if dumps(plain(x)) != was:
                return "~" + key
        return "=" + dumps(plain(got), separators=(",", ":"))

    builtins.input = no_input
    try:
        it = prepare()
    except BaseException as error:
        return put("0 0 " + told(error))
    if not callable(it):
        return put('0 0 !missing 0 ""')
    put("ready")
    while True:
        line = lines.readline()
        since, spent = now(), 0
        if len(line) < 2:
            return
        try:
            text = test(line)
        except BaseException as error:
            text = told(error)
        put("%d %d %s" % (spent // 1000, (now() - since) // 1000, text))


_page()
`;
function build6({ problem, code }) {
  const { call } = problem, P = python_default.parts, tree2 = uses(problem, "tree"), ring = uses(problem, "ring"), list2 = ring || uses(problem, "list");
  const kit = [tree2 && P.tree, list2 && P.list, tree2 && P.treeOf, list2 && P.listOf, ring && P.ringOf, P.plain].filter(Boolean).join("\n");
  const told = { name: isClass(problem) ? call.name : snake(call.name), takes: fieldsOf(problem), stays: stays(problem), ...isClass(problem) && { calls: Object.fromEntries(doesOf(problem).map(([verb, takes]) => [verb, [snake(verb), takes.map(([, t]) => t)]])) } };
  return PAGE8(words(kit), words(code), words(JSON.stringify(told)));
}
var words = (text) => JSON.stringify(text).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`).replace(/(?:\\u[d][89ab]\w\w\\u[d][c-f]\w\w)/g, (pair) => `\\U${JSON.parse(`"${pair}"`).codePointAt(0).toString(16).padStart(8, "0")}`);

// src/algorithms/code/judge/rust.js
var full = (text) => text.replace(/\bRc<RefCell</g, "std::rc::Rc<std::cell::RefCell<");
var PAGE9 = (lines2, tree2, list2) => `mod page_ {
    use std::io::{BufRead, Write};
    use std::time::Instant;
${tree2 || list2 ? "    use std::{cell::RefCell, rc::Rc};\n" : ""}
    pub struct Page {
        line: Vec<u8>,
        at: usize,
        token: String,
        runs: bool,
        spent: u128,
        from: Instant,
        since: Instant,
    }
    thread_local!(static FAULT: std::cell::RefCell<(u32, String)> = std::cell::RefCell::new((0, String::new())));

    impl Page {
        pub fn next(&mut self) -> bool {
            self.line.clear();
            let _ = std::io::stdin().lock().read_until(10, &mut self.line);
            self.since = Instant::now();
            self.spent = 0;
            self.at = 1;
            self.line.len() > 2
        }
        pub fn go(&mut self) {
            self.runs = true;
            self.from = Instant::now();
        }
        pub fn rest(&mut self) {
            let took = self.from.elapsed().as_nanos();
            if self.runs {
                self.spent += took;
            }
            self.runs = false;
        }
        fn put(&self, text: &str) {
            let out = std::io::stdout();
            let mut out = out.lock();
            let _ = out.write_all(format!("\\n@{} {}\\n", self.token, text).as_bytes());
            let _ = out.flush();
        }
        pub fn say(&self, text: &str) {
            self.put(&format!("{} {} {}", self.spent / 1000, self.since.elapsed().as_micros(), text));
        }
        pub fn more(&mut self) -> bool {
            if self.line[self.at] == b',' {
                self.at += 1;
            }
            if self.line[self.at] == b']' {
                self.at += 1;
                return false;
            }
            true
        }
        pub fn open(&mut self) {
            self.at += 1;
        }
        fn piece(&mut self) -> &str {
            let start = self.at;
            while self.line[self.at] != b',' && self.line[self.at] != b']' {
                self.at += 1;
            }
            std::str::from_utf8(&self.line[start..self.at]).unwrap_or("0")
        }
        fn none(&mut self) -> bool {
            let none = self.line[self.at] == b'n';
            if none {
                self.at += 4;
            }
            none
        }
        fn four(&mut self) -> u32 {
            let n = std::str::from_utf8(&self.line[self.at..self.at + 4]).ok().and_then(|s| u32::from_str_radix(s, 16).ok()).unwrap_or(63);
            self.at += 4;
            n
        }
        pub fn take<T: Take>(&mut self) -> T {
            T::take(self)
        }
${list2 ? `        pub fn ring(&mut self) -> Option<Rc<RefCell<super::ListNode>>> {
            self.open();
            self.more();
            let values: Vec<i32> = self.take();
            self.more();
            let back = if self.none() { None } else { Some(i32::take(self) as usize) };
            self.more();
            chain(values, back)
        }
`.replace(/^[\s\S]*$/, (t) => list2 === "ring" ? t : "") : ""}    }

    pub trait Take {
        fn take(p: &mut Page) -> Self;
    }
    impl Take for i32 {
        fn take(p: &mut Page) -> Self {
            i64::take(p) as i32
        }
    }
    impl Take for i64 {
        fn take(p: &mut Page) -> Self {
            let minus = p.line[p.at] == b'-';
            if minus {
                p.at += 1;
            }
            let mut x = 0i64;
            while p.line[p.at].is_ascii_digit() {
                x = x.wrapping_mul(10).wrapping_add((p.line[p.at] - b'0') as i64);
                p.at += 1;
            }
            if minus { -x } else { x }
        }
    }
    impl Take for f64 {
        fn take(p: &mut Page) -> Self {
            p.piece().parse().unwrap_or(0.0)
        }
    }
    impl Take for bool {
        fn take(p: &mut Page) -> Self {
            p.piece() == "true"
        }
    }
    impl Take for String {
        fn take(p: &mut Page) -> Self {
            let mut all: Vec<u8> = vec![];
            p.at += 1;
            while p.line[p.at] != b'"' {
                let c = p.line[p.at];
                p.at += 1;
                if c != b'\\\\' {
                    all.push(c);
                    continue;
                }
                let c = p.line[p.at];
                p.at += 1;
                let odd = match c {
                    b'n' => '\\n',
                    b't' => '\\t',
                    b'r' => '\\r',
                    b'b' => '\\u{8}',
                    b'f' => '\\u{c}',
                    b'u' => {
                        let mut n = p.four();
                        if (0xd800..0xdc00).contains(&n) && p.line[p.at] == b'\\\\' {
                            p.at += 2;
                            n = 0x10000 + ((n & 1023) << 10) + (p.four() & 1023);
                        }
                        char::from_u32(n).unwrap_or('?')
                    }
                    _ => c as char,
                };
                all.extend_from_slice(odd.encode_utf8(&mut [0; 4]).as_bytes());
            }
            p.at += 1;
            String::from_utf8(all).unwrap_or_default()
        }
    }
    impl Take for char {
        fn take(p: &mut Page) -> Self {
            String::take(p).chars().next().unwrap_or(' ')
        }
    }
    impl<T: Take> Take for Vec<T> {
        fn take(p: &mut Page) -> Self {
            let mut all = vec![];
            p.at += 1;
            while p.more() {
                all.push(T::take(p));
            }
            all
        }
    }

    pub trait Show {
        fn show(&self, out: &mut String);
    }
    macro_rules! whole { ($($t:ty)*) => { $(impl Show for $t { fn show(&self, out: &mut String) { out.push_str(&self.to_string()); } })* } }
    whole!(i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize bool);
    impl Show for f64 {
        fn show(&self, out: &mut String) {
            if self.is_finite() { out.push_str(&self.to_string()) } else { out.push_str("null") }
        }
    }
    impl Show for f32 {
        fn show(&self, out: &mut String) {
            (*self as f64).show(out)
        }
    }
    impl Show for str {
        fn show(&self, out: &mut String) {
            out.push('"');
            for c in self.chars() {
                match c {
                    '"' | '\\\\' => {
                        out.push('\\\\');
                        out.push(c);
                    }
                    c if (c as u32) < 32 => out.push_str(&format!("\\\\u{:04x}", c as u32)),
                    c => out.push(c),
                }
            }
            out.push('"');
        }
    }
    impl Show for String {
        fn show(&self, out: &mut String) {
            self.as_str().show(out)
        }
    }
    impl Show for char {
        fn show(&self, out: &mut String) {
            self.to_string().show(out)
        }
    }
    impl<T: Show + ?Sized> Show for &T {
        fn show(&self, out: &mut String) {
            (**self).show(out)
        }
    }
    impl<T: Show> Show for [T] {
        fn show(&self, out: &mut String) {
            out.push('[');
            for (i, x) in self.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                x.show(out);
            }
            out.push(']');
        }
    }
    impl<T: Show> Show for Vec<T> {
        fn show(&self, out: &mut String) {
            self.as_slice().show(out)
        }
    }
    impl<T: Show, const N: usize> Show for [T; N] {
        fn show(&self, out: &mut String) {
            self.as_slice().show(out)
        }
    }
    impl<A: Show, B: Show> Show for (A, B) {
        fn show(&self, out: &mut String) {
            out.push('[');
            self.0.show(out);
            out.push(',');
            self.1.show(out);
            out.push(']');
        }
    }
    pub fn text<T: Show + ?Sized>(x: &T) -> String {
        let mut out = String::new();
        x.show(&mut out);
        out
    }
${tree2 ? `
    type Tree = Option<Rc<RefCell<super::TreeNode>>>;
    impl Take for Tree {
        fn take(p: &mut Page) -> Self {
            let mut all: Vec<Rc<RefCell<super::TreeNode>>> = vec![];
            let mut i = 0;
            p.open();
            while p.more() {
                if !p.none() {
                    let n = Rc::new(RefCell::new(super::TreeNode { value: i32::take(p), left: None, right: None }));
                    if i > 0 {
                        let mut up = all[(i - 1) / 2].borrow_mut();
                        if i % 2 == 1 { up.left = Some(n.clone()) } else { up.right = Some(n.clone()) }
                    }
                    all.push(n);
                }
                i += 1;
            }
            all.first().cloned()
        }
    }
    impl Show for Tree {
        fn show(&self, out: &mut String) {
            let mut all: Vec<Tree> = vec![self.clone()];
            let (mut i, mut last) = (0, 0);
            while i < all.len() && i < 400000 {
                if let Some(n) = all[i].clone() {
                    last = i + 1;
                    all.push(n.borrow().left.clone());
                    all.push(n.borrow().right.clone());
                }
                i += 1;
            }
            all.truncate(last);
            out.push('[');
            for (i, x) in all.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                match x {
                    Some(n) => n.borrow().value.show(out),
                    None => out.push_str("null"),
                }
            }
            out.push(']');
        }
    }
` : ""}${list2 === "ring" ? `
    type Chain = Option<Rc<RefCell<super::ListNode>>>;
    fn chain(values: Vec<i32>, back: Option<usize>) -> Chain {
        let all: Vec<_> = values.into_iter().map(|value| Rc::new(RefCell::new(super::ListNode { value, next: None }))).collect();
        for i in 1..all.len() {
            all[i - 1].borrow_mut().next = Some(all[i].clone());
        }
        if let (Some(last), Some(back)) = (all.last(), back) {
            last.borrow_mut().next = Some(all[back].clone());
        }
        all.first().cloned()
    }
    impl Take for Chain {
        fn take(p: &mut Page) -> Self {
            chain(Vec::take(p), None)
        }
    }
    impl Show for Chain {
        fn show(&self, out: &mut String) {
            let mut values = vec![];
            let mut at = self.clone();
            while let Some(n) = at {
                if values.len() == 250000 {
                    break;
                }
                values.push(n.borrow().value);
                at = n.borrow().next.clone();
            }
            values.show(out);
        }
    }
` : list2 ? `
    impl Take for Option<Box<super::ListNode>> {
        fn take(p: &mut Page) -> Self {
            let mut head = None;
            for value in Vec::<i32>::take(p).into_iter().rev() {
                head = Some(Box::new(super::ListNode { value, next: head }));
            }
            head
        }
    }
    impl Show for Option<Box<super::ListNode>> {
        fn show(&self, out: &mut String) {
            let mut values = vec![];
            let mut at = self;
            while let Some(n) = at {
                values.push(n.value);
                at = &n.next;
            }
            values.show(out);
        }
    }
` : ""}
    pub fn run(test: fn(&mut Page)) {
        let now = Instant::now();
        let mut p = Page { line: vec![], at: 0, token: String::new(), runs: false, spent: 0, from: now, since: now };
        p.next();
        p.token = String::from_utf8_lossy(&p.line).trim().to_string();
        std::panic::set_hook(Box::new(|info| {
            let line = info.location().filter(|at| at.file().ends_with("main.rs") && at.line() <= ${lines2}).map_or(0, |at| at.line());
            let said = info.payload();
            let words = said.downcast_ref::<&str>().map(|s| s.to_string()).or_else(|| said.downcast_ref::<String>().cloned()).unwrap_or_default();
            FAULT.with(|f| *f.borrow_mut() = (line, words));
        }));
        p.put("ready");
        while p.next() {
            if std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| test(&mut p))).is_err() {
                p.rest();
                let (line, words) = FAULT.with(|f| f.borrow().clone());
                let words: String = words.chars().take(600).collect();
                p.say(&format!("!error {} {}", line, text(&words)));
            }
        }
    }
}
`;
function build7({ problem, code }) {
  const { call } = problem, type5 = typeIn("rust", problem), F4 = FORMS.rust, fields = fieldsOf(problem).map(([k, t]) => [`${k}_`, t, k]), names = fields.map(([k]) => k).join(", ");
  const list2 = uses(problem, "ring") ? "ring" : uses(problem, "list") ? "list" : "", nodes = full(nodesOf("rust", problem));
  const take5 = ([k, t], own = "") => `p.more();
${own}    let ${k}: ${full(type5(t))} = p.${typeOf(t).base === "ring" ? "ring()" : "take()"};`;
  const reads = fields.map((f) => `    ${take5(f)}
`).join("");
  const same2 = stays(problem).map((k) => fields.find((f) => f[2] === k)).filter(([, t]) => ["tree", "ring"].includes(typeOf(t).base));
  const inside2 = /\bimpl\s+Solution\b/.test(code);
  const body = isClass(problem) ? `${reads}    let mut out = String::from("=[");
    p.more();
    p.open();
    p.go();
    let mut it = ${call.name}::new(${names});
    p.rest();
    while p.more() {
        p.open();
        p.more();
        let verb: String = p.take();
        if out.len() > 2 {
            out.push(',');
        }
${callsOf(doesOf(problem), (verb, takes, gives) => {
    const args2 = takes.map(([k, t]) => [`${k}_`, t]), run = `it.${F4.verb(verb)}(${args2.map(([k]) => k).join(", ")})`;
    return [`if verb == "${verb}" {`, ...args2.flatMap((a) => take5(a).split("\n").map((l, i) => i ? l : `    ${l}`)), "    p.go();", `    ${gives === "void" ? "" : "let got = "}${run};`, "    p.rest();", gives === "void" ? '    out.push_str("null");' : "    page_::Show::show(&got, &mut out);", "}"];
  }, "        ", " else ")}
        p.more();
    }
    out.push(']');
    p.say(&out);
` : `${reads}${same2.map(([k], i) => `    let (held${i}, was${i}) = (${k}.clone(), page_::text(&${k}));
`).join("")}    p.go();
    let got = ${inside2 ? "Solution::" : ""}${F4.name(call.name)}(${names});
    p.rest();
${same2.map(([, , k], i) => `    if page_::text(&held${i}) != was${i} {
        return p.say("~${k}");
    }
`).join("")}    p.say(&format!("={}", page_::text(&got)));
`;
  return `${code}

// \u2500\u2500 Added by the page \u2500\u2500
${inside2 && !/\bstruct\s+Solution\b/.test(code) ? "struct Solution;\n" : ""}${nodes}${PAGE9(code.split("\n").length, uses(problem, "tree"), list2)}fn page_test(p: &mut page_::Page) {
${body}}
fn main() {
    let _ = std::thread::Builder::new().name("page".into()).stack_size(128 << 20).spawn(|| page_::run(page_test)).unwrap().join();
}
`;
}

// src/algorithms/code/judge/ts.js
function build8({ problem, code }) {
  const { name } = problem.call, tree2 = uses(problem, "tree"), list2 = uses(problem, "ring") || uses(problem, "list"), one2 = (text) => `${text.replace(/\n\s*/g, (m, at) => /[{}]\s*$/.test(text.slice(0, at)) ? " " : "; ").trim()} `;
  return `${tree2 ? one2(FORMS.ts.tree) : ""}${list2 ? one2(FORMS.ts.list) : ""}${code}
;new Function("require", "it", "TreeNode", "ListNode", ${JSON.stringify(PAGE6(callOf(problem), kitOf(problem), code.split("\n").length))})(require, ${name}, ${tree2 ? "TreeNode" : "null"}, ${list2 ? "ListNode" : "null"})
export {}
`;
}

// src/algorithms/code/judged.js
var BUILD = { c: build, cpp, csharp: build2, go: build3, java, js: build4, kotlin: build5, python: build6, rust: build7, ts: build8 };
var FILES = { c: "main.c", cpp: "main.cpp", csharp: "Main.cs", go: "main.go", java: "Main.java", js: "main.js", kotlin: "Main.kt", python: "main.py", rust: "main.rs", ts: "main.ts" };
var JUDGED = Object.keys(BUILD);
var FELL = 70;
function judged(lang, problem, code, { version } = {}) {
  const main = FILES[lang];
  return { files: { [main]: BUILD[lang]({ problem, code: code.replaceAll("\r", ""), version }) }, main, first: 1 };
}
var BIG = /"\u0001(-?\d+)\u0001"/g;
var json2 = (x) => {
  let big3 = false;
  const text = JSON.stringify(x, (_, v) => typeof v === "bigint" ? (big3 = true, `${v}`) : v);
  return big3 ? text.replaceAll("\\u0001", "").replace(BIG, "$1") : text;
};
function stdinOf(problem, input) {
  const takes = Object.entries(problem.call.takes);
  const args2 = takes.filter(([, t]) => t.type !== "calls").map(([k, t]) => typeOf(t.type).base === "ring" ? [input[k].cells, input[k].back] : input[k]);
  if (isClass(problem))
    args2.push(input[takes.find(([, t]) => t.type === "calls")[0]]);
  return json2(args2);
}
function reader(problem, token) {
  const mark2 = `
@${token} `;
  let n = 0, ready3 = false;
  let before2 = [], tail = "\n", line = null;
  const clean = (text) => text.replaceAll("\r", "").replace(/^\n/, "");
  const one2 = (line2, printed) => {
    if (line2 === "ready") {
      ready3 = true;
      return { kind: "ready", printed };
    }
    const [, wall, whole, sort, rest] = line2.match(/^(\d+) (\d+) ([=~!])(.*)$/s) ?? [];
    if (!sort)
      return { kind: "test", n: n++, ms: 0, wall: 0, whole: 0, fault: "unread", printed };
    const at = { wall: wall / 1e3, whole: whole / 1e3 }, test = { kind: "test", n, ms: at.wall, ...at };
    if (sort === "!") {
      const [, fault, where, said] = rest.match(/^(\w+) (\d+) (.*)$/s) ?? [], words2 = { fault, text: read4(said) ?? "", line: +where || void 0, printed };
      if (!ready3)
        return { kind: "broken", ...words2 };
      n++;
      return { ...test, ...words2 };
    }
    n++;
    if (sort === "~")
      return { ...test, changed: rest, printed };
    const out = read4(rest);
    return out === void 0 ? { ...test, fault: "unread", printed } : { ...test, out, printed };
  };
  return {
    push(text) {
      const events = [];
      for (let rest = text; ; ) {
        if (!line) {
          const all = tail + rest, from = all.indexOf(mark2);
          if (from < 0) {
            const keep = Math.max(0, all.length - mark2.length + 1);
            before2.push(all.slice(0, keep));
            tail = all.slice(keep);
            return events;
          }
          before2.push(all.slice(0, from));
          rest = all.slice(from + mark2.length);
          line = [];
        }
        const to = rest.indexOf("\n");
        if (to < 0) {
          line.push(rest);
          return events;
        }
        line.push(rest.slice(0, to));
        events.push(one2(line.join("").replace(/\r$/, ""), clean(before2.join(""))));
        before2 = [];
        tail = "";
        line = null;
        rest = rest.slice(to);
      }
    },
    end: () => [{ kind: "rest", printed: clean(before2.join("") + (line ? "" : tail)) }]
  };
}
var read4 = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return void 0;
  }
};
var timeOf = ({ wall, whole }, cpu) => cpu === void 0 || !whole ? wall : Math.min(wall, cpu * wall / whole);

// src/algorithms/code/room.js
var howOf = ({ same: same2 }) => ({ "any order": "s", "any order inside": "ks", "any order inside too": "ss" })[same2] ?? "";
var SHORT = { b: "08", t: "09", n: "0a", f: "0c", r: "0d" };
var spelled = (x) => JSON.stringify(x ?? null).replace(/\\(.)/g, (all, c) => SHORT[c] ? `\\u00${SHORT[c]}` : all);
var sum = (text) => new TextEncoder().encode(text).reduce((h, c) => Math.imul(h ^ c, 16777619), 2166136261) >>> 0;
function mark(x, how) {
  if (!how || !Array.isArray(x))
    return sum(spelled(x));
  const all = x.map((y) => mark(y, how.slice(1)));
  return how[0] === "s" ? sum(`${all.reduce((a, b) => a + b >>> 0, 0)},${x.length}`) : sum(all.map((m) => `${m},`).join(""));
}
var markOf = (problem, value) => mark(value, howOf(problem)).toString(36).padStart(7, "0");

// scripts/algorithms/fixtures.mjs
var one = (slug, call, examples, code, spoils) => ({ slug, title: slug, call, examples, approaches: [{ id: "only", code }], spoils });
var ECHO = [
  ["bool", "boolean", "bool", [true, false]],
  ["double", "double", "double", [0.1, 1e9, -2.5]],
  ["long", "long", "long long", [9007199254740991, -9e9]],
  ["char", "char", "char", ["x", '"']],
  ["bool[]", "boolean[]", "vector<bool>", [[true, false], []]],
  ["double[]", "double[]", "vector<double>", [[0.5, 3], []]],
  ["long[]", "long[]", "vector<long long>", [[9e9], []]],
  ["string[]", "String[]", "vector<string>", [['a "b"', "", "c, d"], []]],
  ["string[][]", "String[][]", "vector<vector<string>>", [[["a"], []], []]],
  ["int[][]", "int[][]", "vector<vector<int>>", [[[1], [], [2, 3]], []]]
].map(([type5, java2, cpp2, values]) => one(`fixture-echo-${type5}`, { name: "echo", takes: { x: { type: type5 } }, gives: type5 }, values.map((x) => ({ in: { x }, out: x })), {
  python: "def echo(x):\n    return x",
  js: "const echo = (x) => x",
  java: `class Solution {
  static ${java2} echo(${java2} x) {
    return x;
  }
}`,
  cpp: `#include <string>
#include <vector>
using namespace std;
${cpp2} echo(${cpp2} x) { return x; }`
}));
var FIXTURES = [
  ...ECHO,
  one(
    "fixture-types",
    { name: "mixAll", takes: { a: { type: "string" }, b: { type: "bool" }, c: { type: "double" }, d: { type: "long" }, e: { type: "char" }, f: { type: "string[]" }, g: { type: "int[][]" }, h: { type: "string[][]" }, i: { type: "double[]" } }, gives: "string" },
    [{ in: { a: 'say "hi" \\', b: true, c: 2, d: 9e9, e: "x", f: ["a", "b"], g: [[1, 2], []], h: [["a", "b"], ["c", "d"]], i: [0.5, 2] }, out: 'say "hi" \\x|2|2|2|2' }],
    {
      python: 'def mix_all(a, b, c, d, e, f, g, h, i):\n    return a + e + "|" + str(len(f)) + "|" + str(len(g)) + "|" + str(len(h[1])) + "|" + str(len(i)) if b and d > 5e9 and c == 2.0 else "no"',
      js: 'const mixAll = (a, b, c, d, e, f, g, h, i) => (b && d > 5e9 && c === 2 ? a + e + "|" + [f.length, g.length, h[1].length, i.length].join("|") : "no")',
      java: 'class Solution {\n  static String mixAll(String a, boolean b, double c, long d, char e, String[] f, int[][] g, String[][] h, double[] i) {\n    return b && d > 5e9 && c == 2 ? a + e + "|" + f.length + "|" + g.length + "|" + h[1].length + "|" + i.length : "no";\n  }\n}',
      cpp: '#include <string>\n#include <vector>\nusing namespace std;\nstring mixAll(string a, bool b, double c, long long d, char e, vector<string>& f, vector<vector<int>>& g, vector<vector<string>>& h, vector<double>& i) {\n  return b && d > 5000000000LL && c == 2 ? a + e + "|" + to_string(f.size()) + "|" + to_string(g.size()) + "|" + to_string(h[1].size()) + "|" + to_string(i.size()) : "no";\n}'
    }
  ),
  one(
    "fixture-tree",
    { name: "mirror", takes: { root: { type: "tree" } }, gives: "tree" },
    [{ in: { root: [8, 3, 10, null, 6] }, out: [8, 10, 3, null, null, 6] }, { in: { root: [] }, out: [] }, { in: { root: [1, 2] }, out: [1, null, 2] }],
    {
      python: "def mirror(root):\n    if root:\n        root.left, root.right = mirror(root.right), mirror(root.left)\n    return root",
      js: "function mirror(root) { if (root) [root.left, root.right] = [mirror(root.right), mirror(root.left)]; return root }",
      java: "class Solution {\n  static TreeNode mirror(TreeNode root) {\n    if (root == null) return null;\n    TreeNode left = mirror(root.right);\n    root.right = mirror(root.left);\n    root.left = left;\n    return root;\n  }\n}",
      cpp: "#include <utility>\nusing namespace std;\nTreeNode* mirror(TreeNode* root) {\n  if (!root) return root;\n  swap(root->left, root->right);\n  mirror(root->left);\n  mirror(root->right);\n  return root;\n}"
    }
  ),
  one(
    "fixture-ring",
    { name: "lengthOf", takes: { head: { type: "ring" }, more: { type: "int" } }, gives: "int" },
    [{ in: { head: { cells: [3, 1, 4], back: 1 }, more: 0 }, out: 2 }, { in: { head: { cells: [7], back: 0 }, more: 5 }, out: 6 }, { in: { head: { cells: [1, 2, 3], back: null }, more: 0 }, out: 0 }, { in: { head: { cells: [], back: null }, more: 1 }, out: 1 }],
    {
      python: "def length_of(head: ListNode | None, more):\n    seen, at = {}, head\n    while at and at not in seen:\n        seen[at] = len(seen)\n        at = at.next\n    return more + (len(seen) - seen[at] if at else 0)",
      js: "function lengthOf(head, more) { const seen = new Map(); let at = head; while (at && !seen.has(at)) { seen.set(at, seen.size); at = at.next } return more + (at ? seen.size - seen.get(at) : 0) }",
      java: "import java.util.*;\n\nclass Solution {\n  static int lengthOf(ListNode head, int more) {\n    Map<ListNode, Integer> seen = new HashMap<>();\n    while (head != null && !seen.containsKey(head)) { seen.put(head, seen.size()); head = head.next; }\n    return more + (head == null ? 0 : seen.size() - seen.get(head));\n  }\n}",
      cpp: "#include <unordered_map>\nusing namespace std;\nint lengthOf(ListNode* head, int more) {\n  unordered_map<ListNode*, int> seen;\n  while (head && !seen.count(head)) { int n = seen.size(); seen[head] = n; head = head->next; }\n  return more + (head ? (int)seen.size() - seen[head] : 0);\n}"
    }
  ),
  one(
    "fixture-stays",
    { name: "topOf", takes: { root: { type: "tree", stays: true }, nums: { type: "int[]", stays: true }, extra: { type: "int" }, tail: { type: "ring", stays: true } }, gives: "int" },
    [{ in: { root: [8, 3, 10], nums: [5, 2, 9], extra: 1, tail: { cells: [4, 6], back: 0 } }, out: 28 }, { in: { root: [1, null, 2], nums: [1, 3, 2], extra: 0, tail: { cells: [2], back: null } }, out: 6 }],
    {
      python: "def top_of(root, nums, extra, tail):\n    return sorted(nums)[-1] + root.value + extra + (tail.next.value if tail.next else tail.value) + (4 if tail.next else 0)",
      js: "const topOf = (root, nums, extra, tail) => [...nums].sort((a, b) => b - a)[0] + root.value + extra + (tail.next ?? tail).value + (tail.next ? 4 : 0)",
      java: "class Solution {\n  static int topOf(TreeNode root, int[] nums, int extra, ListNode tail) {\n    int top = nums[0];\n    for (int x : nums) top = Math.max(top, x);\n    return top + root.value + extra + (tail.next == null ? tail.value : tail.next.value + 4);\n  }\n}",
      cpp: "#include <algorithm>\n#include <vector>\nusing namespace std;\nint topOf(TreeNode* root, vector<int>& nums, int extra, ListNode* tail) {\n  return *max_element(nums.begin(), nums.end()) + root->value + extra + (tail->next ? tail->next->value + 4 : tail->value);\n}"
    },
    {
      python: "def top_of(root, nums, extra, tail):\n    out = max(nums) + root.value + extra + (tail.next.value + 4 if tail.next else tail.value)\n    root.left = root\n    return out",
      js: "const topOf = (root, nums, extra, tail) => { nums.sort((a, b) => b - a); return nums[0] + root.value + extra + (tail.next ?? tail).value + (tail.next ? 4 : 0) }",
      java: "class Solution {\n  static int topOf(TreeNode root, int[] nums, int extra, ListNode tail) {\n    java.util.Arrays.sort(nums);\n    return nums[nums.length - 1] + root.value + extra + (tail.next == null ? tail.value : tail.next.value + 4);\n  }\n}",
      cpp: "#include <algorithm>\n#include <vector>\nusing namespace std;\nint topOf(TreeNode* root, vector<int>& nums, int extra, ListNode* tail) {\n  int out = *max_element(nums.begin(), nums.end()) + root->value + extra + (tail->next ? tail->next->value + 4 : tail->value);\n  tail->next = nullptr;\n  nums.push_back(1);\n  return out;\n}"
    }
  ),
  one(
    "fixture-list",
    { name: "joinAll", takes: { lists: { type: "list[]" }, tail: { type: "list" } }, gives: "list" },
    [{ in: { lists: [[1, 2], [], [3]], tail: [9] }, out: [1, 2, 3, 9] }, { in: { lists: [], tail: [] }, out: [] }],
    {
      python: "def join_all(lists, tail):\n    for head in reversed(lists):\n        values = []\n        while head:\n            values.append(head.value)\n            head = head.next\n        for v in reversed(values):\n            tail = ListNode(v, tail)\n    return tail",
      js: "function joinAll(lists, tail) { for (const head of lists.reverse()) { const v = []; for (let n = head; n; n = n.next) v.push(n.value); for (const x of v.reverse()) tail = new ListNode(x, tail) } return tail }",
      java: "class Solution {\n  static ListNode joinAll(ListNode[] lists, ListNode tail) {\n    for (int i = lists.length - 1; i >= 0; i--) {\n      ListNode end = lists[i];\n      if (end == null) continue;\n      while (end.next != null) end = end.next;\n      end.next = tail;\n      tail = lists[i];\n    }\n    return tail;\n  }\n}",
      cpp: "#include <vector>\nusing namespace std;\nListNode* joinAll(vector<ListNode*>& lists, ListNode* tail) {\n  for (int i = (int)lists.size() - 1; i >= 0; i--) {\n    ListNode* end = lists[i];\n    if (!end) continue;\n    while (end->next) end = end->next;\n    end->next = tail;\n    tail = lists[i];\n  }\n  return tail;\n}"
    }
  )
];
var WORD = 'loud "\xE9"\n';
var FAULT = "x".repeat(400);
var shout = (n) => n % 3 === 1 ? null : n % 3 ? "ok" : WORD.repeat(30 + n);
var LOUD = {
  slug: "loud",
  title: "loud",
  call: { name: "shout", takes: { n: { type: "int" } }, gives: "string" },
  inputs: Array.from({ length: 38 }, (_, n) => ({ n })),
  approaches: [{ id: "only", code: {
    java: `class Solution {
  static String shout(int n) {
    System.out.println("hello " + n);
    System.err.print("=000fake");
    if (n % 6 == 4) return shout(n) + shout(n);
    if (n % 3 == 1) throw new IllegalStateException("${FAULT}");
    for (int i = 0; i < 200; i++) System.out.print("0123456789");
    return n % 3 == 2 ? "ok" : "loud \\"\\u00e9\\"\\n".repeat(30 + n);
  }
}`,
    cpp: `#include <cstdio>
#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;
string shout(int n) {
  printf("hello %d\\n", n);
  cerr << "=000fake";
  if (n % 3 == 1) throw runtime_error("${FAULT}");
  for (int i = 0; i < 20000; i++) printf("0123456789"), fflush(stdout);
  for (int i = 0; i < 200; i++) cout << "0123456789" << endl;
  string all;
  for (int i = 0; i < 30 + n; i++) all += "loud \\"\xE9\\"\\n";
  return n % 3 == 2 ? "ok" : all;
}`
  } }],
  fault(got2) {
    const { read: read5, printed } = got2, first = got2.findIndex((r) => r.kind);
    if (printed > 1e3)
      return `prints ${printed} letters`;
    for (const [n, r] of got2.entries()) {
      if (r.late)
        return `test ${n + 1} has no answer`;
      if (n % 3 === 1 ? !/^[de]$/.test(r.kind) : r.mark ? r.mark !== markOf(LOUD, shout(n)) : r.out !== shout(n))
        return `test ${n + 1} gives ${JSON.stringify(r).slice(0, 200)}`;
    }
    if (!got2[first].error.includes("x".repeat(60)))
      return `the first error is cut: ${got2[first].error}`;
    if (!read5.printed.includes("hello 0") || !read5.lost || read5.printed.length > 200)
      return `of the prints this is left: ${JSON.stringify(read5.printed)}, ${read5.lost} letters lost`;
    return "";
  }
};
var sums = (total, one2) => ({
  java: `class Solution {
  static long[] sums(int[] a, int[][] b, String c) {
    ${total} x = 0, y = 0, z = 0;
    for (int v : a) x += v;
    for (int[] r : b) for (int v : r) y += v;
    for (char v : c.toCharArray()) z += v == 'a' ? 1 : 0;
    return new long[]{x, y, z};
  }
}`,
  cpp: `#include <string>
#include <vector>
using namespace std;
vector<long long> sums(vector<int>& a, vector<vector<int>>& b, string c) {
  ${one2} x = 0, y = 0, z = 0;
  for (int v : a) x += v;
  for (auto& r : b) for (int v : r) y += v;
  for (char v : c) z += v == 'a';
  return {(long long)x, (long long)y, (long long)z};
}`
});
var WIDE = {
  slug: "fixture-wide",
  title: "fixture-wide",
  call: { name: "sums", takes: { a: { type: "int[]" }, b: { type: "int[][]" }, c: { type: "string" } }, gives: "long[]" },
  examples: [{ in: { a: [1, 2], b: [[3], [4, 5]], c: "aba" }, out: [3, 12, 2] }],
  large: [2e3, 1e5],
  random: (r, n = 5) => ({ a: r.ints(n, 0, 1e6), b: r.list(3, () => r.ints(2, 0, 9)), c: r.word(5) }),
  worst: (n) => ({ a: Array(n).fill(1e6), b: Array.from({ length: n / 2 }, (_, i) => [1e5, i % 7]), c: "ab".repeat(n / 2) }),
  approaches: [{ id: "only", code: { js: "function sums(a, b, c) { const add = (x) => x.reduce((s, v) => s + v, 0); return [add(a), add(b.flat()), [...c].filter((v) => v === 'a').length] }", ...sums("long", "long long") } }],
  narrow: sums("int", "unsigned")
};

// scripts/algorithms/judged-cases.mjs
var ODD = ["", 'a "b" \\ / c', "caf\xE9 \xFC", "\u65E5\u672C \u20AC", "\u{1F600}!", "tab	line\nend\r", "it's <b>&amp;</b>", " ", "\x7F", "%s %d \\n ${x} #{y}"];
var TYPES = {
  int: [0, -1, 2147483647, -2147483648],
  long: [0, 9007199254740991, -9007199254740991, -9e9],
  double: [0, 0.1, -2.5, 1e9, 1e-7, 123456.789],
  bool: [true, false],
  string: ODD,
  char: ["x", '"', "\\", "'", " ", "{"],
  "int[]": [[], [5], [1, -2, 2147483647]],
  "long[]": [[], [9007199254740991, -1]],
  "double[]": [[], [0.5, 3, -1e9]],
  "bool[]": [[], [true, false, true]],
  "string[]": [[], ODD, [""]],
  "int[][]": [[], [[]], [[1], [], [2, -3]]],
  "string[][]": [[], [[]], [["a", '\xE9"'], [], [""]]],
  "long[][]": [[[9007199254740991], []]],
  "char[]": [[], ["a", '"', " "]],
  "char[][]": [[["a", "#"], [], ['"']]],
  tree: [[], [1], [8, 3, 10, null, 6, null, 14, 4, 7, 13], [1, null, 2, null, 3], [-5, 2147483647, -2147483648]],
  list: [[], [7], [1, 2, 3, -4]],
  "list[]": [[], [[], [1, 2], []], [[5]]],
  "tree[]": [[[], [1, null, 2]], []]
};
var LAST = { python: /return [^\n]*$/, js: /return [^;]*;(?=\n}$)/, ts: /return [^;]*;(?=\n}$)/, java: /return [^;]*;(?=\n  }\n}$)/, csharp: /return [^;]*;(?=\n  }\n}$)/, kotlin: /return [^\n]*(?=\n}$)/, cpp: /return [^;]*;(?=\n}$)/, go: /return [^\n]*(?=\n}$)/, rust: /[^\n]*(?=\n}$)/ };
var SAME2 = { rust: "    x", python: "return x", kotlin: "return x", go: "return x" };
var filled = (lang, p) => {
  const empty = starter(lang, p), full2 = empty.replace(LAST[lang], SAME2[lang] ?? "return x;");
  if (full2 === empty)
    throw new Error(`${lang}: nothing to fill in
${empty}`);
  return full2;
};
var inC = (p, type5) => {
  const d = type5.split("[]").length - 1, text = starter("c", p);
  return text.replace(/\n(?: {2}\*return[^\n]*\n)* {2}return [^;]*;(?=\n}$)/, `
${d ? "  *returnSize = xSize;\n" : ""}${d > 1 ? "  *returnColumnSizes = xColSize;\n" : ""}  return x;`);
};
var ECHO2 = Object.entries(TYPES).map(([type5, values]) => {
  const p = { slug: `echo-${type5}`, call: { name: "echoIt", takes: { x: { type: type5 } }, gives: type5 }, examples: values.map((x) => ({ in: { x }, out: x })) };
  return { p, code: (lang) => lang === "c" ? inC(p, type5) : filled(lang, p) };
});
var task = (slug, call, examples, code) => ({ p: { slug, call, examples: examples.map(([input, out]) => ({ in: input, out })) }, code: (lang) => code[lang] });
var int = { type: "int" };
var ints = { type: "int[]" };
var tree = { type: "tree" };
var list = { type: "list" };
var TASKS = [
  // The sides of a tree changed over: nodes are read, changed and given back.
  task("mirror", { name: "mirrorTree", takes: { root: tree }, gives: "tree" }, [[{ root: [8, 3, 10, null, 6] }, [8, 10, 3, null, null, 6]], [{ root: [] }, []], [{ root: [1, 2] }, [1, null, 2]]], {
    python: "def mirror_tree(root: TreeNode | None) -> TreeNode | None:\n    if root:\n        root.left, root.right = mirror_tree(root.right), mirror_tree(root.left)\n    return root",
    js: "function mirrorTree(root) { if (root) [root.left, root.right] = [mirrorTree(root.right), mirrorTree(root.left)]; return root }",
    ts: "function mirrorTree(root: TreeNode | null): TreeNode | null { if (root) [root.left, root.right] = [mirrorTree(root.right), mirrorTree(root.left)]; return root }",
    java: "class Solution {\n  static TreeNode mirrorTree(TreeNode root) {\n    if (root == null) return null;\n    TreeNode left = mirrorTree(root.right);\n    root.right = mirrorTree(root.left);\n    root.left = left;\n    return root;\n  }\n}",
    csharp: "class Solution {\n  public static TreeNode MirrorTree(TreeNode root) {\n    if (root == null) return null;\n    (root.left, root.right) = (MirrorTree(root.right), MirrorTree(root.left));\n    return root;\n  }\n}",
    kotlin: "fun mirrorTree(root: TreeNode?): TreeNode? {\n  if (root == null) return null\n  val left = mirrorTree(root.right)\n  root.right = mirrorTree(root.left)\n  root.left = left\n  return root\n}",
    cpp: "#include <utility>\nTreeNode* mirrorTree(TreeNode* root) {\n  if (!root) return root;\n  std::swap(root->left, root->right);\n  mirrorTree(root->left);\n  mirrorTree(root->right);\n  return root;\n}",
    c: "#include <stddef.h>\nstruct TreeNode* mirrorTree(struct TreeNode* root) {\n  if (!root) return NULL;\n  struct TreeNode* left = mirrorTree(root->right);\n  root->right = mirrorTree(root->left);\n  root->left = left;\n  return root;\n}",
    go: "package main\n\nfunc mirrorTree(root *TreeNode) *TreeNode {\n	if root == nil {\n		return nil\n	}\n	root.Left, root.Right = mirrorTree(root.Right), mirrorTree(root.Left)\n	return root\n}",
    rust: "use std::cell::RefCell;\nuse std::rc::Rc;\n\nfn mirror_tree(root: Option<Rc<RefCell<TreeNode>>>) -> Option<Rc<RefCell<TreeNode>>> {\n    if let Some(node) = &root {\n        let mut n = node.borrow_mut();\n        let (left, right) = (n.left.take(), n.right.take());\n        n.left = mirror_tree(right);\n        n.right = mirror_tree(left);\n    }\n    root\n}"
  }),
  // Lists put behind each other, with new nodes in front.
  task("front", { name: "addFront", takes: { head: list, value: int }, gives: "list" }, [[{ head: [1, 2], value: 9 }, [9, 1, 2]], [{ head: [], value: 3 }, [3]]], {
    python: "def add_front(head, value):\n    return ListNode(value, head)",
    js: "const addFront = (head, value) => new ListNode(value, head)",
    ts: "function addFront(head: ListNode | null, value: number): ListNode | null { return new ListNode(value, head) }",
    java: "class Solution { static ListNode addFront(ListNode head, int value) { return new ListNode(value, head); } }",
    csharp: "class Solution { public static ListNode AddFront(ListNode head, int value) { return new ListNode(value, head); } }",
    kotlin: "fun addFront(head: ListNode?, value: Int): ListNode? = ListNode(value, head)",
    cpp: "ListNode* addFront(ListNode* head, int value) { return new ListNode(value, head); }",
    c: "#include <stdlib.h>\nstruct ListNode* addFront(struct ListNode* head, int value) {\n  struct ListNode* n = malloc(sizeof *n);\n  n->value = value;\n  n->next = head;\n  return n;\n}",
    go: "package main\n\nfunc addFront(head *ListNode, value int) *ListNode { return &ListNode{value, head} }",
    rust: "fn add_front(head: Option<Box<ListNode>>, value: i32) -> Option<Box<ListNode>> {\n    let mut n = ListNode::new(value);\n    n.next = head;\n    Some(Box::new(n))\n}"
  }),
  // How many steps until a place comes a second time: the end leads back into the list.
  task("ring", { name: "ringLength", takes: { head: { type: "ring" }, more: int }, gives: "int" }, [[{ head: { cells: [3, 1, 4], back: 1 }, more: 0 }, 2], [{ head: { cells: [7], back: 0 }, more: 5 }, 6], [{ head: { cells: [1, 2, 3], back: null }, more: 0 }, 0], [{ head: { cells: [], back: null }, more: 1 }, 1]], {
    python: "def ring_length(head, more):\n    seen = {}\n    while head and head not in seen:\n        seen[head] = len(seen)\n        head = head.next\n    return more + (len(seen) - seen[head] if head else 0)",
    js: "function ringLength(head, more) { const seen = new Map(); while (head && !seen.has(head)) { seen.set(head, seen.size); head = head.next } return more + (head ? seen.size - seen.get(head) : 0) }",
    ts: "function ringLength(head: ListNode | null, more: number): number { const seen = new Map<ListNode, number>(); while (head && !seen.has(head)) { seen.set(head, seen.size); head = head.next } return more + (head ? seen.size - seen.get(head)! : 0) }",
    java: "import java.util.*;\n\nclass Solution {\n  static int ringLength(ListNode head, int more) {\n    Map<ListNode, Integer> seen = new IdentityHashMap<>();\n    while (head != null && !seen.containsKey(head)) { seen.put(head, seen.size()); head = head.next; }\n    return more + (head == null ? 0 : seen.size() - seen.get(head));\n  }\n}",
    csharp: "using System.Collections.Generic;\n\nclass Solution {\n  public static int RingLength(ListNode head, int more) {\n    var seen = new Dictionary<ListNode, int>();\n    while (head != null && !seen.ContainsKey(head)) { seen[head] = seen.Count; head = head.next; }\n    return more + (head == null ? 0 : seen.Count - seen[head]);\n  }\n}",
    kotlin: "fun ringLength(head: ListNode?, more: Int): Int {\n  val seen = HashMap<ListNode, Int>()\n  var at = head\n  while (at != null && at !in seen) { seen[at] = seen.size; at = at.next }\n  return more + (if (at == null) 0 else seen.size - seen[at]!!)\n}",
    cpp: "#include <unordered_map>\nint ringLength(ListNode* head, int more) {\n  std::unordered_map<ListNode*, int> seen;\n  while (head && !seen.count(head)) { int n = seen.size(); seen[head] = n; head = head->next; }\n  return more + (head ? (int)seen.size() - seen[head] : 0);\n}",
    c: "#include <stddef.h>\nint ringLength(struct ListNode* head, int more) {\n  struct ListNode *slow = head, *fast = head;\n  while (fast && fast->next) {\n    slow = slow->next; fast = fast->next->next;\n    if (slow == fast) { int n = 1; for (slow = slow->next; slow != fast; slow = slow->next) n++; return more + n; }\n  }\n  return more;\n}",
    go: "package main\n\nfunc ringLength(head *ListNode, more int) int {\n	seen := map[*ListNode]int{}\n	for ; head != nil; head = head.Next {\n		if at, ok := seen[head]; ok {\n			return more + len(seen) - at\n		}\n		seen[head] = len(seen)\n	}\n	return more\n}",
    rust: "use std::cell::RefCell;\nuse std::collections::HashMap;\nuse std::rc::Rc;\n\nfn ring_length(head: Option<Rc<RefCell<ListNode>>>, more: i32) -> i32 {\n    let mut seen = HashMap::new();\n    let mut at = head;\n    while let Some(n) = at {\n        let id = Rc::as_ptr(&n) as usize;\n        if let Some(was) = seen.get(&id) {\n            return more + seen.len() as i32 - was;\n        }\n        seen.insert(id, seen.len() as i32);\n        at = n.borrow().next.clone();\n    }\n    more\n}"
  }),
  // A class: a constructor with an argument, calls that give a number, a text, a list, nothing.
  task(
    "shelf",
    { kind: "class", name: "BookShelf", takes: { room: int, steps: { type: "calls" } }, does: { put: { takes: { name: "string", pages: "int" }, gives: "bool" }, count: { gives: "int" }, last: { gives: "string" }, clear: {}, sizes: { gives: "int[]" } } },
    [[{ room: 2, steps: [["count"], ["put", 'a "\xE9"', 5], ["put", "b", 7], ["put", "c", 9], ["last"], ["sizes"], ["clear"], ["count"], ["sizes"]] }, [0, true, true, false, "b", [5, 7], null, 0, []]], [{ room: 0, steps: [["put", "x", 1], ["last"]] }, [false, ""]], [{ room: 1, steps: [] }, []]],
    {
      python: 'class BookShelf:\n    def __init__(self, room):\n        self.room, self.all = room, []\n\n    def put(self, name, pages):\n        if len(self.all) == self.room:\n            return False\n        self.all.append((name, pages))\n        return True\n\n    def count(self):\n        return len(self.all)\n\n    def last(self):\n        return self.all[-1][0] if self.all else ""\n\n    def clear(self):\n        self.all = []\n\n    def sizes(self):\n        return [p for _, p in self.all]',
      js: 'class BookShelf {\n  constructor(room) { this.room = room; this.all = [] }\n  put(name, pages) { if (this.all.length === this.room) return false; this.all.push([name, pages]); return true }\n  count() { return this.all.length }\n  last() { return this.all.at(-1)?.[0] ?? "" }\n  clear() { this.all = [] }\n  sizes() { return this.all.map((b) => b[1]) }\n}',
      ts: 'class BookShelf {\n  private all: [string, number][] = []\n  constructor(private room: number) {}\n  put(name: string, pages: number): boolean { if (this.all.length === this.room) return false; this.all.push([name, pages]); return true }\n  count(): number { return this.all.length }\n  last(): string { return this.all.length ? this.all[this.all.length - 1][0] : "" }\n  clear(): void { this.all = [] }\n  sizes(): number[] { return this.all.map((b) => b[1]) }\n}',
      java: 'import java.util.*;\n\nclass BookShelf {\n  final int room;\n  final List<String> names = new ArrayList<>();\n  final List<Integer> pages = new ArrayList<>();\n  BookShelf(int room) { this.room = room; }\n  boolean put(String name, int n) { if (names.size() == room) return false; names.add(name); pages.add(n); return true; }\n  int count() { return names.size(); }\n  String last() { return names.isEmpty() ? "" : names.get(names.size() - 1); }\n  void clear() { names.clear(); pages.clear(); }\n  int[] sizes() { return pages.stream().mapToInt(x -> x).toArray(); }\n}',
      csharp: 'using System.Collections.Generic;\nusing System.Linq;\n\nclass BookShelf {\n  readonly int room;\n  readonly List<(string name, int pages)> all = new();\n  public BookShelf(int room) { this.room = room; }\n  public bool Put(string name, int pages) { if (all.Count == room) return false; all.Add((name, pages)); return true; }\n  public int Count() => all.Count;\n  public string Last() => all.Count == 0 ? "" : all[^1].name;\n  public void Clear() => all.Clear();\n  public int[] Sizes() => all.Select(b => b.pages).ToArray();\n}',
      kotlin: 'class BookShelf(val room: Int) {\n  private val all = mutableListOf<Pair<String, Int>>()\n  fun put(name: String, pages: Int): Boolean { if (all.size == room) return false; all.add(name to pages); return true }\n  fun count(): Int = all.size\n  fun last(): String = all.lastOrNull()?.first ?: ""\n  fun clear() { all.clear() }\n  fun sizes(): IntArray = all.map { it.second }.toIntArray()\n}',
      cpp: '#include <string>\n#include <vector>\nusing namespace std;\n\nclass BookShelf {\n  size_t room;\n  vector<pair<string, int>> all;\n public:\n  BookShelf(int room) : room(room) {}\n  bool put(const string& name, int pages) { if (all.size() == room) return false; all.push_back({name, pages}); return true; }\n  int count() { return all.size(); }\n  string last() { return all.empty() ? "" : all.back().first; }\n  void clear() { all.clear(); }\n  vector<int> sizes() { vector<int> out; for (auto& b : all) out.push_back(b.second); return out; }\n};',
      c: '#include <stdbool.h>\n#include <stdlib.h>\n#include <string.h>\n\ntypedef struct {\n  int room, size, *pages;\n  char** names;\n} BookShelf;\n\nBookShelf* bookShelfCreate(int room) {\n  BookShelf* s = calloc(1, sizeof *s);\n  s->room = room;\n  s->pages = calloc(room + 1, sizeof(int));\n  s->names = calloc(room + 1, sizeof(char*));\n  return s;\n}\n\nbool bookShelfPut(BookShelf* obj, char* name, int pages) {\n  if (obj->size == obj->room) return false;\n  obj->names[obj->size] = name;\n  obj->pages[obj->size++] = pages;\n  return true;\n}\n\nint bookShelfCount(BookShelf* obj) { return obj->size; }\n\nchar* bookShelfLast(BookShelf* obj) { return obj->size ? obj->names[obj->size - 1] : ""; }\n\nvoid bookShelfClear(BookShelf* obj) { obj->size = 0; }\n\nint* bookShelfSizes(BookShelf* obj, int* returnSize) {\n  *returnSize = obj->size;\n  int* out = malloc((obj->size + 1) * sizeof(int));\n  for (int i = 0; i < obj->size; i++) out[i] = obj->pages[i];\n  return out;\n}\n\nvoid bookShelfFree(BookShelf* obj) {\n  free(obj->pages);\n  free(obj->names);\n  free(obj);\n}',
      go: 'package main\n\ntype BookShelf struct {\n	room  int\n	names []string\n	pages []int\n}\n\nfunc NewBookShelf(room int) *BookShelf { return &BookShelf{room: room} }\n\nfunc (s *BookShelf) Put(name string, pages int) bool {\n	if len(s.names) == s.room {\n		return false\n	}\n	s.names, s.pages = append(s.names, name), append(s.pages, pages)\n	return true\n}\n\nfunc (s *BookShelf) Count() int { return len(s.names) }\n\nfunc (s *BookShelf) Last() string {\n	if len(s.names) == 0 {\n		return ""\n	}\n	return s.names[len(s.names)-1]\n}\n\nfunc (s *BookShelf) Clear() { s.names, s.pages = nil, nil }\n\nfunc (s *BookShelf) Sizes() []int { return s.pages }',
      rust: "struct BookShelf {\n    room: usize,\n    all: Vec<(String, i32)>,\n}\n\nimpl BookShelf {\n    fn new(room: i32) -> Self {\n        BookShelf { room: room as usize, all: vec![] }\n    }\n\n    fn put(&mut self, name: String, pages: i32) -> bool {\n        if self.all.len() == self.room {\n            return false;\n        }\n        self.all.push((name, pages));\n        true\n    }\n\n    fn count(&self) -> i32 {\n        self.all.len() as i32\n    }\n\n    fn last(&self) -> String {\n        self.all.last().map(|b| b.0.clone()).unwrap_or_default()\n    }\n\n    fn clear(&mut self) {\n        self.all.clear();\n    }\n\n    fn sizes(&self) -> Vec<i32> {\n        self.all.iter().map(|b| b.1).collect()\n    }\n}"
    }
  )
];
var KINDS = [
  { kind: 0, want: (r) => r.out === 0 && /hello/.test(r.printed) },
  { kind: 1, want: (r, seen) => r.fault === "error" && seen(r) },
  { kind: 2, want: (r, seen) => r.fault === "deep" && seen(r) },
  { kind: 3, want: (r, seen) => r.late && seen(r) },
  { kind: 4, want: (r) => r.out === 4 && /caf\u00e9/.test(r.printed) }
];
var FAULTS = {
  p: { slug: "faults", call: { name: "breakIt", takes: { kind: int, nums: ints }, gives: "int" }, examples: [] },
  inputs: KINDS.map(({ kind }) => ({ kind, nums: [1, 2, 3] })),
  wants: KINDS.map((k) => k.want),
  // The line of the mistake in kind 1, where the language can tell it. C# names the method instead.
  line: { python: 7, js: 5, ts: 5, java: 6, kotlin: 6, go: 17, rust: 8 },
  code: {
    python: 'def deeper(n):\n    return 1 + deeper(n + 1)\n\ndef break_it(kind, nums):\n    print("hello" if kind == 0 else "caf\xE9")\n    if kind == 1:\n        return nums[9]\n    if kind == 2:\n        return deeper(0)\n    while kind == 3:\n        pass\n    return kind',
    js: 'const deeper = (n) => 1 + deeper(n + 1)\nfunction breakIt(kind, nums) {\n  console.log(kind === 0 ? "hello" : "caf\xE9")\n  if (kind === 1)\n    return nums[9].size\n  if (kind === 2) return deeper(0)\n  while (kind === 3);\n  return kind\n}',
    ts: 'const deeper = (n: number): number => 1 + deeper(n + 1)\nfunction breakIt(kind: number, nums: number[]): number {\n  console.log(kind === 0 ? "hello" : "caf\xE9")\n  if (kind === 1)\n    return (nums[9] as any).size\n  if (kind === 2) return deeper(0)\n  while (kind === 3);\n  return kind\n}',
    java: 'class Solution {\n  static int deeper(int n) { return 1 + deeper(n + 1); }\n  static int breakIt(int kind, int[] nums) {\n    System.out.println(kind == 0 ? "hello" : "caf\xE9");\n    if (kind == 1)\n      return nums[9];\n    if (kind == 2) return deeper(0);\n    while (kind == 3);\n    return kind;\n  }\n}',
    csharp: 'using System;\n\nclass Solution {\n  static int Deeper(int n) { return 1 + Deeper(n + 1) * 2; }\n  public static int BreakIt(int kind, int[] nums) {\n    Console.WriteLine(kind == 0 ? "hello" : "caf\xE9");\n    if (kind == 1)\n      return nums[9];\n    if (kind == 2) return Deeper(0);\n    while (kind == 3);\n    return kind;\n  }\n}',
    kotlin: 'fun deeper(n: Int): Int = 1 + deeper(n + 1)\n\nfun breakIt(kind: Int, nums: IntArray): Int {\n  println(if (kind == 0) "hello" else "caf\xE9")\n  if (kind == 1)\n    return nums[9]\n  if (kind == 2) return deeper(0)\n  while (kind == 3) {}\n  return kind\n}',
    cpp: '#include <cstdio>\n#include <vector>\n#include <stdexcept>\nusing namespace std;\n__attribute__((noinline)) int deeper(volatile int n) { volatile int room[64]; room[n % 64] = n; return 1 + deeper(n + 1) * room[n % 64]; }\nint breakIt(int kind, vector<int>& nums) {\n  printf("%s\\n", kind == 0 ? "hello" : "caf\xE9");\n  if (kind == 1) return nums.at(9);\n  if (kind == 2) return deeper(0);\n  volatile int on = kind;\n  while (on == 3);\n  return kind;\n}',
    c: '#include <stdio.h>\n#include <stdlib.h>\n__attribute__((noinline)) int deeper(volatile int n) { volatile int room[64]; room[n % 64] = n; return 1 + deeper(n + 1) * room[n % 64]; }\nint breakIt(int kind, int* nums, int numsSize) {\n  printf("%s\\n", kind == 0 ? "hello" : "caf\xE9");\n  volatile int* none = NULL;\n  if (kind == 1) return *none;\n  if (kind == 2) return deeper(0);\n  volatile int on = kind;\n  while (on == 3);\n  return kind;\n}',
    go: 'package main\n\nimport (\n	"fmt"\n)\n\nfunc deeper(n int) int { return 1 + deeper(n+1)*2 }\n\nfunc breakIt(kind int, nums []int) int {\n	word := "caf\xE9"\n	if kind == 0 {\n		word = "hello"\n	}\n	fmt.Println(word)\n	at := 9\n	if kind == 1 {\n		return nums[at]\n	}\n	if kind == 2 {\n		return deeper(0)\n	}\n	for kind == 3 {\n	}\n	return kind\n}',
    rust: '#[allow(unconditional_recursion)]\n#[inline(never)]\nfn deeper(n: i32) -> i32 { let room = std::hint::black_box([n; 64]); 1 ^ deeper(n ^ 1) ^ room[7] }\n\nfn break_it(kind: i32, nums: Vec<i32>) -> i32 {\n    println!("{}", if kind == 0 { "hello" } else { "caf\xE9" });\n    if kind == 1 {\n        return nums[9];\n    }\n    if kind == 2 {\n        return deeper(0);\n    }\n    while std::hint::black_box(kind) == 3 {}\n    kind\n}'
  }
};
var SPELLING = {
  python: "def break_it(kind, nums):\n    x = 1\n    return x +* 2",
  js: "function breakIt(kind, nums) {\n  const x = 1\n  return x +* 2\n}",
  ts: "function breakIt(kind: number, nums: number[]): number {\n  const x = 1\n  return x +* 2\n}",
  java: "class Solution {\n  static int breakIt(int kind, int[] nums) {\n    return kind +* 2;\n  }\n}",
  csharp: "class Solution {\n  public static int BreakIt(int kind, int[] nums) {\n    return kind +* ;\n  }\n}",
  kotlin: "fun breakIt(kind: Int, nums: IntArray): Int {\n  val x = 1\n  return y + x\n}",
  cpp: "#include <vector>\nint breakIt(int kind, std::vector<int>& nums) {\n  return y + 2;\n}",
  c: "int breakIt(int kind, int* nums, int numsSize) {\n  int x = 1;\n  return y + x;\n}",
  go: "package main\nfunc breakIt(kind int, nums []int) int {\n	return y + 2\n}",
  rust: "fn break_it(kind: i32, nums: Vec<i32>) -> i32 {\n    let x = 1;\n    return y + x;\n}"
};
var MISSING = Object.fromEntries(Object.entries(SPELLING).map(([lang, text]) => [lang, text.replace(/breakIt|BreakIt|break_it/, (n) => n.replace(/reak/, "roke")).replace(/\by\b|\+\* ?;?/, (m) => m === "y" ? "1" : /;/.test(m) ? "+ 1;" : "+")]));
var habit = (lang, name, code, call = { name: "addUp", takes: { nums: ints }, gives: "long" }, examples = [[{ nums: [2147483647, 1] }, 2147483648]]) => ({ lang, p: { slug: `habit-${name}`, call, examples: examples.map(([input, out]) => ({ in: input, out })) }, code });
var HABITS = [
  habit("cpp", "int is long long", "#include <bits/stdc++.h>\n#define int long long\nusing namespace std;\nint addUp(vector<int>& nums) { int s = 0; for (int x : nums) s += x; return s; }"),
  habit("cpp", "class Solution", "using namespace std;\nclass Solution {\npublic:\n  long long addUp(vector<int>& nums) { return accumulate(nums.begin(), nums.end(), 0LL); }\n};"),
  habit("cpp", "fast input", '#include <iostream>\nusing namespace std;\nstatic int fast = (ios::sync_with_stdio(false), cin.tie(nullptr), 0);\nlong long addUp(vector<int> nums) { long long s = fast; for (int x : nums) s += x; cout << "sum " << s << "\\n"; return s; }'),
  habit("java", "public class Solution", "package my.home;\nimport java.util.*;\npublic class Solution {\n  public long addUp(int[] nums) { long s = 0; for (int x : nums) s += x; return s; }\n}"),
  habit("java", "a list as the answer", "import java.util.*;\nclass Solution {\n  public List<List<Integer>> addUp(int[] nums) { return Arrays.asList(Arrays.asList(nums[0]), new ArrayList<>()); }\n}", { name: "addUp", takes: { nums: ints }, gives: "int[][]" }, [[{ nums: [4] }, [[4], []]]]),
  habit("python", "class Solution", "from typing import List\nclass Solution:\n    def add_up(self, nums: List[int]) -> int:\n        return sum(nums)"),
  habit("python", "more depth", "import sys\nsys.setrecursionlimit(10**6)\ndef add_up(nums):\n    def go(i):\n        return 0 if i == 20000 else 1 + go(i + 1)\n    return sum(nums) + go(0) - 20000"),
  habit("js", "var and a BigInt", "var addUp = function (nums) { return nums.reduce((s, x) => s + BigInt(x), 0n) };"),
  habit("kotlin", "class Solution", "class Solution {\n  fun addUp(nums: IntArray): Long = nums.sumOf { it.toLong() }\n}"),
  habit("kotlin", "a list as the answer", "class Solution {\n  fun addUp(nums: IntArray): List<List<Int>> = listOf(listOf(nums[0]), listOf())\n}", { name: "addUp", takes: { nums: ints }, gives: "int[][]" }, [[{ nums: [4] }, [[4], []]]]),
  habit("csharp", "public class Solution", "public class Solution {\n  public long AddUp(int[] nums) { long s = 0; foreach (var x in nums) s += x; return s; }\n}"),
  habit("csharp", "a list as the answer", "using System.Collections.Generic;\npublic class Solution {\n  public IList<IList<int>> AddUp(int[] nums) => new List<IList<int>> { new List<int> { nums[0] }, new int[0] };\n}", { name: "addUp", takes: { nums: ints }, gives: "int[][]" }, [[{ nums: [4] }, [[4], []]]]),
  habit("go", "no package line", 'import "sort"\n\nfunc addUp(nums []int) int64 {\n	sort.Ints(nums)\n	var s int64\n	for _, x := range nums {\n		s += int64(x)\n	}\n	return s\n}'),
  habit("rust", "impl Solution", "impl Solution {\n    pub fn add_up(nums: Vec<i32>) -> i64 {\n        nums.iter().map(|&x| x as i64).sum()\n    }\n}"),
  habit("c", "libc names", "#include <math.h>\n#include <stdlib.h>\nlong long addUp(int* nums, int numsSize) { long long s = 0; for (int i = 0; i < numsSize; i++) s += llabs(nums[i]); return s + (long long)sqrt(0); }")
];
var MEMORY = {
  p: { slug: "memory", call: { name: "hold", takes: { mb: { type: "int" } }, gives: "int" } },
  sizes: [0, 50, 200, 400],
  // the last one is more than the 256 MB it may have
  code: {
    python: "def hold(mb):\n    a = bytearray(mb * 1048576)\n    for i in range(0, len(a), 4096):\n        a[i] = 1\n    return sum(a[::4096]) // 256",
    js: "function hold(mb) {\n  const all = []\n  for (let k = 0; k < mb; k++) all.push(new Uint8Array(1048576).fill(1))\n  return all.reduce((s, a) => s + a[9], 0)\n}",
    ts: "function hold(mb: number): number {\n  const all: Uint8Array[] = []\n  for (let k = 0; k < mb; k++) all.push(new Uint8Array(1048576).fill(1))\n  return all.reduce((s, a) => s + a[9], 0)\n}",
    java: "class Solution {\n  static int hold(int mb) {\n    byte[][] all = new byte[mb][];\n    int s = 0;\n    for (int k = 0; k < mb; k++) { all[k] = new byte[1048576]; java.util.Arrays.fill(all[k], (byte) 1); }\n    for (byte[] a : all) s += a[9];\n    return s;\n  }\n}",
    cpp: "#include <bits/stdc++.h>\nusing namespace std;\nint hold(int mb) {\n    vector<char> a((size_t) mb * 1048576, 1);\n    int s = 0;\n    for (size_t i = 9; i < a.size(); i += 1048576) s += a[i];\n    return s;\n}",
    c: "#include <stdlib.h>\n#include <string.h>\nint hold(int mb) {\n    char *a = malloc((size_t) mb * 1048576 + 1);\n    if (!a) abort();\n    memset(a, 1, (size_t) mb * 1048576);\n    int s = 0;\n    for (int k = 0; k < mb; k++) s += a[(size_t) k * 1048576 + 9];\n    free(a);\n    return s;\n}",
    go: "package main\n\nfunc hold(mb int) int {\n	all := make([][]byte, mb)\n	s := 0\n	for k := range all {\n		all[k] = make([]byte, 1048576)\n		for i := range all[k] {\n			all[k][i] = 1\n		}\n	}\n	for _, a := range all {\n		s += int(a[9])\n	}\n	return s\n}",
    rust: "fn hold(mb: i32) -> i32 {\n    let a = vec![1u8; mb as usize * 1048576];\n    (0..mb as usize).map(|k| a[k * 1048576 + 9] as i32).sum()\n}",
    csharp: "class Solution {\n  public static int Hold(int mb) {\n    var all = new byte[mb][];\n    for (int k = 0; k < mb; k++) { all[k] = new byte[1048576]; System.Array.Fill(all[k], (byte) 1); }\n    int s = 0;\n    foreach (var a in all) s += a[9];\n    return s;\n  }\n}",
    kotlin: "fun hold(mb: Int): Int {\n    val all = Array(mb) { ByteArray(1048576) { 1 } }\n    return all.sumOf { it[9].toInt() }\n}"
  }
};
var CLOCK = {
  p: { slug: "clock", call: { name: "workFor", takes: { ms: { type: "int" } }, gives: "int" } },
  times: [0, 40, 150],
  code: {
    python: "import time\ndef work_for(ms):\n    t = time.perf_counter()\n    while (time.perf_counter() - t) * 1000 < ms:\n        pass\n    return ms",
    js: "function workFor(ms) {\n  const t = process.hrtime.bigint()\n  while (Number(process.hrtime.bigint() - t) < ms * 1e6);\n  return ms\n}",
    ts: "function workFor(ms: number): number {\n  const t = process.hrtime.bigint()\n  while (Number(process.hrtime.bigint() - t) < ms * 1e6);\n  return ms\n}",
    java: "class Solution {\n  static int workFor(int ms) {\n    long t = System.nanoTime();\n    while (System.nanoTime() - t < ms * 1000000L);\n    return ms;\n  }\n}",
    cpp: "#include <bits/stdc++.h>\nusing namespace std;\nint workFor(int ms) {\n  auto t = chrono::steady_clock::now();\n  while (chrono::steady_clock::now() - t < chrono::milliseconds(ms));\n  return ms;\n}",
    c: "#include <time.h>\n#ifdef _WIN32\ndouble now(void) { return clock() * 1000.0 / CLOCKS_PER_SEC; }\n#else\ndouble now(void) { struct timespec t; timespec_get(&t, TIME_UTC); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }\n#endif\nint workFor(int ms) {\n  double t = now();\n  while (now() - t < ms);\n  return ms;\n}",
    go: 'package main\n\nimport "time"\n\nfunc workFor(ms int) int {\n	t := time.Now()\n	for time.Since(t) < time.Duration(ms)*time.Millisecond {\n	}\n	return ms\n}',
    rust: "use std::time::{Duration, Instant};\n\nfn work_for(ms: i32) -> i32 {\n    let t = Instant::now();\n    while t.elapsed() < Duration::from_millis(ms as u64) {}\n    ms\n}",
    csharp: "using System.Diagnostics;\n\nclass Solution {\n  public static int WorkFor(int ms) {\n    var t = Stopwatch.StartNew();\n    while (t.Elapsed.TotalMilliseconds < ms) { }\n    return ms;\n  }\n}",
    kotlin: "fun workFor(ms: Int): Int {\n  val t = System.nanoTime()\n  while (System.nanoTime() - t < ms * 1000000L) { }\n  return ms\n}"
  }
};
var VALUES = {
  code: `class Point { constructor(x) { this.x = x; this.next = null } }
const showAll = () => console.log([1, 2, 3, 4, 5, 6, 7, 8], { a: 1, 'b c': [[1, [2, [3]]]] }, new Map([[1, 'a']]), new Set(['x', 2]), new Point(1), new Int32Array([1, 2]), null, undefined, -0, 5n, 'a text', ['a text', "it's"], () => 1)`,
  text: `[ 1, 2, 3, 4, 5, 6, 7, 8 ] { a: 1, 'b c': [ [ 1, [Array] ] ] } Map(1) { 1 => 'a' } Set(2) { 'x', 2 } Point { x: 1, next: null } Int32Array(2) [ 1, 2 ] null undefined -0 5n a text [ 'a text', "it's" ] [Function (anonymous)]`
};
var PRINTS = {
  p: { slug: "prints", call: { name: "tellAll", takes: { n: { type: "int" } }, gives: "int" } },
  sizes: [3, 1e4],
  text: (n) => Array.from({ length: n }, (_, i) => `${i}
`).join(""),
  code: {
    python: "def tell_all(n):\n    for i in range(n):\n        print(i)\n    return n",
    js: "function tellAll(n) {\n  for (let i = 0; i < n; i++) console.log(i)\n  return n\n}",
    ts: "function tellAll(n: number): number {\n  for (let i = 0; i < n; i++) console.log(i)\n  return n\n}",
    java: "class Solution {\n  static int tellAll(int n) {\n    for (int i = 0; i < n; i++) System.out.println(i);\n    return n;\n  }\n}",
    cpp: "#include <bits/stdc++.h>\nusing namespace std;\nint tellAll(int n) {\n  ios::sync_with_stdio(false);\n  for (int i = 0; i < n; i++) cout << i << endl;\n  return n;\n}",
    c: '#include <stdio.h>\nint tellAll(int n) {\n  for (int i = 0; i < n; i++) { printf("%d\\n", i); fflush(stdout); }\n  return n;\n}',
    go: 'package main\n\nimport "fmt"\n\nfunc tellAll(n int) int {\n	for i := 0; i < n; i++ {\n		fmt.Println(i)\n	}\n	return n\n}',
    rust: 'fn tell_all(n: i32) -> i32 {\n    for i in 0..n {\n        println!("{}", i);\n    }\n    n\n}',
    csharp: "using System;\n\nclass Solution {\n  public static int TellAll(int n) {\n    for (int i = 0; i < n; i++) Console.WriteLine(i);\n    return n;\n  }\n}",
    kotlin: "fun tellAll(n: Int): Int {\n  for (i in 0 until n) println(i)\n  return n\n}"
  }
};

// scripts/algorithms/judged-room.mjs
import { randomBytes } from "node:crypto";

// src/algorithms/code/mistakes.js
var SAID = {
  gcc: /^(?:your-code|(?:.*[\\/])?main\.c(?:pp)?):(\d+):(?:\d+:)? (?:fatal )?error: (.*)$/gm,
  java: /^(?:.*[\\/])?Main\.java:(\d+): error: (.*)$/gm,
  csharp: /^(?:.*[\\/])?Main\.cs\((\d+),\d+\): error \w+: (.*?)(?: \[.*\])?$/gm,
  kotlin: /^(?:.*[\\/])?Main\.kt:(\d+):\d+: error: (.*)$/gm,
  go: /^(?:.*[\\/])?main\.go:(\d+):(?:\d+:)? (.*)$/gm,
  rust: /^error(?:\[\w+\])?: (.*)\n\s*--> (?:.*[\\/])?main\.rs:(\d+):\d+/gm,
  ts: /^(?:.*[\\/])?main\.ts(?:\((\d+),\d+\)|:(\d+):\d+)(?: -|:) error TS\d+: (.*)$/gm
};
SAID.c = SAID.cpp = SAID.gcc;
var SHOWN = { js: /main\.js:(\d+)\n[\s\S]*?^(SyntaxError: .*)$/m, python: /(?:main\.py|your-code)", line (\d+)[\s\S]*?^(\w*(?:Error|Exception): .*)$/m };
var COLOUR = /\u001b\[[\d;]*m/g;
var lines = (code) => code.split("\n").length;
function compileSaid(lang, said, code) {
  const text = said.replaceAll("\r", "").replace(COLOUR, ""), most = lines(code), all = [];
  const shown = SHOWN[lang]?.exec(text);
  if (shown)
    return { fault: "compile", line: Math.min(+shown[1], most), text: shown[2].slice(0, 600), all: "" };
  for (const m of text.matchAll(SAID[lang] ?? /$^/g))
    all.push(lang === "rust" ? { line: +m[2], text: m[1] } : lang === "ts" ? { line: +(m[1] ?? m[2]), text: m[3] } : { line: +m[1], text: m[2] });
  const own = all.filter((m) => m.line >= 1 && m.line <= most), list2 = own.map((m) => `Line ${m.line}: ${m.text}`).slice(0, 20).join("\n");
  if (own.length)
    return { fault: "compile", line: own[0].line, text: own[0].text.slice(0, 600), all: list2.slice(0, 4e3) };
  const first = all[0]?.text ?? text.split("\n").find((l) => l.trim()) ?? "";
  return { fault: "compile", line: void 0, text: first.slice(0, 600), all: "", ours: !!all.length || /undefined reference to/.test(text) };
}
var DEEP = /overflowed its stack|^Stack overflow|stack exceeds \d+-byte limit|StackOverflowError|Maximum call stack/m;
var MEMORY2 = /heap out of memory|out of memory|OutOfMemory|memory allocation of \d+ bytes failed|cannot allocate memory|bad_alloc|^MemoryError/im;
var SIGNAL = { SIGSEGV: "It used memory that is not its own: a place outside a list, or a pointer that leads nowhere.", SIGBUS: "It used memory that is not its own.", SIGFPE: "It divided by zero.", SIGILL: "It divided by zero, or came to a place that no run may reach.", SIGTRAP: "It divided by zero, or came to a place that no run may reach." };
function crashSaid(lang, { exit, signal, text: said = "", ready: ready3 }, code) {
  const text = said.replaceAll("\r", "").replace(COLOUR, ""), most = lines(code);
  const line = [...text.matchAll(/(?:main|your-code)(?:\.\w+)?:(\d+)/gi)].map((m) => +m[1]).find((n) => n >= 1);
  const at = line === void 0 ? void 0 : Math.min(line, most);
  const spelling = !ready3 && /^(SyntaxError): (.*)$/m.exec(text);
  if (spelling)
    return { fault: "compile", line: at, text: spelling[2].slice(0, 600) };
  if (DEEP.test(text))
    return { fault: "deep", line: at, text: "" };
  if (MEMORY2.test(text))
    return { fault: "memory", line: at, text: "" };
  if (SIGNAL[signal])
    return { fault: "error", line: at, text: SIGNAL[signal] };
  const words2 = text.trim().split("\n").find((l) => /^(?:panic|fatal error|thread .* panicked|\w*(?:Error|Exception)\b|terminate called)/.test(l.trim()))?.trim();
  return { fault: "error", line: at, text: (words2 ?? (exit === 0 ? "The program ended by itself before it gave an answer." : `The program ended by itself${exit ? ` with the number ${exit}` : ""} before it gave an answer.`)).slice(0, 600) };
}

// scripts/algorithms/judged-room.mjs
function stretch({ room, lang, p, code, tests, from, ms, results, memory, starts }) {
  return new Promise((done, fail) => {
    const token = randomBytes(18).toString("base64").replace(/\W/g, "x"), read5 = reader(p, token), text = new TextDecoder(), begin2 = performance.now(), wall = ms + 2e4;
    let n = from, proc, ended = false, isReady = false, line = Promise.resolve();
    const ask = () => proc.write(Buffer.from(`${stdinOf(p, tests[n])}
`));
    const take5 = async (e) => {
      if (ended || e.kind === "rest")
        return;
      if (e.kind === "broken") {
        ended = true;
        for (; n < tests.length; n++)
          results[n] = { error: `${e.fault}: ${e.text}`, ...e };
        proc.kill();
        return;
      }
      const lap = await proc.lap({ cpuMs: ms * 1.5 + 200, wallMs: wall });
      if (e.kind === "ready") {
        isReady = true;
        starts.push(performance.now() - begin2);
        ask();
        return;
      }
      const { wall: clock, whole, out, changed, fault, text: words2, line: at, printed } = e, took = timeOf(e, lap.cpuMs), more = { ms: took, wall: clock, whole, cpu: lap.cpuMs, memory: lap.memory / 1048576, ...printed && { printed } };
      results[n] = took > ms ? { error: `${Math.round(took)} ms, ${ms} are allowed`, late: true, fault: "slow", ...more } : fault ? { error: `${fault}: ${words2 ?? ""}`, fault, text: words2, line: at, ...more } : changed ? { error: `${changed} is not as it was before the call`, changed, ...more } : { out, ...more };
      if (++n < tests.length)
        ask();
      else {
        ended = true;
        proc.end();
      }
    };
    const onOut = (data) => {
      for (const e of read5.push(text.decode(data, { stream: true })))
        line = line.then(() => take5(e));
    };
    Promise.resolve(room.start({ memory, outputBytes: 4 * 1048576, cpuMs: ms * 1.5 + 5e3, wallMs: wall, onOut })).then((started) => {
      proc = started;
      proc.write(Buffer.from(`${token}
`));
      return proc.done;
    }).then(async ({ end, code: exit, signal, stderr }) => {
      await line;
      if (!ended && !(n > from && end === "exit" && exit === FELL)) {
        const said = end === "time" ? { fault: "slow", text: "" } : end === "memory" ? { fault: "memory", text: "" } : end === "output" ? { fault: "loud", text: "" } : crashSaid(lang, { exit, signal, text: String(stderr ?? ""), ready: isReady }, code), entry = { error: `${said.fault}: ${said.text} (${end}, ${exit ?? signal})`, late: end === "time", ...said, ...read5.end()[0].printed && { printed: read5.end()[0].printed } };
        if (!isReady)
          for (; n < tests.length; n++)
            results[n] = entry;
        else
          results[n++] = entry;
      }
      done(n);
    }).catch(fail);
  });
}
async function runInRoom({ open }, jobs2, { lanes = +process.env.LANES || 2, memory = 256 } = {}) {
  const all = /* @__PURE__ */ new Map(), rest = [...jobs2];
  const one2 = async ({ key, p, lang, inputs, ms = 1e4, version, code: text }) => {
    const code = withoutMarks(text).text, results = [], starts = [], room = await open({ lang, version, files: judged(lang, p, code, { version }).files });
    let made;
    try {
      made = await room.compile({});
      if (!made.ok) {
        const said = made.end === "time" || made.end === "memory" ? { fault: "compile", text: `the compiler ran out of ${made.end}` } : compileSaid(lang, made.text, code);
        inputs.forEach((_, n) => {
          results[n] = { error: `does not compile${said.line ? `, line ${said.line}` : ""}: ${said.text}`, ...said, said: made.text };
        });
      } else
        for (let n = 0; n < inputs.length; )
          n = await stretch({ room, lang, p, code, tests: inputs, from: n, ms, results, memory, starts });
    } finally {
      await room.close();
    }
    all.set(key, Object.assign(results, { compileMs: made?.ms ?? 0, compileMemory: (made?.memory ?? 0) / 1048576, starts }));
  };
  await Promise.all(Array.from({ length: Math.min(lanes, jobs2.length) }, async () => {
    while (rest.length)
      await one2(rest.shift());
  }));
  return all;
}

// scripts/algorithms/judged-run.mjs
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes as randomBytes2 } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
var WIN = process.platform === "win32";
var HOME = process.env.COMPILERS;
var inside = (name) => HOME && existsSync(`${HOME}/${name}`) ? `${HOME}/${name}/${readdirSync(`${HOME}/${name}`)[0]}/bin/` : "";
var JDK = inside("jdk");
var GCC = inside("gcc");
var exe = (at, name) => `${at}${name}${WIN && at ? ".exe" : ""}`;
var ENV = { ...process.env, ...GCC && { PATH: `${GCC}${path.delimiter}${process.env.PATH}` }, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" };
var found = (tool) => {
  try {
    execFileSync(WIN ? "where" : "which", [tool], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
};
var TSC = found("tsc");
var gcc = (tool, std, ...more) => (at, v) => [exe(GCC, tool), ["-O2", "-w", `-std=${v ?? std}`, ...more, "-fmax-errors=20", "-o", `${at}/main.exe`, `${at}/main.${tool === "gcc" ? "c" : "cpp"}`, "-lm", ...WIN ? ["-Wl,--stack,268435456"] : []]];
var jvm = (main) => (at) => [exe(JDK, "java"), ["-Xss64m", "-Xmx1g", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=4", "-cp", at, main]];
var HOW = {
  c: { make: gcc("gcc", "gnu17"), run: (at) => [`${at}/main.exe`, []] },
  cpp: { make: (at, v) => {
    const [tool, args2] = gcc("g++", "c++17")(at, v);
    return [tool, ["-I", headers(v ?? "c++17"), ...args2]];
  }, run: (at) => [`${at}/main.exe`, []] },
  java: { make: (at, v) => [exe(JDK, "javac"), [...v ? ["--release", v] : [], "-nowarn", "-Xlint:-options", "-encoding", "UTF-8", "-d", at, `${at}/Main.java`]], run: jvm("Main") },
  python: { run: (at) => ["python", ["-I", `${at}/main.py`]] },
  js: { run: (at) => [process.execPath, ["--stack-size=3900", `${at}/main.js`]] },
  // Without tsc on this machine esbuild takes the types away, and nobody looks at them.
  ts: { make: (at) => !TSC ? [process.execPath, ["-e", `const fs = require('fs'); try { fs.writeFileSync('main.js', require(${JSON.stringify(fileURLToPath(new URL("../../node_modules/esbuild", import.meta.url)))}).transformSync(fs.readFileSync('main.ts', 'utf8'), { loader: 'ts', format: 'cjs', sourcemap: 'inline', sourcefile: 'main.ts' }).code) } catch (e) { for (const { location: at, text } of e.errors) console.log('main.ts(' + at.line + ',' + at.column + '): error TS1000: ' + text); process.exitCode = 1 }`], { cwd: at }] : ["tsc", ["--target", "es2023", "--module", "commonjs", "--ignoreConfig", "--skipLibCheck", "--inlineSourceMap", "--strict", "false", `${at}/main.ts`]], run: (at) => [process.execPath, ["--enable-source-maps", "--stack-size=3900", `${at}/main.js`]] },
  rust: { make: (at, v) => ["rustc", ["-O", "-A", "warnings", "--edition", v ?? "2021", "-o", `${at}/main.exe`, `${at}/main.rs`]], run: (at) => [`${at}/main.exe`, []] },
  go: { make: (at) => ["go", ["build", "-o", `${at}/main.exe`, `${at}/main.go`]], run: (at) => [`${at}/main.exe`, []] },
  csharp: { files: { "Main.csproj": '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><Nullable>disable</Nullable><ImplicitUsings>disable</ImplicitUsings><AllowUnsafeBlocks>true</AllowUnsafeBlocks><InvariantGlobalization>true</InvariantGlobalization><TieredPGO>false</TieredPGO><NoWarn>$(NoWarn);CS0162;CS0168;CS0219;CS0414;CS0649;CS8632</NoWarn><AssemblyName>main</AssemblyName></PropertyGroup></Project>' }, make: (at) => ["dotnet", ["build", `${at}/Main.csproj`, "-c", "Release", "-v", "q", "-o", `${at}/out`]], run: (at) => ["dotnet", [`${at}/out/main.dll`]] },
  kotlin: { make: (at) => ["kotlinc", [`${at}/Main.kt`, "-nowarn", "-include-runtime", "-d", `${at}/main.jar`]], run: (at) => [exe(JDK, "java"), ["-Xss64m", "-Xmx1g", "-XX:+UseSerialGC", "-jar", `${at}/main.jar`]] }
};
var ready = /* @__PURE__ */ new Map();
function headers(std) {
  if (!ready.has(std)) {
    const name = std.replace(/\W/g, "p"), at = path.join(tmpdir(), `algo-headers-${process.pid}-${name}`), kept2 = process.env.CPP_HEADERS && path.join(process.env.CPP_HEADERS, name);
    if (kept2 && existsSync(`${kept2}/bits/stdc++.h.gch`)) {
      ready.set(std, kept2);
      return kept2;
    }
    mkdirSync(`${at}/bits`, { recursive: true });
    writeFileSync(`${at}/bits/stdc++.h`, "#include_next <bits/stdc++.h>\n");
    try {
      execFileSync(exe(GCC, "g++"), ["-O2", "-w", `-std=${std}`, "-x", "c++-header", `${at}/bits/stdc++.h`, "-o", `${at}/bits/stdc++.h.gch`], { env: ENV, stdio: "pipe" });
    } catch {
    }
    let stays2 = false;
    if (kept2)
      try {
        mkdirSync(process.env.CPP_HEADERS, { recursive: true });
        renameSync(at, kept2);
        stays2 = true;
      } catch {
      }
    if (!stays2)
      process.on("exit", () => rmSync(at, { recursive: true, force: true }));
    ready.set(std, stays2 ? kept2 : at);
  }
  return ready.get(std);
}
var checksTypes = (lang) => lang !== "ts" || TSC;
function canRun(lang) {
  const how = HOW[lang], [tool] = (how.make ?? how.run)(tmpdir());
  return existsSync(tool) || found(tool);
}
var WINDOWS = { 3221225477: "SIGSEGV", 3221225620: "SIGFPE", 3221226505: "SIGABRT" };
var finish = (tool, args2, options) => new Promise((done) => {
  const child = spawn(tool, args2, { windowsHide: true, env: ENV, shell: WIN && !path.isAbsolute(tool) && /tsc|kotlinc/.test(tool), ...options });
  let text = "";
  child.stdout.on("data", (d) => {
    text += d;
  });
  child.stderr.on("data", (d) => {
    text += d;
  });
  child.on("error", (e) => done({ code: -1, text: String(e) }));
  child.on("close", (code) => done({ code, text }));
});
function stretch2({ at, lang, p, code, tests, from, ms, results }) {
  return new Promise((done) => {
    const [tool, args2] = HOW[lang].run(at), child = spawn(tool, args2, { windowsHide: true, env: ENV, cwd: at });
    const token = randomBytes2(18).toString("base64").replace(/\W/g, "x"), read5 = reader(p, token);
    let n = from, err = "", timer, ended = false, isReady = false, rest = "";
    const memory = () => {
      try {
        return +/VmHWM:\s+(\d+)/.exec(readFileSync(`/proc/${child.pid}/status`, "utf8"))[1] / 1024;
      } catch {
        return void 0;
      }
    };
    const late = () => {
      ended = true;
      results[n] = { error: `stopped after ${ms} ms`, late: true, fault: "slow", ms };
      child.kill("SIGKILL");
    };
    const ask = () => {
      child.stdin.write(`${stdinOf(p, tests[n])}
`);
      timer = setTimeout(late, ms + 1500);
    };
    const take5 = (e) => {
      if (ended)
        return;
      if (e.kind === "ready") {
        isReady = true;
        clearTimeout(timer);
        ask();
        return;
      }
      if (e.kind === "broken") {
        ended = true;
        for (; n < tests.length; n++)
          results[n] = { error: `${e.fault}: ${e.text}`, ...e };
        child.kill("SIGKILL");
        return;
      }
      if (e.kind === "rest") {
        rest = e.printed;
        return;
      }
      clearTimeout(timer);
      const { ms: took, wall, whole, out, changed, fault, text, line, printed } = e, more = { ms: took, wall, whole, memory: memory(), ...printed && { printed } };
      results[n] = took > ms ? { error: `${Math.round(took)} ms, ${ms} are allowed`, late: true, fault: "slow", ...more } : fault ? { error: `${fault}: ${text ?? ""}`, fault, text, line, ...more } : changed ? { error: `${changed} is not as it was before the call`, changed, ...more } : { out, ...more };
      if (++n < tests.length)
        ask();
      else {
        ended = true;
        child.stdin.end();
      }
    };
    child.stdin.write(`${token}
`);
    timer = setTimeout(late, 2e4);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      for (const e of read5.push(d))
        take5(e);
    });
    child.stderr.on("data", (d) => {
      err = (err + d).slice(-4e3);
    });
    child.stdin.on("error", () => {
    });
    child.on("error", (e) => {
      err += e;
    });
    child.on("close", (exit, signal) => {
      clearTimeout(timer);
      read5.end().forEach(take5);
      if (!ended && n > from && exit === FELL)
        return done(n);
      if (!ended) {
        const said = crashSaid(lang, { exit, signal: signal ?? WINDOWS[exit], text: exit === 3221225725 ? "Stack overflow" : err, ready: isReady }, code);
        if (!isReady)
          for (; n < tests.length; n++)
            results[n] = { error: `${said.fault}: ${said.text}`, ...said };
        else
          results[n++] = { error: `${said.fault}: ${said.text}`, ...said, ...rest && { printed: rest } };
      } else if (n < tests.length)
        n++;
      done(n);
    });
  });
}
async function runJudged(jobs2, { lanes = +process.env.LANES || 2 } = {}) {
  const home = mkdtempSync(path.join(tmpdir(), "algo-judged-")), all = /* @__PURE__ */ new Map(), rest = jobs2.map((job, i) => [job, i]);
  const one2 = async ([job, i]) => {
    const { key, p, lang, inputs, ms = 1e4, version } = job, code = withoutMarks(job.code).text, at = `${home}/${i}`, results = [];
    mkdirSync(at);
    for (const [name, text] of Object.entries({ ...HOW[lang].files, ...judged(lang, p, code, { version }).files }))
      writeFileSync(`${at}/${name}`, text);
    const start = performance.now(), made = HOW[lang].make && await finish(...HOW[lang].make(at, version)), compileMs = performance.now() - start;
    if (made?.code) {
      const said = compileSaid(lang, made.text, code);
      inputs.forEach((_, n) => {
        results[n] = { error: `does not compile${said.line ? `, line ${said.line}` : ""}: ${said.text}`, ...said, said: made.text };
      });
    } else
      for (let n = 0; n < inputs.length; )
        n = await stretch2({ at, lang, p, code, tests: inputs, from: n, ms, results });
    all.set(key, Object.assign(results, { compileMs }));
    try {
      rmSync(at, { recursive: true, force: true, maxRetries: 5 });
    } catch {
    }
  };
  await Promise.all(Array.from({ length: Math.min(lanes, jobs2.length) }, async () => {
    while (rest.length)
      await one2(rest.shift());
  }));
  try {
    rmSync(home, { recursive: true, force: true, maxRetries: 5 });
  } catch {
  }
  return all;
}

// scripts/test-judged.mjs
var args = process.argv.slice(2);
var only = args.find((a) => a.startsWith("--only="))?.slice(7);
var asked = args.find((a) => !a.startsWith("--"))?.split(",");
var ROOM = process.env.ROOM && await import(pathToFileURL(path2.resolve(process.env.ROOM)));
var state = ROOM && await ROOM.state();
var langs = (asked ?? LANGUAGES.map((l) => l.id)).filter((l) => JUDGED.includes(l));
var ready2 = (l) => ROOM ? state.ok && state.languages[l]?.length > 0 : canRun(l);
var away = langs.filter((l) => !ready2(l));
var here = langs.filter(ready2);
var named2 = args.find((a) => a.startsWith("--version"))?.split("=")[1]?.split(",");
var versions = (l) => (named2 ?? (ROOM && args.includes("--versions") ? state.languages[l] : [])).filter((v) => !ROOM || state.languages[l].includes(v));
var FEW = /^(echo-(string|long|double|int\[\]\[\]|string\[\]|char)|mirror|front|ring|shelf|fixture-stays( spoils)?|faults|spelling|missing|memory-50|clock|prints|values|habit-.*)$/;
var begin = performance.now();
var jobs = [];
var bad = [];
var add = (job) => {
  if (!only || job.key.includes(only))
    jobs.push(job);
};
var right = (p, skip = () => false) => (r, i) => r.error === void 0 && (skip(i) || sameAnswer(p, r.out, p.examples[i].out, p.examples[i].in)) ? null : `test ${i + 1} should give ${JSON.stringify(p.examples[i].out)}`;
for (const lang of here)
  for (const version of [void 0, ...versions(lang)]) {
    const at = version ? `${lang} ${version}` : lang, put = (job) => {
      if (!version || FEW.test(job.key))
        add({ ...job, key: `${at} ${job.key}`, lang, version });
    };
    for (const { p, code } of [...ECHO2, ...TASKS])
      put({ key: p.slug, p, code: code(lang), inputs: p.examples.map((e) => e.in), want: right(p) });
    for (const h of HABITS)
      if (h.lang === lang)
        put({ key: h.p.slug, p: h.p, code: h.code, inputs: h.p.examples.map((e) => e.in), want: right(h.p) });
    for (const p of FIXTURES) {
      const code = p.approaches[0].code[lang], inputs = p.examples.map((e) => e.in);
      if (code)
        put({ key: p.slug, p, code, inputs, want: right(p) });
      if (p.spoils?.[lang])
        put({ key: `${p.slug} spoils`, p, code: p.spoils[lang], inputs, want: (r) => r.changed ? null : "an argument has changed, and nobody says so" });
    }
    const more = /^(js|ts)$/.test(lang) ? 35 : 4, less = /^(c|cpp|rust|go|python)$/.test(lang) && !/pypy/i.test(version ?? "") ? 10 : 15;
    if (ROOM)
      MEMORY.sizes.forEach((mb) => put({ key: `memory-${mb}`, p: MEMORY.p, code: MEMORY.code[lang], inputs: [{ mb }], want: (r) => mb > 256 ? r.fault === "memory" ? null : "should be too much memory" : r.out !== mb ? "should fit" : r.memory < Math.min(mb * 0.95 - 5, mb - less) || r.memory > mb * 1.25 + (mb ? more : 4) ? `should need about ${mb} MB` : null }));
    put({ key: "clock", p: CLOCK.p, code: CLOCK.code[lang], inputs: CLOCK.times.map((ms) => ({ ms })), want: (r, i) => r.out === CLOCK.times[i] && r.ms > CLOCK.times[i] * 0.97 - (ROOM ? 12 : 1) && r.ms < CLOCK.times[i] * 1.03 + (ROOM ? 5 : 40) ? null : `should take ${CLOCK.times[i]} ms` });
    const over = ROOM ? 1300 : 1900;
    if (!version)
      put({ key: "limit", p: CLOCK.p, code: CLOCK.code[lang], inputs: [900, over, 900, over, 900, over].map((ms) => ({ ms })), ms: 1e3, want: (r, i) => i % 2 ? r.fault === "slow" ? null : `${over / 1e3} seconds should be too slow` : r.out === 900 ? null : "0.9 seconds should be in time" });
    put({ key: "faults", p: FAULTS.p, code: FAULTS.code[lang], inputs: FAULTS.inputs, ms: 1500, want: (r, i) => !FAULTS.wants[i](r, (r2) => !ROOM || /caf\u00e9/.test(r2.printed)) ? `kind ${i} is told wrongly` : i === 1 && FAULTS.line[lang] && r.line !== FAULTS.line[lang] ? `the mistake is in line ${FAULTS.line[lang]}` : i === 1 && lang === "csharp" && (r.line || !/BreakIt/.test(r.text)) ? "should name the method" : null });
    if (lang === "js")
      put({ key: "values", p: PRINTS.p, code: `${VALUES.code}
function tellAll(n) { showAll(); return n }`, inputs: [{ n: 0 }], want: (r) => r.printed?.trim() === VALUES.text ? null : `should print ${VALUES.text}` });
    put({ key: "prints", p: PRINTS.p, code: PRINTS.code[lang], inputs: PRINTS.sizes.map((n) => ({ n })), want: (r, i) => r.out !== PRINTS.sizes[i] ? "does not come to its end" : r.printed?.replace(/\r/g, "") !== PRINTS.text(r.out) ? `${PRINTS.sizes[i]} lines do not arrive as they were printed` : null });
    put({ key: "spelling", p: FAULTS.p, code: SPELLING[lang], inputs: FAULTS.inputs.slice(0, 1), want: (r) => r.fault === "compile" && r.line === 3 ? null : "should be a mistake in line 3" });
    if (ROOM || checksTypes(lang))
      put({ key: "missing", p: FAULTS.p, code: MISSING[lang], inputs: FAULTS.inputs.slice(0, 1), want: (r) => r.fault === "missing" || r.fault === "compile" && (r.ours || r.line === void 0) ? null : "should say that the function is missing" });
  }
if (args.some((a) => a.startsWith("--starters"))) {
  const root = new URL("../src/algorithms/problems/", import.meta.url), all = process.env.STARTERS ? JSON.parse(readFileSync2(process.env.STARTERS, "utf8")) : [];
  if (!all.length)
    for (const s of readdirSync2(root, { withFileTypes: true }).filter((d) => d.isDirectory()))
      for (const f of readdirSync2(new URL(`${s.name}/`, root)).filter((n) => n.endsWith(".js")))
        all.push({ slug: f.slice(0, -3), ...(await import(new URL(`${s.name}/${f}`, root))).default });
  const seen = /* @__PURE__ */ new Set(), typesOf = ({ call }) => JSON.stringify([Object.values(call.takes).map((t) => [t.type, t.stays]).sort(), call.gives, Object.values(call.does ?? {}).map((d) => [Object.values(d.takes ?? {}), d.gives])]);
  for (const p of all) {
    if (!args.includes("--starters=all") && seen.size === seen.add(typesOf(p)).size)
      continue;
    for (const lang of here)
      add({ key: `${lang} ${p.slug} empty`, p, lang, code: starter(lang, p), inputs: [p.examples[0].in], want: (r) => r.fault === "compile" || r.fault === "missing" ? "the empty solution does not compile" : null });
  }
}
{
  const token = "abcdefghijklmnopqrstuvwx", p = ECHO2[0].p;
  const text = `loading
@${token} ready
hello
@${token}x no

@${token} 1500 2000 =[1,2]
\r
@${token} 1 2 ~nums\r
last words
@${token} 7 8 !error 3 "a \\"b\\""
${"p".repeat(3e4)}
@${token} 1 1 =${JSON.stringify(Array(9e3).fill(123456))}
cut off`;
  const all = (size) => {
    const r = reader(p, token), out = [];
    for (let i = 0; i < text.length; i += size)
      out.push(...r.push(text.slice(i, i + size)));
    return [...out, ...r.end()];
  };
  const whole = all(1e9), { length } = JSON.stringify(whole);
  if (whole.map((e) => e.kind).join() !== "ready,test,test,test,test,rest" || whole[1].out.length !== 2 || whole[2].changed !== "nums" || whole[3].line !== 3 || whole[3].text !== 'a "b"' || whole[4].out.length !== 9e3 || whole[5].printed.trim() !== "cut off")
    bad.push(`reader: reads it wrongly, ${JSON.stringify(whole).slice(0, 300)}`);
  for (const size of [1, 7, 26, 27, 28, 29, 1e3])
    if (JSON.stringify(all(size)).length !== length)
      bad.push(`reader: pieces of ${size} letters give something else`);
  if (timeOf({ wall: 30, whole: 60 }, 40) !== 20 || timeOf({ wall: 30, whole: 31 }, 31) !== 30)
    bad.push("timeOf: counts what the solution did not do");
}
var got = await (ROOM ? runInRoom(ROOM, jobs) : runJudged(jobs));
var answers = 0;
for (const { key, want } of jobs)
  got.get(key).forEach((r, i) => {
    answers++;
    const no = want(r, i);
    if (no)
      bad.push(`${key}: ${no}, got ${JSON.stringify(r).slice(0, 300)}`);
  });
var wrong = new Set(bad.map((t) => t.split(":")[0]));
for (const key of [...wrong].slice(0, 25))
  console.log(`\u2717 ${bad.find((t) => t.startsWith(`${key}:`))}`);
console.log(`${jobs.length} programs in ${here.length} languages (${here.join(", ")}), ${answers} answers, ${((performance.now() - begin) / 1e3).toFixed(1)} s`);
var mid = (list2) => [...list2].sort((a, b) => a - b)[list2.length >> 1] ?? 0;
console.log(here.flatMap((l) => [void 0, ...versions(l)].map((v) => {
  const of2 = jobs.filter((j) => j.lang === l && j.version === v).map((j) => got.get(j.key));
  return `${l}${v ? ` ${v}` : ""}: ${of2.length} programs, compiled in ${Math.round(mid(of2.map((g) => g.compileMs)))} ms (the middle of all)${ROOM ? ` with ${Math.round(Math.max(...of2.map((g) => g.compileMemory)))} MB, ready after ${Math.round(mid(of2.flatMap((g) => g.starts)))} ms, a program has ${mid(of2.flatMap((g) => g.map((r) => r.memory).filter(Boolean))).toFixed(1)} MB` : ""}`;
})).join("\n"));
var wide = jobs.filter((j) => j.key.endsWith(" prints")).map((j) => `${j.key.replace(" prints", "")} ${got.get(j.key)[1]?.ms?.toFixed?.(1)}`);
if (wide.length)
  console.log(`${PRINTS.sizes[1]} printed lines, ms: ${wide.join(" \xB7 ")}`);
if (away.length)
  console.log(`Not on this machine: ${away.join(", ")}`);
if (!jobs.length)
  bad.push("Nothing ran.");
if (ROOM)
  for (const l of away)
    bad.push(`${l}: not there`);
if (!jobs.length || ROOM && away.length)
  console.log("This is no proof: something that was asked for did not run.");
console.log(bad.length ? `${bad.length} wrong` : "All right.");
process.exitCode = bad.length ? 1 : 0;
