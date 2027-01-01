// A line of algo_runs, as it goes out. Without the code and the error: those are texts of their own.
import { BY, GROUPS, KINDS, LANGS, VERDICTS } from './words.js';

export const idOf = (at) => at.toString(36);
export const shownRun = (r, slugs) => ({
  id: idOf(r.at), slug: slugs.get(r.question) ?? null, kind: KINDS[r.kind], lang: LANGS[r.lang], version: r.version, verdict: VERDICTS[r.verdict], passed: r.passed, total: r.total, ms: r.ms, memory: r.memory,
  failed: r.failed === null ? null : { name: r.failed, group: GROUPS[r.failedIn] ?? null }, hasError: r.error !== null, hasCode: r.code !== null, by: BY[r.by], at: r.at,
});
