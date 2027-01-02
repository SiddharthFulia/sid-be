// What the page sends with a press, as the contract says it.
/** What the page sends: what it has on show, and since when. Of the home folder and the trash the list itself says when it was made. */
export function body(kind, ids, care, home) {
  const inHome = ['trash', 'untrash', 'empty-trash'].includes(kind), all = inHome ? [...home.items, ...home.trash] : care.items, which = kind === 'empty-trash' ? home.trash : all.filter((i) => ids.includes(i.id ?? i.key));
  return { kind, ids, lookedAt: inHome ? home.lookedAt : care.advice?.lookedAt ?? care.at, shown: Object.fromEntries(which.map((i) => [i.id ?? i.key, { verdict: i.advice?.verdict ?? null, lastUsedAt: i.advice?.lastUsedAt ?? null }])) };
}
