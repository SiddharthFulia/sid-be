// What the page shows of Ollama. `can`: it is recommended, or, where there are no recommendations, it can go. `free`: the button works.
// A made-up server on which its last use was long ago, so that only who uses it decides.
import fs from 'node:fs';
const OLD = new Date(Date.now() - 200 * 86_400_000);
const age = (p) => { if (!fs.existsSync(p)) return; for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = `${p}/${e.name}`; if (e.isDirectory()) age(q); else if (e.isFile()) fs.utimesSync(q, OLD, OLD); } fs.utimesSync(p, OLD, OLD); };
export function look(b) {
  for (const p of ['/usr/share/ollama', '/usr/local/lib/ollama', '/usr/local/bin/ollama', `${b.home}/.ollama`]) { const q = b.at(p); if (fs.existsSync(q) && fs.statSync(q).isFile()) fs.utimesSync(q, OLD, OLD); else age(q); }
  let i; try { i = JSON.parse(b.care(['advice']).out).items.find((x) => x.id === 'ollama'); } catch { i = null; }
  if (!i || !('advice' in i)) { i = b.item('ollama'); return { can: i.can, free: i.can, why: i.why ?? '' }; }
  const v = i.advice?.verdict; return { can: v === 'remove' || v === 'fine', free: i.can, why: `[${v ?? 'nothing'}, button ${i.can}] ${i.advice?.why ?? i.why ?? ''}` };
}
